"""
Aegis NetVision — Threat Simulation Test Script
================================================
USAGE:
  python test_threats.py [test_name]

TESTS:
  all          - Run all simulations
  arp          - ARP spoofing (sends real packets + injects via API)
  portscan     - Port scan simulation
  http         - Insecure HTTP leak simulation
  inject       - Inject fake threats via API only

Must be run as Administrator for ARP/portscan tests.
"""
import sys
import time
import json

def api_post(path, data=None):
    """POST to the backend API"""
    from urllib.request import urlopen, Request
    url = f"http://localhost:8000{path}"
    req = Request(url, method="POST", data=data or b'',
                  headers={"Content-Type": "application/json"})
    try:
        res = urlopen(req, timeout=5)
        return json.loads(res.read())
    except Exception as e:
        print(f"  ✗ API call failed: {e}")
        return None

def api_get(path):
    from urllib.request import urlopen
    try:
        return json.loads(urlopen(f"http://localhost:8000{path}", timeout=5).read())
    except Exception as e:
        print(f"  ✗ API call failed: {e}")
        return None


def test_inject_api():
    """Inject fake threat packets via the backend API"""
    print("\n" + "="*60)
    print("  TEST: API Threat Injection")
    print("="*60)

    print("\n[1/2] Injecting ARP Spoofing alert...")
    result = api_post("/test/arp-spoof")
    if result:
        print(f"  ✓ ARP Spoof injected: {result}")

    time.sleep(1)

    print("\n[2/2] Injecting all threat types...")
    result = api_post("/test/inject-threats")
    if result:
        print(f"  ✓ Threats injected: {result}")

    time.sleep(1)

    print("\n  Checking stats...")
    stats = api_get("/stats")
    if stats:
        print(f"  ✓ Packets: {stats.get('packets', 0)}")
        print(f"  ✓ Alerts: {stats.get('threats', 0)}")

    print("\n" + "="*60)
    print("  ✓ CHECK AEGIS UI — threats should appear in the Threat Monitor!")
    print("="*60)


def test_arp_spoof():
    """Simulate ARP spoofing — sends real packets AND injects via API"""
    print("\n" + "="*60)
    print("  TEST: ARP Spoofing Simulation")
    print("="*60)

    # Step 1: Send real ARP packets (sniffer on another machine would catch these)
    try:
        from scapy.all import ARP, Ether, sendp, get_if_hwaddr, conf
        iface = conf.iface
        my_mac = get_if_hwaddr(iface)
        print(f"\n  Interface: {iface}")
        print(f"  My MAC: {my_mac}")
        
        target_ip = "192.168.1.1"
        print(f"\n  Sending real ARP replies for {target_ip}...")
        
        for i in range(3):
            pkt = Ether(dst="ff:ff:ff:ff:ff:ff") / ARP(
                op=2, psrc=target_ip,
                hwsrc=f"aa:bb:cc:dd:ee:{i:02x}",
                pdst="192.168.29.179"
            )
            sendp(pkt, verbose=False, iface=iface)
            print(f"  [ARP {i+1}/3] Sent: {target_ip} is-at aa:bb:cc:dd:ee:{i:02x}")
            time.sleep(0.5)
        
        print("  ✓ Real ARP packets sent on network")
    except Exception as e:
        print(f"\n  [!] Could not send real ARP packets: {e}")

    # Step 2: ALSO inject via API so the UI always shows the detection
    print("\n  Injecting ARP threat via API (for UI visibility)...")
    result = api_post("/test/arp-spoof")
    if result:
        print(f"  ✓ ARP Spoof alert injected into UI: {result}")

    print("\n  ✓ Aegis Threat Monitor should now show ARP_SPOOFING in red!")


def test_port_scan():
    """Simulate a port scan"""
    print("\n" + "="*60)
    print("  TEST: Port Scan Simulation")
    print("="*60)

    # Send via API for guaranteed UI visibility
    print("\n  Injecting port scan threat via API...")
    result = api_post("/test/inject-threats")
    if result:
        print(f"  ✓ Port scan + other threats injected: {result}")

    # Also try real SYN packets
    try:
        from scapy.all import IP, TCP, send
        target = "127.0.0.1"
        ports = [21, 22, 23, 25, 53, 80, 443, 8080, 3306, 5432, 27017, 6379, 9200, 3389, 5900, 8443, 9090, 4443, 8888, 1080]
        
        print(f"\n  Sending SYN packets to {target} on {len(ports)} ports...")
        for port in ports:
            pkt = IP(dst=target) / TCP(dport=port, flags="S")
            send(pkt, verbose=False)
            time.sleep(0.05)
        print(f"  ✓ {len(ports)} SYN packets sent")
    except Exception as e:
        print(f"  [!] Real SYN scan skipped: {e}")

    print("\n  ✓ Check Aegis for PORT_SCAN alerts!")


def test_insecure_http():
    """Generate insecure HTTP traffic"""
    print("\n" + "="*60)
    print("  TEST: Insecure HTTP Traffic")
    print("="*60)
    
    from urllib.request import urlopen
    urls = [
        "http://httpbin.org/get?password=test123&token=secret",
        "http://example.com",
    ]
    
    for url in urls:
        try:
            print(f"  [HTTP] GET {url}")
            urlopen(url, timeout=5)
            print(f"  ✓ Unencrypted response received")
        except Exception as e:
            print(f"  ~ Sent ({type(e).__name__})")
        time.sleep(0.5)
    
    print("\n  ✓ Check Aegis for INSECURE_HTTP alerts!")


def main():
    print("""
    ╔══════════════════════════════════════════════════════╗
    ║        AEGIS NETVISION — THREAT TEST SUITE          ║
    ║                                                      ║
    ║  Make sure Aegis backend is running (npm run dev).   ║
    ╚══════════════════════════════════════════════════════╝
    """)

    test = sys.argv[1] if len(sys.argv) > 1 else "inject"

    if test == "all":
        test_inject_api()
        time.sleep(1)
        test_arp_spoof()
        time.sleep(1)
        test_port_scan()
        time.sleep(1)
        test_insecure_http()
    elif test == "inject":
        test_inject_api()
    elif test == "arp":
        test_arp_spoof()
    elif test == "portscan":
        test_port_scan()
    elif test == "http":
        test_insecure_http()
    else:
        print(f"  Unknown test: {test}")
        print("  Available: all, inject, arp, portscan, http")

    print("\n\n  Done! Check the Aegis NetVision UI for detected threats.\n")

if __name__ == "__main__":
    main()
