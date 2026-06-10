import { useEffect, useState, useRef, useCallback } from 'react';
import axios from 'axios';

// ---------------------------------------------------------------------------
// Environment-driven backend URLs.
// When deploying to Vercel (frontend-only), leave VITE_BACKEND_URL unset —
// the hook will detect that the backend is unavailable and switch into Demo
// Mode, generating realistic mock traffic so the UI is fully interactive.
// ---------------------------------------------------------------------------
const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';
const WS_URL      = import.meta.env.VITE_WS_URL      || 'ws://localhost:8000';

// ---------------------------------------------------------------------------
// Demo-mode mock data helpers
// ---------------------------------------------------------------------------
const DEMO_IPS      = ['192.168.1.10', '192.168.1.44', '10.0.0.99', '172.16.0.5', '8.8.8.8', '45.33.32.156'];
const DEMO_PROTOS   = ['TCP', 'UDP', 'ICMP', 'DNS', 'ARP', 'TCP', 'TCP', 'UDP'];
const DEMO_SERVICES = [null, null, null, 'GOOGLE', 'YOUTUBE', 'FACEBOOK', null, null];
const DEMO_DOMAINS  = ['google.com', 'github.com', 'youtube.com', 'api.example.com', null, null];

const DEMO_THREATS = [
  {
    type: 'ARP_SPOOFING', severity: 'CRITICAL', action: 'RECOMMEND_BLOCK',
    detail: 'Gateway MAC changed: aa:bb:cc → 11:22:33 — MITM attack detected!'
  },
  {
    type: 'PORT_SCAN', severity: 'HIGH', action: 'RECOMMEND_BLOCK',
    detail: '85 SYN packets from 192.168.1.44 in 3s — active port reconnaissance!'
  },
  {
    type: 'DNS_SPOOFING', severity: 'CRITICAL', action: 'RECOMMEND_BLOCK',
    detail: 'Rogue DNS server 10.0.0.99 poisoning google.com resolution!'
  },
  {
    type: 'ICMP_FLOOD', severity: 'HIGH', action: 'RECOMMEND_BLOCK',
    detail: 'ICMP flood from 10.0.0.99: 50 pings in 5s — possible DDoS!'
  },
  {
    type: 'DATA_EXFILTRATION', severity: 'CRITICAL', action: 'RECOMMEND_BLOCK',
    detail: 'Large unencrypted POST to 45.33.32.156 — possible data exfiltration!'
  },
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function makeDemoPacket() {
  const src    = pick(DEMO_IPS);
  const dst    = pick(DEMO_IPS.filter(ip => ip !== src));
  const proto  = pick(DEMO_PROTOS);
  const sport  = Math.floor(Math.random() * 60000) + 1024;
  const dport  = pick([80, 443, 53, 22, 8080, 3000, 5432]);
  const svcIdx = Math.floor(Math.random() * DEMO_SERVICES.length);
  const dns    = proto === 'DNS' ? pick(DEMO_DOMAINS.filter(Boolean)) : null;
  const https  = dport === 443;
  const http   = !https && dport === 80
    ? { method: 'GET', path: '/index.html', host: dst }
    : null;
  const hasThreat = Math.random() < 0.12; // ~12% chance of a threat packet
  const threats = hasThreat ? [pick(DEMO_THREATS)] : [];

  return {
    src, dst, proto, sport, dport,
    size: Math.floor(Math.random() * 1400) + 60,
    timestamp: Date.now() / 1000,
    dns,
    http,
    https,
    flags: proto === 'TCP' ? pick(['S', 'SA', 'A', 'PA', 'FA']) : null,
    service: DEMO_SERVICES[svcIdx],
    threats,
  };
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export const useTraffic = () => {
    const [packets,     setPackets]     = useState([]);
    const [threats,     setThreats]     = useState([]);
    const [connected,   setConnected]   = useState(false);
    const [engineActive, setEngineActive] = useState(false);
    const [blockedIps,  setBlockedIps]  = useState([]);
    const [demoMode,    setDemoMode]    = useState(false);

    const wsRef           = useRef(null);
    const reconnectTimer  = useRef(null);
    const stableTimer     = useRef(null);
    const demoIntervalRef = useRef(null);

    // ------------------------------------------------------------------
    // Demo mode — fires mock packets on an interval
    // ------------------------------------------------------------------
    const startDemoMode = useCallback(() => {
        setDemoMode(true);
        setConnected(true);   // pretend we're "connected" so the UI is green
        setEngineActive(true);

        // Inject a burst of initial threats so the dashboard isn't empty
        const initialThreats = DEMO_THREATS.slice(0, 3).map(t => ({
            ...t, src: pick(DEMO_IPS), dst: pick(DEMO_IPS),
            timestamp: Date.now() / 1000, proto: 'TCP',
        }));
        setThreats(initialThreats);

        demoIntervalRef.current = setInterval(() => {
            const pkt = makeDemoPacket();
            setPackets(prev => [...prev, pkt].slice(-100));
            if (pkt.threats.length > 0) {
                setThreats(prev => [
                    ...prev,
                    ...pkt.threats.map(t => ({
                        ...t, src: pkt.src, dst: pkt.dst,
                        timestamp: pkt.timestamp, proto: pkt.proto,
                    }))
                ].slice(-50));
            }
        }, 800);
    }, []);

    const stopDemoMode = useCallback(() => {
        if (demoIntervalRef.current) {
            clearInterval(demoIntervalRef.current);
            demoIntervalRef.current = null;
        }
    }, []);

    // ------------------------------------------------------------------
    // Real backend helpers
    // ------------------------------------------------------------------
    const fetchEngineStatus = useCallback(async () => {
        if (demoMode) return;
        try {
            const [resStatus, resBlocked] = await Promise.all([
                axios.get(`${BACKEND_URL}/api/engine/status`),
                axios.get(`${BACKEND_URL}/api/blocked`)
            ]);
            setEngineActive(resStatus.data.active);
            if (resBlocked.data?.blocked_ips) {
                setBlockedIps(resBlocked.data.blocked_ips);
            }
        } catch (e) {}
    }, [demoMode]);

    const toggleEngine = async () => {
        if (demoMode) {
            // In demo mode just toggle the visual state
            setEngineActive(prev => !prev);
            return;
        }
        try {
            const action = engineActive ? 'stop' : 'start';
            const res = await axios.post(`${BACKEND_URL}/api/engine/${action}`);
            setEngineActive(res.data.active);
        } catch (e) {
            console.error('Failed to toggle engine', e);
        }
    };

    const blockIp = async (ip) => {
        if (demoMode) {
            setBlockedIps(prev => [...prev, ip]);
            return;
        }
        try {
            const res = await axios.post(`${BACKEND_URL}/api/block`, { ip });
            if (res.data?.blocked_ips) setBlockedIps(res.data.blocked_ips);
        } catch (e) {
            console.error('Failed to block IP', e);
        }
    };

    const unblockIp = async (ip) => {
        if (demoMode) {
            setBlockedIps(prev => prev.filter(i => i !== ip));
            return;
        }
        try {
            const res = await axios.post(`${BACKEND_URL}/api/unblock`, { ip });
            if (res.data?.blocked_ips) setBlockedIps(res.data.blocked_ips);
        } catch (e) {
            console.error('Failed to unblock IP', e);
        }
    };

    // ------------------------------------------------------------------
    // WebSocket connection — falls back to demo mode on failure
    // ------------------------------------------------------------------
    const connect = useCallback(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

        let failTimer;

        const ws = new WebSocket(`${WS_URL}/ws/traffic`);
        wsRef.current = ws;

        // If the connection doesn't open within 4 s, assume no backend → demo
        failTimer = setTimeout(() => {
            if (ws.readyState !== WebSocket.OPEN) {
                ws.close();
                startDemoMode();
            }
        }, 4000);

        ws.onopen = () => {
            clearTimeout(failTimer);
            stableTimer.current = setTimeout(() => setConnected(true), 500);
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (!data || data.type === 'ping') return;

                setPackets(prev => [...prev, data].slice(-100));

                if (data.threats && data.threats.length > 0) {
                    setThreats(prev => [
                        ...prev,
                        ...data.threats.map(t => ({
                            ...t,
                            src: data.src, dst: data.dst,
                            timestamp: data.timestamp, proto: data.proto,
                        }))
                    ].slice(-50));
                }
            } catch (e) {}
        };

        ws.onerror = () => {
            clearTimeout(failTimer);
        };

        ws.onclose = () => {
            clearTimeout(failTimer);
            if (stableTimer.current) clearTimeout(stableTimer.current);
            setConnected(false);

            // Only reconnect if we were previously connected (real backend)
            // Otherwise fall through to demo mode
            if (!demoMode) {
                reconnectTimer.current = setTimeout(() => {
                    // After 2 failed close events, switch to demo mode
                    startDemoMode();
                }, 3000);
            }
        };
    }, [demoMode, startDemoMode]);

    useEffect(() => {
        connect();
        fetchEngineStatus();
        const interval = setInterval(fetchEngineStatus, 5000);
        return () => {
            clearInterval(interval);
            stopDemoMode();
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
            if (stableTimer.current) clearTimeout(stableTimer.current);
            if (wsRef.current) try { wsRef.current.close(); } catch(e) {}
        };
    }, [connect, fetchEngineStatus, stopDemoMode]);

    const clearThreats = useCallback(() => setThreats([]), []);

    return {
        packets, threats, connected, engineActive,
        blockedIps, toggleEngine, blockIp, unblockIp,
        clearThreats, demoMode,
    };
};
