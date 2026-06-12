# 🛡️ NetVision

**Next-Gen Network Intelligence & 3D HUD Visualization**

[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![Vite 6+](https://img.shields.io/badge/vite-6+-646CFF.svg)](https://vitejs.dev/)
[![React 18](https://img.shields.io/badge/react-18-61DAFB.svg)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/three.js-r160-black.svg)](https://threejs.org/)


NetVision is a high-performance, real-time local network analyzer and intercepting proxy featuring an immersive 3D-visualized HUD. Designed for elite cybersecurity professionals, it provides deep visibility into network traffic with an integrated threat detection engine.

---

##  Key Features

- **🎮 Cinematic 3D HUD**: Experience network traffic like never before with a real-time 3D packet-flow visualization built with Three.js and React-Three-Fiber.
- **🚨 Advanced Threat Detection**: Intelligent rule engine detecting:
  - **ARP Spoofing/Poisoning** (MITM attempts)
  - **DNS Spoofing** (Rogue name resolution)
  - **Port Scanning** (SYN scan reconnaissance)
  - **ICMP Flooding** (DDoS prevention)
  - **Data Exfiltration** (Unencrypted sensitive transfers)
- **⚡ Actionable Dashboard**: One-click IP blocking to neutralize threats instantly.
- **🛡️ Intercepting Proxy**: Powered by `mitmproxy` to pause, modify, and forward HTTP/S requests in real-time.
- **🧪 One-Click Threat Testing**: Specialized test endpoints to simulate attacks for demonstration and training.
- **💎 Glassmorphic UI**: Sleek, modern interface with advanced Framer Motion animations.

---

##  Screenshots

<img width="1916" height="874" alt="image" src="https://github.com/user-attachments/assets/ddda832f-0aad-4f58-b8ed-6e0cb47be8c2" />
<img width="1919" height="884" alt="image" src="https://github.com/user-attachments/assets/2cac4d28-6170-4810-8a59-6e6d16230c18" />
<img width="1912" height="894" alt="image" src="https://github.com/user-attachments/assets/55e4ffbc-b44c-4ef5-ae97-7b8e3571fd44" />

---

##  Technical Architecture

```mermaid
graph TD
    subgraph "Local Network"
        A[External Nodes] <--> B[Local Gateway]
        B <--> C[NetVision Host Machine]
    end

    subgraph "Backend (Python / FastAPI)"
        D[Scapy Sniffer] -- Raw Packets --> E[Threat Engine]
        E -- Alerts --> F[WebSocket Manager]
        D -- Stats --> F
        G[Proxy Server] -- HTTPS Interception --> H[Packet Data]
        H --> F
    end

    subgraph "Frontend (React / Three.js)"
        F -- JSON Stream --> I[3D HUD Engine]
        I -- Visualize --> J[Interactive Dashboard]
        J -- Block IP --> K[API Controller]
        K -- FireWall Rules --> D
    end

    style D fill:#f96,stroke:#333
    style E fill:#f9f,stroke:#333
    style I fill:#bbf,stroke:#333
    style J fill:#dfd,stroke:#333
```

---

## 🛠️ Tech Stack

- **Backend**: Python 3.10, FastAPI, Scapy (Sniffing), mitmproxy (HTTPS Interception), Websockets, pydivert (Windows Packet Control).
- **Frontend**: Vite, React 18, Tailwind CSS, Three.js, React-Three-Fiber, Framer Motion, Lucide React.
- **Storage**: LocalStorage for session history.

---

## 🚀 Getting Started

### ☁️ Deploy to Vercel (Frontend Demo)

> **Note:** Vercel hosts the **frontend only** — live packet sniffing requires the Python backend running locally or on a server. When no backend is detected, the app automatically enters **Demo Mode** with realistic mock traffic.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/NetVision)

**Manual Vercel deployment steps:**
1. Push the `NetVision/` folder to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → Import your repo.
3. Vercel auto-detects the `vercel.json` — no extra config needed.
4. *(Optional)* Add environment variable `VITE_BACKEND_URL` pointing to your hosted backend URL.
5. Click **Deploy** → your 3D HUD is live! 🚀

---

### Prerequisites (Local / Full Setup)

1.  **Python 3.10+**: Ensure Python is added to your PATH.
2.  **Node.js 18+**: For running the frontend.
3.  **Npcap (Windows)**: Required for Scapy packet sniffing. [Install here](https://npcap.com/#download) (Select "Install Npcap in WinPcap API-compatible Mode").

### Installation

#### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux/Mac
source .venv/bin/activate

pip install -r requirements.txt
python main.py
```
*Note: The backend will automatically request Administrative/UAC privileges for packet sniffing.*

#### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

#### 3. Access the Dashboard
Open your browser and navigate to `http://localhost:3000`.

---

## 🛠️ Usage & Threat Testing

Once the dashboard is running, use the **Threat Control** panel to simulate attacks:
- **Test MITM**: Simulates an ARP Poisoning attack.
- **Test Port Scan**: Simulates high-frequency SYN scans.
- **Test ICMP Flood**: Simulates a DDoS attempt.

Each alert provides a **Block IP** button that immediately adds the malicious IP to the backend's drop-list.

---

##  Recent Changes

-  Implemented comprehensive **MITM/ARP/DNS Threat Detection**.
-  Added **Persistent Session History** and global threat logging.
-  Integrated **Actionable Dashboards** for manual threat remediation.
-  Enhanced **3D Welcome Screen** with Matrix-style typewriter animations.
-  optimized **WebSocket Protocol** for high-throughput packet handling.

---

<p align="center">
  <b>Made with 🛡️ by Supratim</b><br>
  <i>Elite Cybersecurity Architect AI</i>
</p>
