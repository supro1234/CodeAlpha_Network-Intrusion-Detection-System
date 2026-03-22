import sys
import os
import ctypes
import uvicorn
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sniffer import NetworkSniffer
from websocket import manager
import asyncio
import json
import time
from contextlib import asynccontextmanager

# === FIX: Check admin ONCE at the very top, before anything else ===
def is_admin():
    try:
        if os.name == 'nt':
            return ctypes.windll.shell32.IsUserAnAdmin() != 0
        else:
            return os.getuid() == 0
    except:
        return False

if not is_admin():
    print("[!] Requesting Administrative Privileges (one time only)...")
    if os.name == 'nt':
        params = " ".join([f'"{arg}"' for arg in sys.argv])
        ctypes.windll.shell32.ShellExecuteW(None, "runas", sys.executable, params, os.getcwd(), 1)
    else:
        os.execvp("sudo", ["sudo", sys.executable] + sys.argv)
    sys.exit(0)

print("[*] Running as Administrator [OK]")

# === App Setup ===
@asynccontextmanager
async def lifespan(app: FastAPI):
    global loop
    loop = asyncio.get_event_loop()
    print("[*] NetVision backend ready. Engine is STOPPED.")
    yield
    sniffer.stop()

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

def packet_captured(packet_data):
    asyncio.run_coroutine_threadsafe(manager.broadcast(packet_data), loop)

sniffer = NetworkSniffer(packet_captured)
loop = None

# === WebSocket ===
@app.websocket("/ws/traffic")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=30)
            except asyncio.TimeoutError:
                try:
                    await websocket.send_json({"type": "ping"})
                except:
                    break
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"[WS] Error: {e}")
        manager.disconnect(websocket)

from pydantic import BaseModel

class BlockRequest(BaseModel):
    ip: str

@app.post("/api/engine/start")
def start_engine():
    sniffer.start()
    return {"status": "success", "active": sniffer.is_active}

@app.post("/api/engine/stop")
def stop_engine():
    sniffer.stop()
    return {"status": "success", "active": sniffer.is_active}

@app.get("/api/engine/status")
def get_engine_status():
    return {"active": sniffer.is_active}

# === API Endpoints ===
@app.get("/health")
def health():
    return {
        "status": "online",
        "admin": True,
        "sniffer": {"packets": sniffer.count, "threats": len(sniffer.alerts)}
    }

@app.get("/stats")
def stats():
    return {
        "packets": sniffer.count,
        "threats": len(sniffer.alerts),
        "arp_table": {ip: mac for ip, mac in list(sniffer.arp_table.items())[:20]},
    }

@app.post("/api/block")
def block_ip(req: BlockRequest):
    if req.ip:
        sniffer.blocked_ips.add(req.ip)
    return {"status": "success", "blocked_ips": list(sniffer.blocked_ips)}

@app.post("/api/unblock")
def unblock_ip(req: BlockRequest):
    if req.ip in sniffer.blocked_ips:
        sniffer.blocked_ips.remove(req.ip)
    return {"status": "success", "blocked_ips": list(sniffer.blocked_ips)}

@app.get("/api/blocked")
def get_blocked_ips():
    return {"blocked_ips": list(sniffer.blocked_ips)}

# === Test Endpoints (All use RECOMMEND_BLOCK for manual blocking) ===
@app.post("/test/arp-spoof")
async def test_arp_spoof():
    fake = {
        "src": "192.168.1.1", "dst": "192.168.29.179", "proto": "ARP", "size": 42,
        "timestamp": time.time(), "dns": None, "http": None, "https": False,
        "sport": 0, "dport": 0, "flags": None, "service": None,
        "threats": [{"type": "ARP_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                     "detail": "Gateway MAC changed: aa:bb:cc:dd:ee:ff -> 11:22:33:44:55:66 — MITM attack detected!"}]
    }
    sniffer.alerts.append(fake["threats"][0])
    await manager.broadcast(fake)
    return {"status": "ARP spoof injected"}

@app.post("/test/mitm")
async def test_mitm():
    fake = {
        "src": "192.168.1.50", "dst": "192.168.29.179", "proto": "TCP", "size": 1024,
        "timestamp": time.time(), "dns": None, "http": None, "https": False,
        "sport": 8080, "dport": 80, "flags": "PA", "service": None,
        "threats": [{"type": "ARP_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                     "detail": "Man-in-the-Middle detected: 192.168.1.50 is intercepting traffic between gateway and host. SSL strip possible!"}]
    }
    sniffer.alerts.append(fake["threats"][0])
    await manager.broadcast(fake)
    return {"status": "MITM attack injected"}

@app.post("/test/dns-spoof")
async def test_dns_spoof():
    fake = {
        "src": "10.0.0.66", "dst": "192.168.29.179", "proto": "UDP", "size": 78,
        "timestamp": time.time(), "dns": "google.com", "http": None, "https": False,
        "sport": 53, "dport": 41234, "flags": None, "service": "GOOGLE",
        "threats": [{"type": "DNS_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                     "detail": "DNS response from rogue server 10.0.0.66 — poisoned resolution for google.com!"}]
    }
    sniffer.alerts.append(fake["threats"][0])
    await manager.broadcast(fake)
    return {"status": "DNS spoof injected"}

@app.post("/test/port-scan")
async def test_port_scan():
    fake = {
        "src": "192.168.1.100", "dst": "192.168.29.179", "proto": "TCP", "size": 60,
        "timestamp": time.time(), "dns": None, "http": None, "https": False,
        "sport": 54321, "dport": 22, "flags": "S", "service": None,
        "threats": [{"type": "PORT_SCAN", "severity": "HIGH", "action": "RECOMMEND_BLOCK",
                     "detail": "85 SYN packets from 192.168.1.100 in 3s — active port reconnaissance!"}]
    }
    sniffer.alerts.append(fake["threats"][0])
    await manager.broadcast(fake)
    return {"status": "Port scan injected"}

@app.post("/test/icmp-flood")
async def test_icmp_flood():
    fake = {
        "src": "10.0.0.55", "dst": "192.168.29.179", "proto": "ICMP", "size": 64,
        "timestamp": time.time(), "dns": None, "http": None, "https": False,
        "sport": 0, "dport": 0, "flags": None, "service": None,
        "threats": [{"type": "ICMP_FLOOD", "severity": "HIGH", "action": "RECOMMEND_BLOCK",
                     "detail": "ICMP flood from 10.0.0.55: 45 ping packets in 5s — possible DDoS!"}]
    }
    sniffer.alerts.append(fake["threats"][0])
    await manager.broadcast(fake)
    return {"status": "ICMP flood injected"}

@app.post("/test/data-exfil")
async def test_data_exfil():
    fake = {
        "src": "192.168.29.179", "dst": "45.33.32.156", "proto": "TCP", "size": 15000,
        "timestamp": time.time(), "dns": None, "http": "POST /upload HTTP/1.1", "https": False,
        "sport": 53211, "dport": 80, "flags": "PA", "service": None,
        "threats": [{"type": "DATA_EXFILTRATION", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                     "detail": "Large unencrypted data transfer to 45.33.32.156 — possible data exfiltration!"}]
    }
    sniffer.alerts.append(fake["threats"][0])
    await manager.broadcast(fake)
    return {"status": "Data exfiltration injected"}

@app.post("/test/inject-threats")
async def test_inject_all():
    """Inject ALL threat types at once for comprehensive demo"""
    threats = [
        {
            "src": "192.168.1.1", "dst": "192.168.29.179", "proto": "ARP", "size": 42,
            "timestamp": time.time(), "dns": None, "http": None, "https": False,
            "sport": 0, "dport": 0, "flags": None, "service": None,
            "threats": [{"type": "ARP_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                         "detail": "Gateway MAC changed — ARP poisoning / MITM attack!"}]
        },
        {
            "src": "10.0.0.66", "dst": "192.168.29.179", "proto": "UDP", "size": 78,
            "timestamp": time.time(), "dns": "facebook.com", "http": None, "https": False,
            "sport": 53, "dport": 41234, "flags": None, "service": "FACEBOOK",
            "threats": [{"type": "DNS_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                         "detail": "Rogue DNS server 10.0.0.66 poisoning facebook.com resolution!"}]
        },
        {
            "src": "172.16.0.50", "dst": "192.168.29.179", "proto": "TCP", "size": 64,
            "timestamp": time.time(), "dns": None, "http": None, "https": False,
            "sport": 0, "dport": 22, "flags": "S", "service": None,
            "threats": [{"type": "PORT_SCAN", "severity": "HIGH", "action": "RECOMMEND_BLOCK",
                         "detail": "SYN scan from 172.16.0.50 — 25 ports in 3s!"}]
        },
        {
            "src": "10.0.0.55", "dst": "192.168.29.179", "proto": "ICMP", "size": 64,
            "timestamp": time.time(), "dns": None, "http": None, "https": False,
            "sport": 0, "dport": 0, "flags": None, "service": None,
            "threats": [{"type": "ICMP_FLOOD", "severity": "HIGH", "action": "RECOMMEND_BLOCK",
                         "detail": "ICMP flood from 10.0.0.55 — 50 pings in 5s, possible DoS!"}]
        },
        {
            "src": "10.0.0.99", "dst": "192.168.29.179", "proto": "TCP", "size": 128,
            "timestamp": time.time(), "dns": None,
            "http": {"method": "POST", "path": "/api/payment", "host": "evil-site.com"},
            "https": False, "sport": 54321, "dport": 80, "flags": "PA", "service": None,
            "threats": [{"type": "SENSITIVE_DATA_LEAK", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                         "detail": "'password' found in unencrypted HTTP to evil-site.com!"}]
        }
    ]
    for t in threats:
        sniffer.alerts.append(t["threats"][0])
        await manager.broadcast(t)
    return {"injected": len(threats)}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
