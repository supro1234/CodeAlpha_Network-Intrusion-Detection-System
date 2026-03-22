import React, { useMemo, useState, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stars, Sphere, Text, Html } from '@react-three/drei';

/* Clickable glowing node */
const Node = ({ position, label, color = "#6366f1", onClick, isSelected, packetCount = 0 }) => {
  const [hovered, setHovered] = useState(false);
  const scale = isSelected ? 1.4 : hovered ? 1.2 : 1;
  const glowColor = isSelected ? "#00ffaa" : hovered ? "#60a5fa" : color;

  return (
    <group position={position} scale={scale}>
      <Sphere 
        args={[0.3, 32, 32]}
        onClick={(e) => { e.stopPropagation(); onClick && onClick(label); }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = 'default'; }}
      >
        <meshStandardMaterial 
          color={glowColor} 
          emissive={glowColor} 
          emissiveIntensity={isSelected ? 5 : hovered ? 4 : 3} 
        />
      </Sphere>
      <Sphere args={[0.5, 16, 16]}>
        <meshBasicMaterial 
          color={glowColor} 
          transparent 
          opacity={isSelected ? 0.15 : hovered ? 0.12 : 0.08} 
          wireframe 
        />
      </Sphere>
      {/* Outer ring pulse for selected */}
      {isSelected && (
        <Sphere args={[0.7, 16, 16]}>
          <meshBasicMaterial color="#00ffaa" transparent opacity={0.05} wireframe />
        </Sphere>
      )}
      <Text position={[0, 0.7, 0]} fontSize={0.15} color={isSelected ? "#00ffaa" : "white"} anchorX="center" anchorY="middle" fontWeight="bold">
        {label}
      </Text>
      {/* Packet count badge */}
      {packetCount > 0 && (
        <Text position={[0, -0.5, 0]} fontSize={0.1} color="#94a3b8" anchorX="center" anchorY="middle">
          {packetCount} pkts
        </Text>
      )}
    </group>
  );
};

/* Simple connection line */
const Laser = ({ start, end, color = "#60a5fa" }) => {
  const positions = useMemo(() => {
    return new Float32Array([...start, ...end]);
  }, [start, end]);

  return (
    <line>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={2}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.4} />
    </line>
  );
};

const NetworkScene = ({ packets = [], onNodeClick, selectedIp }) => {
  const nodes = useMemo(() => {
    const map = new Map();
    map.set('local', [0, 0, 0]);

    let angle = 0;
    const seen = new Set();
    packets.forEach(p => {
      [p.src, p.dst].forEach(ip => {
        if (ip && !seen.has(ip) && !['127.0.0.1', 'localhost', '::1', '0.0.0.0'].includes(ip)) {
          seen.add(ip);
          const r = 5 + (seen.size % 5);
          map.set(ip, [
            Math.cos(angle) * r,
            (Math.sin(angle * 2)) * 2,
            Math.sin(angle) * r
          ]);
          angle += 0.8;
        }
      });
    });
    return map;
  }, [packets]);

  // Count packets per IP
  const packetCounts = useMemo(() => {
    const counts = {};
    packets.forEach(p => {
      if (p.src) counts[p.src] = (counts[p.src] || 0) + 1;
      if (p.dst) counts[p.dst] = (counts[p.dst] || 0) + 1;
    });
    return counts;
  }, [packets]);

  const getPos = (ip) => {
    if (['127.0.0.1', 'localhost', '::1', '0.0.0.0'].includes(ip)) return [0, 0, 0];
    return nodes.get(ip) || [0, 0, 0];
  };

  const hasThreat = (p) => p.threats && p.threats.length > 0;

  const handleClick = useCallback((ip) => {
    if (onNodeClick) {
      // Find the most recent packet for this IP
      const matchingPackets = packets.filter(p => p.src === ip || p.dst === ip);
      if (matchingPackets.length > 0) {
        onNodeClick(ip, matchingPackets);
      }
    }
  }, [packets, onNodeClick]);

  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Canvas camera={{ position: [0, 8, 14], fov: 45 }}>
        <color attach="background" args={['#020617']} />
        <ambientLight intensity={0.15} />
        <pointLight position={[10, 10, 10]} intensity={1} color="#3b82f6" />
        <pointLight position={[-10, -5, -10]} intensity={0.8} color="#8b5cf6" />

        <Stars radius={80} depth={50} count={1500} factor={3} saturation={0} fade speed={0.5} />
        <gridHelper args={[30, 30, '#0f172a', '#0f172a']} />
        <fog attach="fog" args={['#020617', 15, 35]} />

        {/* Local host center node */}
        <Node 
          position={[0, 0, 0]} 
          label="LOCAL_HOST" 
          color="#3b82f6" 
          isSelected={selectedIp === 'LOCAL_HOST'}
          onClick={handleClick}
        />

        {/* External nodes */}
        {Array.from(nodes.entries()).filter(([k]) => k !== 'local').map(([ip, pos]) => (
          <Node 
            key={ip} 
            position={pos} 
            label={ip} 
            color={packets.some(p => (p.src === ip || p.dst === ip) && hasThreat(p)) ? "#ef4444" : "#6366f1"}
            onClick={handleClick}
            isSelected={selectedIp === ip}
            packetCount={packetCounts[ip] || 0}
          />
        ))}

        {/* Connection lasers */}
        {packets.slice(-20).map((p, i) => {
          const s = getPos(p.src);
          const d = getPos(p.dst);
          if (JSON.stringify(s) === JSON.stringify(d)) return null;
          const isSelectedLine = selectedIp && (p.src === selectedIp || p.dst === selectedIp);
          return <Laser 
            key={`l-${i}`} 
            start={s} 
            end={d} 
            color={hasThreat(p) ? "#ef4444" : isSelectedLine ? "#00ffaa" : "#60a5fa"} 
          />;
        })}

        <OrbitControls enablePan={false} autoRotate autoRotateSpeed={0.4} maxDistance={25} minDistance={6} />
      </Canvas>
    </div>
  );
};

export default NetworkScene;
