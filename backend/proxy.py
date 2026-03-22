from mitmproxy import http
import urllib.request
import json
import threading

class InterceptAddon:
    def __init__(self, backend_url="http://localhost:8000/proxy/report"):
        self.backend_url = backend_url
        self.intercepted_flows = {}

    def request(self, flow: http.HTTPFlow):
        # Report the flow to the backend and pause it
        flow.intercept()
        self.intercepted_flows[flow.id] = flow
        
        try:
            payload = {
                "id": flow.id,
                "method": flow.request.method,
                "url": flow.request.url,
                "headers": dict(flow.request.headers),
                "content": flow.request.text
            }
            # Simple async report to backend
            threading.Thread(target=self._report_to_backend, args=(payload,), daemon=True).start()
        except Exception as e:
            print(f"[*] Proxy Error: {e}")

    def _report_to_backend(self, payload):
        try:
            data = json.dumps(payload).encode('utf-8')
            req = urllib.request.Request(self.backend_url, data=data, headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=2) as response:
                pass
        except Exception as e:
            print(f"[*] Report error: {e}")

    def resume_flow(self, flow_id, modified_content=None):
        if flow_id in self.intercepted_flows:
            flow = self.intercepted_flows.pop(flow_id)
            if modified_content:
                flow.request.text = modified_content
            flow.resume()

addons = [InterceptAddon()]
