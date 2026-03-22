import React, { useState, useEffect } from 'react';
import { Shield, Eye, Trash2, Clock, ChevronDown, ChevronUp } from 'lucide-react';
import axios from 'axios';

const API = 'http://localhost:8000';

const SEVERITY_COLORS = {
  CRITICAL: { bg: 'bg-red-500/10', border: 'border-red-500/30', text: 'text-red-400', dot: 'bg-red-500' },
  HIGH: { bg: 'bg-orange-500/10', border: 'border-orange-500/30', text: 'text-orange-400', dot: 'bg-orange-500' },
  WARNING: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', dot: 'bg-amber-500' },
};

const ThreatDashboard = ({ threats = [], onClearThreats, blockedIps = [], blockIp }) => {
  const [stats, setStats] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);

  const allThreats = threats.slice().reverse();
  const criticalCount = allThreats.filter(t => t.severity === 'CRITICAL').length;
  const highCount = allThreats.filter(t => t.severity === 'HIGH').length;
  const warningCount = allThreats.filter(t => t.severity === 'WARNING').length;

  // Load history from localStorage
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('aegis_history') || '[]');
      setHistory(saved);
    } catch { setHistory([]); }
  }, []);

  const fetchStats = async () => {
    try {
      const resStats = await axios.get(`${API}/stats`);
      setStats(resStats.data);
    } catch (e) {}
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, []);

  // Save session to history when threats exist
  useEffect(() => {
    if (threats.length > 0) {
      try {
        const existing = JSON.parse(localStorage.getItem('aegis_history') || '[]');
        // Update current session
        const session = {
          id: sessionStorage.getItem('aegis_session_id') || Date.now().toString(),
          date: new Date().toLocaleString(),
          threats: threats.length,
          critical: threats.filter(t => t.severity === 'CRITICAL').length,
          high: threats.filter(t => t.severity === 'HIGH').length,
          warning: threats.filter(t => t.severity === 'WARNING').length,
          items: threats.slice(-10)
        };
        sessionStorage.setItem('aegis_session_id', session.id);
        // Replace or add session
        const idx = existing.findIndex(s => s.id === session.id);
        if (idx >= 0) existing[idx] = session;
        else existing.push(session);
        // Keep last 20 sessions
        const trimmed = existing.slice(-20);
        localStorage.setItem('aegis_history', JSON.stringify(trimmed));
        setHistory(trimmed);
      } catch {}
    }
  }, [threats]);

  const clearHistory = () => {
    localStorage.removeItem('aegis_history');
    setHistory([]);
  };

  return (
    <div className="absolute right-6 top-28 bottom-6 w-[340px] glass rounded-2xl p-4 flex flex-col pointer-events-auto overflow-hidden z-10 border border-white/5">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-3">
        <h2 className="font-bold text-xs tracking-[0.2em] text-blue-200 flex items-center gap-2">
          <Shield size={14} className="text-red-400" /> THREAT_MONITOR
        </h2>
        <div className="flex items-center gap-2">
          {threats.length > 0 && (
            <button onClick={onClearThreats} className="text-[9px] px-2 py-0.5 rounded bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors flex items-center gap-1" title="Clear all threats">
              <Trash2 size={9} /> Clear
            </button>
          )}
          <span className={`text-[9px] px-2 py-0.5 rounded font-bold tracking-widest ${
            allThreats.length > 0 ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'
          }`}>
            {allThreats.length > 0 ? `${allThreats.length} ALERTS` : 'ALL CLEAR'}
          </span>
        </div>
      </div>

      {/* Threat Counters */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-red-500/5 rounded-lg p-2 text-center border border-red-500/10">
          <div className="text-lg font-black text-red-400">{criticalCount}</div>
          <div className="text-[8px] text-red-400/60 uppercase tracking-wider">Critical</div>
        </div>
        <div className="bg-orange-500/5 rounded-lg p-2 text-center border border-orange-500/10">
          <div className="text-lg font-black text-orange-400">{highCount}</div>
          <div className="text-[8px] text-orange-400/60 uppercase tracking-wider">High</div>
        </div>
        <div className="bg-amber-500/5 rounded-lg p-2 text-center border border-amber-500/10">
          <div className="text-lg font-black text-amber-400">{warningCount}</div>
          <div className="text-[8px] text-amber-400/60 uppercase tracking-wider">Warning</div>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="bg-white/[0.02] rounded-lg p-2 mb-3 border border-white/5 flex justify-between text-[9px] text-slate-500">
          <span>Packets: <span className="text-blue-400 font-bold">{stats.packets}</span></span>
          <span>ARP: <span className="text-purple-400 font-bold">{Object.keys(stats.arp_table || {}).length}</span></span>
          <span>Alerts: <span className="text-red-400 font-bold">{stats.threats}</span></span>
        </div>
      )}

      {/* Threat List */}
      <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin mb-2">
        {allThreats.map((t, i) => {
          const colors = SEVERITY_COLORS[t.severity] || SEVERITY_COLORS.WARNING;
          const isBlocked = blockedIps.includes(t.src);
          return (
            <div key={i} className={`p-2.5 rounded-lg border ${colors.bg} ${colors.border}`}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5 flex-1">
                  <div className={`w-1.5 h-1.5 rounded-full ${t.action === 'DROP' || t.action === 'RECOMMEND_BLOCK' ? 'bg-rose-500 shadow-[0_0_8px_#f43f5e]' : colors.dot}`} />
                  <span className={`text-[10px] font-black tracking-wider ${t.action === 'DROP' || t.action === 'RECOMMEND_BLOCK' ? 'text-rose-500' : colors.text}`}>{t.type}</span>
                  {t.action === 'DROP' && <span className="text-[7px] bg-rose-500/20 text-rose-500 px-1 rounded ml-1 border border-rose-500/30">BLOCKED</span>}
                  {t.action === 'RECOMMEND_BLOCK' && !isBlocked && <span className="text-[7px] bg-orange-500/20 text-orange-500 px-1 rounded ml-1 border border-orange-500/30">RECOMMENDED: BLOCK</span>}
                </div>
                {t.action === 'RECOMMEND_BLOCK' && !isBlocked && (
                  <button onClick={() => blockIp(t.src)} className="text-[8px] bg-rose-600 hover:bg-rose-500 text-white px-2 py-0.5 rounded transition-colors shrink-0">BLOCK IP</button>
                )}
                {isBlocked && (
                  <span className="text-[8px] text-rose-500 font-bold border border-rose-500/30 px-1.5 rounded bg-rose-500/10 shrink-0">IP BLOCKED</span>
                )}
                <span className="text-[8px] text-slate-600 ml-2">{t.severity}</span>
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">{t.detail}</p>
              {t.src && (
                <div className="text-[8px] text-slate-600 mt-1">
                  {t.src} → {t.dst} • {new Date(t.timestamp * 1000).toLocaleTimeString()}
                </div>
              )}
            </div>
          );
        })}
        {allThreats.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center opacity-20 pt-10">
            <Eye size={30} className="mb-3" />
            <p className="text-[10px] tracking-widest">Monitoring for threats...</p>
          </div>
        )}
      </div>

      {/* History Section */}
      <div className="border-t border-white/5 pt-2">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="w-full flex items-center justify-between text-[9px] text-slate-500 hover:text-slate-300 transition-colors py-1"
        >
          <span className="flex items-center gap-1.5"><Clock size={10} /> SESSION HISTORY ({history.length})</span>
          {showHistory ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
        </button>

        {showHistory && (
          <div className="mt-2 space-y-1.5 max-h-[150px] overflow-y-auto scrollbar-thin">
            {history.slice().reverse().map((s, i) => (
              <div key={i} className="bg-white/[0.02] rounded-lg p-2 border border-white/5 text-[9px]">
                <div className="flex justify-between text-slate-500">
                  <span>{s.date}</span>
                  <span>{s.threats} alerts</span>
                </div>
                <div className="flex gap-3 mt-1">
                  {s.critical > 0 && <span className="text-red-400">{s.critical} CRIT</span>}
                  {s.high > 0 && <span className="text-orange-400">{s.high} HIGH</span>}
                  {s.warning > 0 && <span className="text-amber-400">{s.warning} WARN</span>}
                </div>
              </div>
            ))}
            {history.length === 0 && (
              <p className="text-[9px] text-slate-600 text-center py-2">No history yet</p>
            )}
            {history.length > 0 && (
              <button onClick={clearHistory} className="w-full text-[8px] text-red-400/50 hover:text-red-400 transition-colors py-1 flex items-center justify-center gap-1">
                <Trash2 size={8} /> Clear History
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ThreatDashboard;
