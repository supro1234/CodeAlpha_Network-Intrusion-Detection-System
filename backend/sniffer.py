import threading
import time
import queue
import pydivert
import hashlib
from scapy.all import IP, TCP, UDP, ICMP, ARP, DNS, Raw

SUSPICIOUS_PORTS = {8888,8080,4040,4444, 5555, 6666, 1337, 31337, 12345, 54321, 9999}

class FlowManager:
    def __init__(self):
        self.flows = {}
        self.lock = threading.Lock()

    def get_flow_id(self, src, dst, sport, dport, proto):
        # 5-tuple, sorted to be direction-agnostic for the flow hash
        ips = tuple(sorted([src, dst]))
        ports = tuple(sorted([sport, dport]))
        return hashlib.md5(f"{ips[0]}:{ports[0]}-{ips[1]}:{ports[1]}-{proto}".encode()).hexdigest()

class RuleEngine:
    def __init__(self):
        self.signatures = [
            {"type": "SENSITIVE_DATA_LEAK", "severity": "CRITICAL", "action": "DROP"},
            {"type": "INSECURE_HTTP", "severity": "WARNING", "action": "ALERT"},
            {"type": "PORT_SCAN", "severity": "HIGH", "action": "DROP"},
            {"type": "SUSPICIOUS_PORT", "severity": "HIGH", "action": "DROP"},
            {"type": "ARP_SPOOFING", "severity": "CRITICAL", "action": "DROP"},
            {"type": "DNS_SPOOFING", "severity": "CRITICAL", "action": "DROP"},
            {"type": "ICMP_FLOOD", "severity": "HIGH", "action": "DROP"},
            {"type": "DATA_EXFILTRATION", "severity": "CRITICAL", "action": "DROP"},
        ]
        
    def get_action_for(self, threat_type):
        for sig in self.signatures:
            if sig["type"] == threat_type:
                return sig["action"]
        return "ALERT"

class NetworkSniffer:
    def __init__(self, packet_callback):
        self.packet_callback = packet_callback
        self.stop_event = threading.Event()
        self.capture_thread = None
        self.worker_threads = []
        
        self.packet_queue = queue.Queue(maxsize=1000)
        self.count = 0
        self.arp_table = {}
        self.syn_counts = {}
        self.alerts = []
        
        self.rule_engine = RuleEngine()
        self.flow_manager = FlowManager()
        self.divert_handle = None
        self.blocked_ips = set()
        self.is_active = False
        
        # Auto-detect local IP to whitelist from threat detection
        self.local_ips = self._get_local_ips()
        print(f"[*] Local IPs whitelisted: {self.local_ips}")
    
    def _get_local_ips(self):
        """Get all local machine IPs to exclude from port scan / suspicious detections"""
        import socket
        local_ips = {'127.0.0.1', '0.0.0.0'}
        try:
            hostname = socket.gethostname()
            for addr_info in socket.getaddrinfo(hostname, None):
                ip = addr_info[4][0]
                if ':' not in ip:  # IPv4 only
                    local_ips.add(ip)
        except Exception:
            pass
        # Also try the default route
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(('8.8.8.8', 80))
            local_ips.add(s.getsockname()[0])
            s.close()
        except Exception:
            pass
        return local_ips

    def start(self):
        if self.is_active:
            return
        self.stop_event.clear()
        self.is_active = True
        self.worker_threads = []
        self.capture_thread = threading.Thread(target=self._run_capture, daemon=True)
        self.capture_thread.start()
        
        # Start 4 worker threads for Producer-Consumer architecture (autofp style)
        for _ in range(4):
            t = threading.Thread(target=self._run_worker, daemon=True)
            self.worker_threads.append(t)
            t.start()

    def stop(self):
        if not self.is_active:
            return
        self.is_active = False
        self.stop_event.set()
        handle = self.divert_handle
        self.divert_handle = None
        if handle:
            try:
                handle.close()
            except (OSError, Exception):
                pass  # Suppress WinError 6 (handle already closed)
        
        # Optionally, join threads if needed, though daemon threads will exit 
        # on their own or when main thread dies. This ensures a clean restart state.

    def _add_alert(self, alert):
        self.alerts.append(alert)
        if len(self.alerts) > 100:
            self.alerts = self.alerts[-100:]

    def _run_capture(self):
        print("[*] Starting PyDivert WinDivert IPS Engine...")
        print("[*] Full spectrum capture: TCP, UDP, ICMP, ARP, DNS, RAW")
        try:
            with pydivert.WinDivert("true") as w:
                self.divert_handle = w
                print("[*] WinDivert filter active: \"true\" (all protocols)")
                for packet in w:
                    if self.stop_event.is_set():
                        break
                    
                    try:
                        src = packet.src_addr
                        dst = packet.dst_addr
                        
                        # Skip ALL IPv6 packets — only show IPv4 in UI
                        if src and ':' in src:
                            w.send(packet)
                            continue
                        
                        # Fast-path localhost only (keeps Vite/React responsive)
                        if src == "127.0.0.1" and dst == "127.0.0.1":
                            w.send(packet)
                            continue
                    except Exception:
                        pass
                        
                    try:
                        self.packet_queue.put_nowait(packet)
                    except queue.Full:
                        try:
                            w.send(packet)
                        except Exception:
                            pass
        except (OSError, Exception) as e:
            if not self.stop_event.is_set():
                print(f"[!] WinDivert Capture Error: {e}")

    def _run_worker(self):
        while not self.stop_event.is_set():
            try:
                # Get blockingly with timeout so we can exit cleanly
                win_packet = self.packet_queue.get(timeout=1.0)
                self._process_and_verdict(win_packet)
                self.packet_queue.task_done()
            except queue.Empty:
                continue
            except Exception as e:
                pass

    # Detect popular services from IP/DNS
    KNOWN_SERVICES = {
        'youtube': ['googlevideo.com', 'youtube.com', 'ytimg.com', 'yt3.ggpht.com'],
        'facebook': ['facebook.com', 'fbcdn.net', 'fb.com', 'fbsbx.com'],
        'instagram': ['instagram.com', 'cdninstagram.com', 'ig.me'],
        'google': ['google.com', 'googleapis.com', 'gstatic.com', 'google-analytics.com'],
        'twitter': ['twitter.com', 'twimg.com', 'x.com', 't.co'],
        'whatsapp': ['whatsapp.com', 'whatsapp.net'],
        'netflix': ['netflix.com', 'nflxvideo.net', 'nflximg.net'],
        'spotify': ['spotify.com', 'scdn.co', 'spotifycdn.com'],
    }

    def _detect_service(self, dns_name):
        if not dns_name:
            return None
        dns_lower = dns_name.lower()
        for service, domains in self.KNOWN_SERVICES.items():
            for domain in domains:
                if domain in dns_lower:
                    return service.upper()
        return None

    def _process_and_verdict(self, win_packet):
        try:
            action = "ACCEPT"
            threats = []
            
            self.count += 1
            src_ip = win_packet.src_addr
            dst_ip = win_packet.dst_addr
            
            # Skip IPv6 packets entirely - show only IPv4 in the UI
            if src_ip and ':' in src_ip:
                if self.divert_handle:
                    self.divert_handle.send(win_packet)
                return
            
            sport = win_packet.src_port or 0
            dport = win_packet.dst_port or 0
            
            # Prevent IPS from blocking local React dev server and intercept proxy
            is_localhost = (src_ip in ("127.0.0.1",) and dst_ip in ("127.0.0.1",))
            if is_localhost:
                if self.divert_handle:
                    self.divert_handle.send(win_packet)
                return
            
            proto_name = "OTHER"
            if win_packet.tcp: proto_name = "TCP"
            elif win_packet.udp: proto_name = "UDP"
            elif win_packet.icmp: proto_name = "ICMP"
            
            is_https = win_packet.tcp and (dport == 443 or sport == 443)
            
            # Convert raw payload to analyze HTTP and DNS
            payload = win_packet.payload
            
            # === DNS Resolution (extract queried domain names) ===
            dns_name = None
            if win_packet.udp and (dport == 53 or sport == 53) and payload and len(payload) > 12:
                try:
                    # Simple DNS name extraction from query
                    dns_data = payload[12:]  # skip DNS header
                    labels = []
                    i = 0
                    while i < len(dns_data) and dns_data[i] != 0:
                        length = dns_data[i]
                        i += 1
                        labels.append(dns_data[i:i+length].decode('ascii', errors='ignore'))
                        i += length
                    if labels:
                        dns_name = '.'.join(labels)
                except Exception:
                    pass
            
            service = self._detect_service(dns_name)
            
            # === INSECURE HTTP ===
            http_info = None
            if win_packet.tcp and (dport == 80 or sport == 80) and payload:
                try:
                    payload_str = payload.decode('utf-8', errors='ignore')
                    if payload_str.startswith(('GET ', 'POST ', 'PUT ', 'DELETE ', 'PATCH ')):
                        parts = payload_str.split('\r\n')[0].split(' ')
                        host = ''
                        for line in payload_str.split('\r\n')[1:]:
                            if line.lower().startswith('host:'):
                                host = line.split(':', 1)[1].strip()
                                break
                        http_info = {"method": parts[0], "path": parts[1] if len(parts) > 1 else '/', "host": host}

                        sensitive = ['password', 'token', 'secret', 'card', 'cvv', 'ssn', 'credit']
                        combined = (parts[1] if len(parts) > 1 else '').lower() + payload_str.lower()[:500]
                        for word in sensitive:
                            if word in combined:
                                threat_type = "SENSITIVE_DATA_LEAK"
                                rule_action = self.rule_engine.get_action_for(threat_type)
                                alert = {"type": threat_type, "severity": "CRITICAL", "action": rule_action,
                                         "detail": f"'{word}' in unencrypted HTTP to {host}"}
                                threats.append(alert)
                                self._add_alert(alert)
                                if rule_action == "DROP": action = "DROP"
                                break

                        if "DROP" not in action:
                            threat_type = "INSECURE_HTTP"
                            rule_action = self.rule_engine.get_action_for(threat_type)
                            alert = {"type": threat_type, "severity": "WARNING", "action": rule_action,
                                     "detail": f"Unencrypted HTTP {parts[0]} to {host}"}
                            threats.append(alert)
                            self._add_alert(alert)
                            if rule_action == "DROP": action = "DROP"
                except:
                    pass

            # === PORT SCAN (Stateful Flow Tracking Mimicry) ===
            # Only flag EXTERNAL IPs doing port scans, never our own machine
            if win_packet.tcp and win_packet.tcp.syn and not win_packet.tcp.ack and src_ip not in self.local_ips:
                now = time.time()
                key = src_ip
                if key not in self.syn_counts:
                    self.syn_counts[key] = []
                self.syn_counts[key].append(now)
                self.syn_counts[key] = [t for t in self.syn_counts[key] if now - t < 10]
                if len(self.syn_counts[key]) > 15:
                    threat_type = "PORT_SCAN"
                    rule_action = self.rule_engine.get_action_for(threat_type)
                    alert = {"type": threat_type, "severity": "HIGH", "action": rule_action,
                             "detail": f"Port scan from {src_ip}: {len(self.syn_counts[key])} SYNs in 10s"}
                    threats.append(alert)
                    self._add_alert(alert)
                    self.syn_counts[key] = []
                    if rule_action == "DROP": action = "DROP"

            # === SUSPICIOUS PORT ===
            if dport in SUSPICIOUS_PORTS or sport in SUSPICIOUS_PORTS:
                port = dport if dport in SUSPICIOUS_PORTS else sport
                threat_type = "SUSPICIOUS_PORT"
                rule_action = self.rule_engine.get_action_for(threat_type)
                alert = {"type": threat_type, "severity": "HIGH", "action": rule_action,
                         "detail": f"Traffic on malicious port {port} ({src_ip} -> {dst_ip})"}
                threats.append(alert)
                self._add_alert(alert)
                if rule_action == "DROP": action = "DROP"

            # === ARP SPOOFING / MITM DETECTION ===
            # Track IP-to-port mappings; if a known IP suddenly comes from a different source, flag it
            if not hasattr(self, '_ip_mac_map'):
                self._ip_mac_map = {}
            
            # Use a simplified approach: track (src_ip -> first seen dst_port pattern)
            # Real ARP is L2, but we can detect MITM indicators via duplicate gateway IPs
            if proto_name == "OTHER" and sport == 0 and dport == 0:
                # This looks like an ARP-like packet at the IP layer
                if src_ip in self._ip_mac_map:
                    old_info = self._ip_mac_map[src_ip]
                    if old_info != dst_ip and src_ip.endswith('.1'):
                        # Gateway IP changed destination — possible MITM/ARP poisoning
                        alert = {"type": "ARP_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                                 "detail": f"Gateway {src_ip} destination changed: {old_info} -> {dst_ip} — possible MITM/ARP poisoning!"}
                        threats.append(alert)
                        self._add_alert(alert)
                        action = "DROP"
                self._ip_mac_map[src_ip] = dst_ip

            # === DNS SPOOFING DETECTION ===
            # Flag DNS responses from non-standard ports or unexpected sources
            if win_packet.udp and sport == 53 and payload:
                # Check for suspiciously fast DNS responses or from non-gateway
                if not hasattr(self, '_dns_servers'):
                    self._dns_servers = set()
                if len(self._dns_servers) > 0 and src_ip not in self._dns_servers:
                    alert = {"type": "DNS_SPOOFING", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                             "detail": f"DNS response from unknown server {src_ip} — possible DNS spoofing/MITM!"}
                    threats.append(alert)
                    self._add_alert(alert)
                    action = "DROP"
                self._dns_servers.add(src_ip)

            # === ICMP FLOOD DETECTION ===
            if win_packet.icmp:
                if not hasattr(self, '_icmp_counts'):
                    self._icmp_counts = {}
                now = time.time()
                key = src_ip
                if key not in self._icmp_counts:
                    self._icmp_counts[key] = []
                self._icmp_counts[key].append(now)
                self._icmp_counts[key] = [t for t in self._icmp_counts[key] if now - t < 5]
                if len(self._icmp_counts[key]) > 20:
                    alert = {"type": "ICMP_FLOOD", "severity": "HIGH", "action": "RECOMMEND_BLOCK",
                             "detail": f"ICMP flood from {src_ip}: {len(self._icmp_counts[key])} packets in 5s — possible DoS!"}
                    threats.append(alert)
                    self._add_alert(alert)
                    self._icmp_counts[key] = []
                    action = "DROP"
            
            # === LARGE PACKET / DATA EXFILTRATION ===
            if payload and len(payload) > 1400 and not is_https:
                if not hasattr(self, '_large_pkt_counts'):
                    self._large_pkt_counts = {}
                now = time.time()
                key = src_ip
                if key not in self._large_pkt_counts:
                    self._large_pkt_counts[key] = []
                self._large_pkt_counts[key].append(now)
                self._large_pkt_counts[key] = [t for t in self._large_pkt_counts[key] if now - t < 10]
                if len(self._large_pkt_counts[key]) > 10:
                    alert = {"type": "DATA_EXFILTRATION", "severity": "CRITICAL", "action": "RECOMMEND_BLOCK",
                             "detail": f"Possible data exfiltration: {len(self._large_pkt_counts[key])} large unencrypted packets from {src_ip}"}
                    threats.append(alert)
                    self._add_alert(alert)
                    self._large_pkt_counts[key] = []
                    action = "DROP"

            data = {
                "src": src_ip if src_ip else "unknown", 
                "dst": dst_ip if dst_ip else "unknown", 
                "proto": proto_name, 
                "size": len(payload) if payload else 0,
                "timestamp": float(time.time()), "dns": dns_name, "http": http_info,
                "https": bool(is_https), "threats": threats, "sport": sport, "dport": dport,
                "flags": "S" if win_packet.tcp and win_packet.tcp.syn else None,
                "service": service,
            }

            if self.count % 5000 == 0:
                print(f"[*] Total Processed: {self.count} | Alerts Blocked: {len(self.alerts)}")
            
            # Verdict execution
            if action == "DROP":
                action = "RECOMMEND_BLOCK"
                # Update threat actions in the alert payload
                for t in threats:
                    if t.get("action") == "DROP":
                        t["action"] = "RECOMMEND_BLOCK"

            # Check manual blocklist
            if src_ip in self.blocked_ips or dst_ip in self.blocked_ips:
                # Silently drop packet from blocked IP
                if self.count % 1000 == 0:
                    print(f"[*] Blocked traffic from/to {src_ip}")
                return

            if self.count % 5000 == 0:
                print(f"[*] Total Processed: {self.count} | Alerts Blocked: {len(self.alerts)}")
            
            # Since everything except blocked IPs is allowed:
            if self.divert_handle:
                self.divert_handle.send(win_packet)
            
            # Broadcast threats immediately + sample every 10th packet for lively UI
            if threats or self.count % 10 == 0:
                self.packet_callback(data)
        except Exception as e:
            # Safety: re-inject to avoid cutting off internet if bug occurs
            if self.divert_handle:
                try:
                    self.divert_handle.send(win_packet)
                except:
                    pass
