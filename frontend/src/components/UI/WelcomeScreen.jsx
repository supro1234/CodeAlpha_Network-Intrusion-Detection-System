import React, { useState, useEffect, useRef } from 'react';
import { Shield, ChevronRight, Zap, Eye, Lock, Wifi, Hexagon } from 'lucide-react';

const WelcomeScreen = ({ onStart }) => {
  const [phase, setPhase] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [mousePos, setMousePos] = useState({ x: 0.5, y: 0.5 });
  const canvasRef = useRef(null);
  const fullText = 'NETVISION';

  // Typewriter
  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      if (i <= fullText.length) { setTypedText(fullText.slice(0, i)); i++; }
      else { clearInterval(timer); setTimeout(() => setPhase(1), 400); }
    }, 70);
    return () => clearInterval(timer);
  }, []);

  // Track mouse for parallax
  useEffect(() => {
    const handler = (e) => {
      setMousePos({ x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
    };
    window.addEventListener('mousemove', handler);
    return () => window.removeEventListener('mousemove', handler);
  }, []);

  // Canvas animation - cyber matrix rain + hex grid
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let drops = [];
    let hexNodes = [];
    let time = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      drops = Array.from({ length: Math.floor(canvas.width / 18) }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        speed: 1 + Math.random() * 3,
        char: String.fromCharCode(0x30A0 + Math.random() * 96)
      }));
      hexNodes = Array.from({ length: 40 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        size: 2 + Math.random() * 4
      }));
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      time += 0.01;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.15)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Matrix rain
      ctx.font = '13px monospace';
      drops.forEach(d => {
        const alpha = 0.03 + Math.sin(time + d.x) * 0.02;
        ctx.fillStyle = `rgba(59, 130, 246, ${alpha})`;
        d.char = Math.random() > 0.98 ? String.fromCharCode(0x30A0 + Math.random() * 96) : d.char;
        ctx.fillText(d.char, d.x, d.y);
        d.y += d.speed;
        if (d.y > canvas.height) { d.y = -10; d.x = Math.random() * canvas.width; }
      });

      // Hex nodes
      hexNodes.forEach((n, i) => {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;

        // Glow
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(99, 102, 241, ${0.15 + Math.sin(time * 2 + i) * 0.1})`;
        ctx.fill();

        // Connect nearby nodes
        hexNodes.forEach((m, j) => {
          if (j <= i) return;
          const dx = n.x - m.x, dy = n.y - m.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 200) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(59, 130, 246, ${0.06 * (1 - dist / 200)})`;
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        });
      });

      // Center hex ring
      const cx = canvas.width / 2, cy = canvas.height / 2;
      for (let ring = 0; ring < 3; ring++) {
        const r = 120 + ring * 60;
        const segments = 6;
        ctx.beginPath();
        for (let s = 0; s <= segments; s++) {
          const angle = (s / segments) * Math.PI * 2 + time * (0.2 - ring * 0.05);
          const px = cx + Math.cos(angle) * r;
          const py = cy + Math.sin(angle) * r;
          s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(59, 130, 246, ${0.05 - ring * 0.015})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Scan line pulse
      const scanY = (time * 80) % canvas.height;
      const gradient = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
      gradient.addColorStop(0, 'rgba(59, 130, 246, 0)');
      gradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.03)');
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, scanY - 30, canvas.width, 60);

      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, []);

  const px = (mousePos.x - 0.5) * 20;
  const py = (mousePos.y - 0.5) * 20;

  return (
    <div className="fixed inset-0 bg-[#020617] flex items-center justify-center overflow-hidden z-50">
      {/* Canvas background */}
      <canvas ref={canvasRef} className="absolute inset-0 z-0" />

      {/* Radial glow behind center */}
      <div className="absolute inset-0 z-1" style={{
        background: 'radial-gradient(ellipse at 50% 50%, rgba(59,130,246,0.06) 0%, rgba(99,102,241,0.03) 30%, transparent 60%)'
      }} />

      {/* Main Content with parallax */}
      <div className="relative z-10 text-center max-w-2xl px-8" style={{ transform: `translate(${px * 0.3}px, ${py * 0.3}px)` }}>
        {/* Logo */}
        <div className="mb-10 flex justify-center" style={{ transform: `translate(${px * 0.5}px, ${py * 0.5}px)` }}>
          <div className="relative group">
            {/* Outer rings */}
            <div className="absolute -inset-8 rounded-full border border-blue-500/5 animate-[spin_20s_linear_infinite]" />
            <div className="absolute -inset-12 rounded-full border border-indigo-500/5 animate-[spin_30s_linear_infinite_reverse]" />
            <div className="absolute -inset-6 rounded-full border border-blue-500/10 animate-[spin_15s_linear_infinite_reverse]">
              <div className="absolute top-0 left-1/2 w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6]" />
            </div>

            {/* Core */}
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-600/20 to-indigo-600/20 border border-blue-500/20 flex items-center justify-center backdrop-blur-xl shadow-[0_0_60px_rgba(59,130,246,0.15)]">
              <Shield size={44} className="text-blue-400 drop-shadow-[0_0_20px_rgba(59,130,246,0.5)]" />
            </div>
            <div className="absolute inset-0 rounded-2xl bg-blue-500/5 animate-ping" style={{ animationDuration: '3s' }} />
          </div>
        </div>

        {/* Title */}
        <h1 className="text-5xl md:text-6xl font-black tracking-[0.25em] text-white mb-3 font-mono relative">
          <span className="relative">
            {typedText}
            <span className="text-blue-500 animate-pulse">_</span>
          </span>
          <div className="absolute -inset-x-4 bottom-0 h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
        </h1>

        <p className="text-slate-500 text-sm tracking-[0.5em] uppercase mb-4">
          Network Intelligence & Threat Detection
        </p>

        {/* Tagline */}
        <p className="text-slate-600 text-xs tracking-widest mb-12" style={{
          opacity: phase >= 1 ? 1 : 0, transition: 'opacity 0.8s ease 0.2s'
        }}>
          「 Intercept • Analyze • Protect 」
        </p>

        {/* Feature chips */}
        <div className="flex justify-center gap-3 mb-12 flex-wrap">
          {[
            { icon: Wifi, label: 'Live Capture', color: 'blue' },
            { icon: Eye, label: 'Threat Intel', color: 'purple' },
            { icon: Lock, label: 'ARP Guard', color: 'emerald' },
            { icon: Zap, label: '3D Viz', color: 'amber' },
            { icon: Hexagon, label: 'Deep Scan', color: 'red' },
          ].map(({ icon: Icon, label, color }, i) => (
            <div
              key={i}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl bg-${color}-500/5 border border-${color}-500/10 text-[10px] text-${color}-400/80 tracking-wider uppercase transition-all duration-500`}
              style={{
                opacity: phase >= 1 ? 1 : 0,
                transform: phase >= 1 ? 'translateY(0) scale(1)' : 'translateY(15px) scale(0.95)',
                transitionDelay: `${0.1 * i + 0.3}s`
              }}
            >
              <Icon size={13} />
              {label}
            </div>
          ))}
        </div>

        {/* Start Button */}
        <div style={{
          opacity: phase >= 1 ? 1 : 0,
          transform: phase >= 1 ? 'translateY(0)' : 'translateY(20px)',
          transition: 'all 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.8s'
        }}>
          <button
            onClick={onStart}
            className="group relative px-14 py-5 rounded-2xl text-white font-bold text-sm tracking-[0.25em] uppercase overflow-hidden transition-all duration-500 hover:scale-105 active:scale-95 hover:shadow-[0_0_60px_rgba(59,130,246,0.25)]"
            style={{
              background: 'linear-gradient(135deg, #2563eb 0%, #4f46e5 50%, #7c3aed 100%)',
            }}
          >
            {/* Shimmer */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700"
              style={{
                background: 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.1) 40%, rgba(255,255,255,0.15) 50%, rgba(255,255,255,0.1) 60%, transparent 80%)',
                animation: 'shimmer 2s infinite',
              }}
            />
            <span className="relative flex items-center gap-3 justify-center">
              <Shield size={18} />
              Initialize System
              <ChevronRight size={18} className="group-hover:translate-x-1.5 transition-transform duration-300" />
            </span>
          </button>

          <div className="flex items-center justify-center gap-3 mt-5 text-[9px] text-slate-600 tracking-widest">
            <div className="w-1 h-1 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
            <span>ADMINISTRATOR PRIVILEGES REQUIRED</span>
          </div>
        </div>
      </div>

      {/* Corner decorations */}
      <div className="absolute top-6 left-6 text-[8px] text-slate-700 font-mono tracking-widest">
        <div>SYS.INIT</div>
        <div className="text-blue-500/30">v2.4.0</div>
      </div>
      <div className="absolute top-6 right-6 text-[8px] text-slate-700 font-mono tracking-widest text-right">
        <div>{new Date().toLocaleDateString()}</div>
        <div className="text-blue-500/30">BUILD_STABLE</div>
      </div>

      {/* Bottom bar */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-6 text-[8px] text-slate-700 tracking-[0.3em] font-mono">
        <span>AES-256-GCM</span>
        <div className="w-0.5 h-3 bg-slate-800" />
        <span>TLS 1.3</span>
        <div className="w-0.5 h-3 bg-slate-800" />
        <span>SSA HACKATHON 2026</span>
      </div>

      <style>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};

export default WelcomeScreen;
