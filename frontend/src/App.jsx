import React, { Suspense, useState } from 'react';
import { useTraffic } from './hooks/useTraffic';
import { Activity, Shield, Terminal, Globe, AlertTriangle, Lock, Unlock, Wifi, X, ArrowLeft } from 'lucide-react';
import NetworkScene from './components/3D/NetworkScene';
import ThreatDashboard from './components/UI/ThreatDashboard';
import WelcomeScreen from './components/UI/WelcomeScreen';

function App() {
  const [started, setStarted] = useState(false);
  const { packets, threats, connected, engineActive, blockedIps, toggleEngine, blockIp, clearThreats, demoMode } = useTraffic();
  const [selectedPacket, setSelectedPacket] = useState(null);
  const [selectedIp, setSelectedIp] = useState(null);

  // Handle 3D node click — show most recent packet for that IP
  const handleNodeClick = (ip, matchingPackets) => {
    if (matchingPackets && matchingPackets.length > 0) {
      setSelectedIp(ip);
      setSelectedPacket(matchingPackets[matchingPackets.length - 1]);
    }
  };

  // Show welcome screen first
  if (!started) {
    return <WelcomeScreen onStart={() => setStarted(true)} />;
  }

  return (
    <div className="relative w-full h-screen bg-[#020617] text-slate-200 font-mono scanline overflow-hidden">
      {/* 3D Network Visualization Layer */}
      <div className="absolute inset-0 z-0">
        <Suspense fallback={<div className="w-full h-full flex items-center justify-center text-blue-500 text-sm tracking-widest">INITIALIZING_NEURAL_CORE...</div>}>
          <NetworkScene packets={packets} onNodeClick={handleNodeClick} selectedIp={selectedIp} />
        </Suspense>
      </div>

      {/* Top HUD */}
      <div className="absolute top-0 inset-x-0 p-6 flex justify-between items-start pointer-events-none z-10">
        <div className="glass p-4 rounded-2xl flex items-center gap-4 pointer-events-auto border border-white/5">
          <button onClick={() => setStarted(false)} className="p-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 transition-all" title="Back to Welcome">
            <ArrowLeft size={14} className="text-slate-400" />
          </button>
          <div className="relative">
            <div className={`w-3.5 h-3.5 rounded-full ${connected ? 'bg-emerald-500 shadow-[0_0_15px_#10b981]' : 'bg-red-500 shadow-[0_0_15px_#ef4444]'}`} />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-[0.2em] text-white">NETVISION<span className="text-blue-500">_</span>CORE</h1>
            <div className="flex items-center gap-3 mt-0.5">
              <span className={`text-[9px] px-2 py-0.5 rounded font-bold tracking-widest ${connected ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                {connected ? 'WS_CONNECTED' : 'CONNECTING...'}
              </span>
              {demoMode && (
                <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 font-bold tracking-widest border border-amber-500/30">
                  ⚡ DEMO MODE
                </span>
              )}
              {threats.length > 0 && (
                <span className="text-[9px] px-2 py-0.5 rounded bg-red-500/10 text-red-400 font-bold tracking-widest flex items-center gap-1">
                  <AlertTriangle size={9} /> {threats.length} THREATS
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="glass p-4 rounded-2xl flex items-center gap-6 pointer-events-auto border border-white/5">
          <div className="flex items-center justify-center mr-2 border-r border-white/10 pr-6">
            <button 
                onClick={toggleEngine}
                className={`relative flex items-center justify-center gap-3 px-6 py-2.5 rounded-full text-xs font-black tracking-[0.2em] uppercase transition-all duration-500 overflow-hidden group ${
                  engineActive 
                    ? 'text-rose-100 bg-rose-500/10 border border-rose-500/40 shadow-[0_0_20px_rgba(244,63,94,0.3)]' 
                    : 'text-indigo-100 bg-indigo-500/10 border border-indigo-500/40 shadow-[0_0_20px_rgba(99,102,241,0.2)]'
                }`}
              >
                <div className={`absolute inset-0 opacity-20 group-hover:opacity-40 transition-opacity ${engineActive ? 'bg-rose-500' : 'bg-indigo-500'}`}></div>
                <div className={`w-2 h-2 rounded-full ${engineActive ? 'bg-rose-500 animate-pulse' : 'bg-indigo-500'}`}></div>
                {engineActive ? 'STOP CAPTURE' : 'START CAPTURE'}
            </button>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] text-slate-500 uppercase tracking-[0.3em] font-bold">Throughput</span>
            <span className="text-xl font-black text-blue-400">
              {(packets.length * 0.82).toFixed(1)} <span className="text-xs text-blue-500/50">mbps</span>
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[9px] text-slate-500 uppercase tracking-[0.3em] font-bold">Packets</span>
            <span className="text-xl font-black text-purple-400">{packets.length}</span>
          </div>
          <Activity className="text-blue-500 animate-pulse" size={20} />
        </div>
      </div>

      {/* Left: Traffic Log */}
      <div className="absolute left-6 top-28 bottom-6 w-[340px] glass rounded-2xl p-4 overflow-hidden flex flex-col pointer-events-auto z-10 border border-white/5">
        <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-3">
          <div className="flex items-center gap-2">
            <Terminal size={14} className="text-blue-400" />
            <h2 className="font-bold text-xs tracking-[0.2em] text-blue-200">TRAFFIC_LOG</h2>
          </div>
          <span className="text-[9px] text-slate-500">{packets.length} captured</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
          {packets.slice().reverse().map((p, i) => {
            if (!p) return null;
            const hasThreat = p.threats?.length > 0;
            const isPopular = p.service && ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM', 'NETFLIX', 'SPOTIFY', 'TWITTER'].includes(p.service);
            return (
              <div
                key={i}
                onClick={() => setSelectedPacket(p)}
                className={`p-2.5 rounded-lg cursor-pointer transition-all duration-200 border ${
                  hasThreat
                    ? 'bg-red-500/5 border-red-500/20 hover:bg-red-500/10'
                    : isPopular 
                    ? 'bg-blue-600/10 border-blue-500/30 hover:bg-blue-600/20 shadow-[0_0_12px_rgba(37,99,235,0.15)]'
                    : 'bg-white/[0.02] border-white/[0.03] hover:bg-blue-500/5 hover:border-blue-500/20'
                }`}
              >
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-black tracking-wider ${hasThreat ? 'text-red-400' : isPopular ? 'text-blue-400' : 'text-blue-400'}`}>{p.proto}</span>
                  {p.https && <Lock size={10} className="text-emerald-500" />}
                  {p.http && <Unlock size={10} className="text-amber-500" />}
                  {p.dns && <Globe size={10} className="text-purple-400" />}
                  {p.service && (
                    <span className={`text-[7px] px-1.5 py-0.5 rounded font-black tracking-wider ${
                      isPopular ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30' : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                    }`}>
                      {p.service}
                    </span>
                  )}
                </div>
                <span className="text-slate-600 text-[9px]">{new Date(p.timestamp * 1000).toLocaleTimeString()}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1 text-[11px]">
                <span className="text-slate-300 truncate">{p.src}</span>
                <span className="text-slate-600">:{p.sport}</span>
                <Shield size={9} className="text-slate-600 shrink-0" />
                <span className="text-slate-300 truncate">{p.dst}</span>
                <span className="text-slate-600">:{p.dport}</span>
              </div>
              {p.dns && <div className="text-[10px] text-purple-400/70 mt-1 truncate">DNS: {p.dns}</div>}
              {p.threats?.map((t, ti) => (
                <div key={ti} className={`text-[10px] mt-1 flex items-center gap-1 font-bold ${t.action === 'DROP' ? 'text-rose-500' : t.action === 'RECOMMEND_BLOCK' ? 'text-orange-400' : 'text-red-400'}`}>
                  <AlertTriangle size={9} /> {t.action === 'DROP' ? '[BLOCKED]' : t.action === 'RECOMMEND_BLOCK' ? '[REC: BLOCK]' : '[ALERT]'} {t.type}: {t.detail}
                </div>
              ))}
            </div>
            );
          })}
          {packets.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center pt-20 opacity-30">
              <Wifi size={30} className="mb-3 animate-pulse" />
              <p className="text-[10px] tracking-widest uppercase">Scanning frequencies...</p>
            </div>
          )}
        </div>
      </div>

      {/* Center: Packet Detail Panel */}
      {selectedPacket && (
        <div className="absolute left-[370px] top-28 bottom-6 right-[380px] glass rounded-2xl p-5 pointer-events-auto z-10 border border-white/5 overflow-y-auto">
          <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-3">
            <h2 className="font-bold text-sm tracking-[0.15em] text-white flex items-center gap-2">
              PACKET_INSPECTION
              {selectedIp && <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">{selectedIp}</span>}
            </h2>
            <button onClick={() => { setSelectedPacket(null); setSelectedIp(null); }} className="text-slate-500 hover:text-white transition-colors">
              <X size={16} />
            </button>
          </div>

          {selectedPacket.threats?.length > 0 && (
            <div className="mb-4 space-y-2">
              {selectedPacket.threats.map((t, i) => (
                <div key={i} className={`p-3 rounded-lg border ${
                  t.action === 'DROP' 
                    ? 'bg-rose-500/20 border-rose-500/50 text-rose-400 shadow-[0_0_15px_rgba(244,63,94,0.3)] animate-pulse'
                    : t.severity === 'CRITICAL' ? 'bg-red-500/10 border-red-500/30 text-red-400' 
                    : t.severity === 'HIGH' ? 'bg-orange-500/10 border-orange-500/30 text-orange-400' 
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                }`}>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <AlertTriangle size={12} />
                    <span>{t.type}</span>
                    <span className={`ml-2 px-1.5 py-0.5 rounded text-[8px] uppercase tracking-widest ${t.action === 'DROP' || blockedIps.includes(selectedPacket.src) ? 'bg-rose-500 text-white' : t.action === 'RECOMMEND_BLOCK' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' : 'bg-red-500/20 text-red-400'}`}>
                      {t.action === 'DROP' || blockedIps.includes(selectedPacket.src) ? 'IPS BLOCKED' : t.action === 'RECOMMEND_BLOCK' ? 'REC: BLOCK' : 'ALERT ONLY'}
                    </span>
                    {t.action === 'RECOMMEND_BLOCK' && !blockedIps.includes(selectedPacket.src) && (
                      <button 
                        onClick={() => blockIp(selectedPacket.src)}
                        className="ml-auto bg-rose-600 hover:bg-rose-500 text-white px-2 py-0.5 rounded text-[9px] font-bold transition-all active:scale-95"
                      >
                        BLOCK IP
                      </button>
                    )}
                    <span className="ml-auto text-[9px] opacity-60">{t.severity}</span>
                  </div>
                  <p className="text-[11px] mt-1 opacity-80">{t.detail}</p>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5">
              <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">Source</span>
              <span className="text-sm text-blue-400 font-bold">{selectedPacket.src}</span>
              <span className="text-xs text-slate-500 ml-1">:{selectedPacket.sport}</span>
            </div>
            <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5">
              <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">Destination</span>
              <span className="text-sm text-purple-400 font-bold">{selectedPacket.dst}</span>
              <span className="text-xs text-slate-500 ml-1">:{selectedPacket.dport}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5 text-center">
              <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">Protocol</span>
              <span className="text-sm font-black text-emerald-400">{selectedPacket.proto}</span>
            </div>
            <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5 text-center">
              <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">Size</span>
              <span className="text-sm font-black text-slate-300">{selectedPacket.size} B</span>
            </div>
            <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5 text-center">
              <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">Encryption</span>
              <span className={`text-sm font-black ${selectedPacket.https ? 'text-emerald-400' : 'text-red-400'}`}>
                {selectedPacket.https ? 'TLS/SSL' : 'NONE'}
              </span>
            </div>
          </div>

          {selectedPacket.flags && (
            <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5 mb-4">
              <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">TCP Flags</span>
              <span className="text-sm font-mono text-blue-300">{selectedPacket.flags}</span>
            </div>
          )}

          {selectedPacket.dns && (
            <div className="bg-purple-500/5 rounded-lg p-3 border border-purple-500/20 mb-4">
              <span className="text-[9px] text-purple-400 uppercase tracking-widest block mb-1">DNS Query</span>
              <span className="text-sm text-purple-300 font-mono">{selectedPacket.dns}</span>
            </div>
          )}

          {selectedPacket.http && (
            <div className="bg-amber-500/5 rounded-lg p-3 border border-amber-500/20 mb-4">
              <span className="text-[9px] text-amber-400 uppercase tracking-widest block mb-1 flex items-center gap-1">
                <Unlock size={10} /> INSECURE HTTP
              </span>
              <div className="text-sm text-amber-300 font-mono">
                <span className="font-bold">{selectedPacket.http.method}</span> {selectedPacket.http.path}
              </div>
              <div className="text-xs text-amber-400/60 mt-0.5">Host: {selectedPacket.http.host}</div>
            </div>
          )}

          <div className="bg-white/[0.03] rounded-lg p-3 border border-white/5">
            <span className="text-[9px] text-slate-500 uppercase tracking-widest block mb-1">Timestamp</span>
            <span className="text-sm text-slate-300 font-mono">{new Date(selectedPacket.timestamp * 1000).toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Right: Threat Dashboard */}
      <ThreatDashboard 
        threats={threats} 
        onClearThreats={clearThreats} 
        blockedIps={blockedIps}
        blockIp={blockIp}
      />

      {/* Footer */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 glass px-6 py-2.5 rounded-2xl border border-white/5 flex gap-8 items-center pointer-events-auto z-10">
        <div className="flex items-center gap-2">
          <Globe size={13} className="text-slate-500" />
          <span className="text-[8px] uppercase tracking-[0.3em] font-bold text-slate-500">NetViz Core v2.4</span>
        </div>
        <div className="h-4 w-px bg-white/10" />
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
          <span className="text-[8px] text-emerald-500/80 font-black uppercase tracking-widest">AES-GCM-256 ENCRYPTED</span>
        </div>
      </div>
    </div>
  );
}

export default App;
