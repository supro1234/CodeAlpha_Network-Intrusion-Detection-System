import { useEffect, useState, useRef, useCallback } from 'react';
import axios from 'axios';

export const useTraffic = () => {
    const [packets, setPackets] = useState([]);
    const [threats, setThreats] = useState([]);
    const [connected, setConnected] = useState(false);
    const [engineActive, setEngineActive] = useState(false);
    const [blockedIps, setBlockedIps] = useState([]);
    
    const wsRef = useRef(null);
    const reconnectTimer = useRef(null);
    const stableTimer = useRef(null);

    const fetchEngineStatus = useCallback(async () => {
        try {
            const [resStatus, resBlocked] = await Promise.all([
                axios.get('http://localhost:8000/api/engine/status'),
                axios.get('http://localhost:8000/api/blocked')
            ]);
            setEngineActive(resStatus.data.active);
            if (resBlocked.data?.blocked_ips) {
                setBlockedIps(resBlocked.data.blocked_ips);
            }
        } catch (e) {}
    }, []);

    const toggleEngine = async () => {
        try {
            const action = engineActive ? 'stop' : 'start';
            const res = await axios.post(`http://localhost:8000/api/engine/${action}`);
            setEngineActive(res.data.active);
        } catch (e) {
            console.error('Failed to toggle engine', e);
        }
    };

    const blockIp = async (ip) => {
        try {
            const res = await axios.post('http://localhost:8000/api/block', { ip });
            if (res.data?.blocked_ips) {
                setBlockedIps(res.data.blocked_ips);
            }
        } catch (e) {
            console.error('Failed to block IP', e);
        }
    };

    const unblockIp = async (ip) => {
        try {
            const res = await axios.post('http://localhost:8000/api/unblock', { ip });
            if (res.data?.blocked_ips) {
                setBlockedIps(res.data.blocked_ips);
            }
        } catch (e) {
            console.error('Failed to unblock IP', e);
        }
    };

    const connect = useCallback(() => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;

        const ws = new WebSocket('ws://localhost:8000/ws/traffic');
        wsRef.current = ws;

        ws.onopen = () => {
            stableTimer.current = setTimeout(() => {
                setConnected(true);
            }, 500);
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (!data || data.type === 'ping') return;
                
                setPackets((prev) => [...prev, data].slice(-100));
                
                // If packet has threats, store them separately so they persist
                if (data.threats && data.threats.length > 0) {
                    setThreats((prev) => [
                        ...prev,
                        ...data.threats.map(t => ({
                            ...t,
                            src: data.src,
                            dst: data.dst,
                            timestamp: data.timestamp,
                            proto: data.proto
                        }))
                    ].slice(-50));
                }
            } catch (e) {}
        };

        ws.onerror = () => {};

        ws.onclose = () => {
            if (stableTimer.current) clearTimeout(stableTimer.current);
            setConnected(false);
            reconnectTimer.current = setTimeout(connect, 3000);
        };
    }, []);

    useEffect(() => {
        connect();
        fetchEngineStatus();
        const interval = setInterval(fetchEngineStatus, 5000);
        return () => {
            clearInterval(interval);
            if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
            if (stableTimer.current) clearTimeout(stableTimer.current);
            if (wsRef.current) try { wsRef.current.close(); } catch(e) {}
        };
    }, [connect, fetchEngineStatus]);

    const clearThreats = useCallback(() => {
        setThreats([]);
    }, []);

    return { packets, threats, connected, engineActive, blockedIps, toggleEngine, blockIp, unblockIp, clearThreats };
};
