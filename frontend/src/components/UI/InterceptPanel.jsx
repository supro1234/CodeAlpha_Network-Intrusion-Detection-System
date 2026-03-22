import React, { useState, useEffect } from 'react';
import { Send, X, Edit3, Trash2, Zap, ZapOff } from 'lucide-react';
import axios from 'axios';

const API = 'http://localhost:8000';

const InterceptPanel = () => {
  const [pendingFlows, setPendingFlows] = useState([]);
  const [selectedFlow, setSelectedFlow] = useState(null);
  const [modifiedContent, setModifiedContent] = useState("");
  const [active, setActive] = useState(true);

  const fetchPending = async () => {
    try {
      const res = await axios.get(`${API}/proxy/pending`);
      setPendingFlows(res.data || []);
    } catch (e) {}
  };

  useEffect(() => {
    if (!active) return;
    fetchPending();
    const interval = setInterval(fetchPending, 3000);
    return () => clearInterval(interval);
  }, [active]);

  const handleAction = async (id, action) => {
    try {
      await axios.post(`${API}/proxy/intercept`, { id, action, content: modifiedContent });
      fetchPending();
      setSelectedFlow(null);
    } catch (e) { console.error(e); }
  };

  return (
    <div className="absolute right-6 top-28 bottom-6 w-[340px] glass rounded-2xl p-4 flex flex-col pointer-events-auto overflow-hidden z-10 border border-white/5">
      <div className="flex items-center justify-between mb-3 border-b border-white/5 pb-3">
        <h2 className="font-bold text-xs tracking-[0.2em] uppercase flex items-center gap-2 text-blue-200">
          <Edit3 size={14} className="text-amber-400" /> Intercept / Proxy
        </h2>
        <button
          onClick={() => setActive(!active)}
          className={`text-[9px] px-2 py-0.5 rounded font-bold tracking-widest transition-colors ${
            active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
          }`}
        >
          {active ? <span className="flex items-center gap-1"><Zap size={9} /> ACTIVE</span> : <span className="flex items-center gap-1"><ZapOff size={9} /> PAUSED</span>}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 mb-3 scrollbar-thin">
        {pendingFlows.map((flow) => (
          <div
            key={flow.id}
            onClick={() => { setSelectedFlow(flow); setModifiedContent(flow.content || ''); }}
            className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
              selectedFlow?.id === flow.id
                ? 'bg-amber-500/10 border-amber-500/30'
                : 'bg-white/[0.02] border-white/[0.03] hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-bold text-amber-400">{flow.method}</span>
              <span className="text-[8px] text-slate-500 font-mono">{(flow.id || '').slice(0, 8)}</span>
            </div>
            <p className="text-[10px] text-slate-300 truncate mt-0.5">{flow.url}</p>
          </div>
        ))}
        {pendingFlows.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center opacity-20 pt-20">
            <Send size={30} className="mb-2" />
            <p className="text-[10px] tracking-widest">No intercepted traffic</p>
            <p className="text-[8px] mt-1 text-slate-500">Configure browser proxy to localhost:8080</p>
          </div>
        )}
      </div>

      {selectedFlow && (
        <div className="border-t border-white/5 pt-3">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[9px] text-slate-400 uppercase tracking-widest">Payload Editor</span>
            <div className="flex gap-1.5">
              <button
                onClick={() => handleAction(selectedFlow.id, 'forward')}
                className="bg-emerald-600 hover:bg-emerald-500 text-white p-1.5 rounded text-[10px] transition-colors flex items-center gap-1"
              >
                <Send size={10} /> Forward
              </button>
              <button
                onClick={() => handleAction(selectedFlow.id, 'drop')}
                className="bg-red-600 hover:bg-red-500 text-white p-1.5 rounded text-[10px] transition-colors flex items-center gap-1"
              >
                <Trash2 size={10} /> Drop
              </button>
            </div>
          </div>
          <textarea
            className="w-full h-32 bg-black/40 border border-white/10 rounded-lg p-2 text-[10px] font-mono text-emerald-400 focus:outline-none focus:border-amber-500/50 resize-none"
            value={modifiedContent}
            onChange={(e) => setModifiedContent(e.target.value)}
          />
        </div>
      )}
    </div>
  );
};

export default InterceptPanel;
