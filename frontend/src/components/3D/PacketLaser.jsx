import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PacketLaser = ({ start, end, color = "#60a5fa" }) => {
  const ref = useRef();
  const trailRef = useRef();
  const startTime = useMemo(() => Date.now(), []);
  const duration = 0.8; // Faster flight

  useFrame(() => {
    if (!ref.current) return;
    const elapsed = (Date.now() - startTime) / 1000;
    const progress = (elapsed / duration);

    if (progress > 1.0) {
      ref.current.visible = false;
      if (trailRef.current) trailRef.current.visible = false;
      return;
    }

    const startVec = new THREE.Vector3(...start);
    const endVec = new THREE.Vector3(...end);
    
    const currentPos = new THREE.Vector3().lerpVectors(startVec, endVec, progress);
    ref.current.position.copy(currentPos);

    // Orient trail towards start
    if (trailRef.current) {
        trailRef.current.position.copy(currentPos.clone().lerp(startVec, 0.1));
        trailRef.current.lookAt(currentPos);
        trailRef.current.scale.set(1, 1, progress * 5); // Grow trail
    }
  });

  return (
    <group>
      {/* Lead Particle */}
      <mesh ref={ref}>
        <sphereGeometry args={[0.08, 16, 16]} />
        <meshStandardMaterial 
          color={color} 
          emissive={color} 
          emissiveIntensity={10} 
        />
        <pointLight distance={2} intensity={5} color={color} />
      </mesh>

      {/* Trail / Tail */}
      <mesh ref={trailRef} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.02, 0.001, 1, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.6} />
      </mesh>
    </group>
  );
};

export default PacketLaser;
