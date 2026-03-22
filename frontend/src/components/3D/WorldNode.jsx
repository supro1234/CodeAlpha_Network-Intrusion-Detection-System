import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sphere, Text, Float, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

const WorldNode = ({ position, label, isLocal = false }) => {
  const meshRef = useRef();
  const ringRef = useRef();

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.5;
    }
    if (ringRef.current) {
        ringRef.current.rotation.x = t * 0.8;
        ringRef.current.rotation.z = t * 0.3;
    }
  });

  const coreColor = isLocal ? "#3b82f6" : "#6366f1";
  const glowColor = isLocal ? "#1d4ed8" : "#4338ca";

  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
      <group position={position}>
        {/* Core Node */}
        <Sphere ref={meshRef} args={[0.4, 32, 32]}>
          <MeshDistortMaterial 
            color={coreColor} 
            speed={2}
            distort={0.3}
            radius={0.4}
            emissive={glowColor} 
            emissiveIntensity={2}
          />
        </Sphere>

        {/* Outer Ring */}
        <mesh ref={ringRef}>
            <torusGeometry args={[0.7, 0.02, 16, 100]} />
            <meshBasicMaterial color={coreColor} transparent opacity={0.3} />
        </mesh>

        {/* Pulsing Aura */}
        <Sphere args={[0.45, 16, 16]}>
            <meshBasicMaterial color={coreColor} transparent opacity={0.1} wireframe />
        </Sphere>

        {/* Label HUD */}
        <group position={[0, 0.9, 0]}>
            <Text
                fontSize={0.18}
                color="white"
                anchorX="center"
                anchorY="middle"
            >
                {label}
            </Text>
            {/* Small underline under label */}
            <mesh position={[0, -0.15, 0]}>
                <planeGeometry args={[0.8, 0.01]} />
                <meshBasicMaterial color={coreColor} transparent opacity={0.5} />
            </mesh>
        </group>
      </group>
    </Float>
  );
};

export default WorldNode;
