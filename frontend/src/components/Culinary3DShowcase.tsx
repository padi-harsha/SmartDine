import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { usePrefersReducedMotion, useWebGLSupport } from '@/hooks/useCapabilities';

class ThreeErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function BrassHandiSculpture({
  pointer,
  reducedMotion,
}: {
  pointer: { x: number; y: number };
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const handiGeometry = useMemo(() => {
    const points = [
      new THREE.Vector2(0.01, -0.85),
      new THREE.Vector2(0.62, -0.85),
      new THREE.Vector2(0.95, -0.58),
      new THREE.Vector2(1.18, -0.15),
      new THREE.Vector2(1.12, 0.28),
      new THREE.Vector2(0.92, 0.56),
      new THREE.Vector2(1.04, 0.66),
      new THREE.Vector2(0.98, 0.72),
      new THREE.Vector2(0.84, 0.54),
      new THREE.Vector2(0.88, 0.15),
      new THREE.Vector2(0.55, -0.62),
      new THREE.Vector2(0.01, -0.65),
    ];
    return new THREE.LatheGeometry(points, 40);
  }, []);

  const spiceParticles = useMemo(() => {
    const count = 64;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 1.32 + (i % 7) * 0.16;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = ((i % 9) - 4) * 0.22;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const targetRotY = pointer.x * 0.45 + (reducedMotion ? 0 : state.clock.elapsedTime * 0.2);
    const targetRotX = pointer.y * 0.2 + 0.18;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      targetRotY,
      Math.min(1, delta * 3.5)
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotX,
      Math.min(1, delta * 3.5)
    );
    if (!reducedMotion && particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group ref={groupRef}>
      <mesh geometry={handiGeometry} castShadow receiveShadow>
        <meshStandardMaterial color="#C77A2B" metalness={0.78} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.88, 36]} />
        <meshStandardMaterial color="#D5851F" roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.395, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.32, 0.42, 32]} />
        <meshStandardMaterial color="#F8F5ED" roughness={0.6} />
      </mesh>
      <points ref={particlesRef} geometry={spiceParticles}>
        <pointsMaterial color="#D5851F" size={0.055} transparent opacity={0.75} />
      </points>
      <mesh position={[0, -0.92, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[2.1, 40]} />
        <meshStandardMaterial color="#EFE8D8" roughness={0.95} />
      </mesh>
    </group>
  );
}

export function Culinary3DShowcase() {
  const webglSupported = useWebGLSupport();
  const reducedMotion = usePrefersReducedMotion();
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [inView, setInView] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fallbackView = (
    <div className="relative flex h-full w-full flex-col items-center justify-center rounded-xl border border-earth/15 bg-ivory-200/70 p-6 text-center">
      <img
        src="/images/dishes/butter-chicken.webp"
        alt="Signature copper handi Butter Chicken served at SmartDine"
        className="h-60 w-60 rounded-full object-cover shadow-editorial"
      />
      <p className="mt-4 font-serif text-lg text-earth-dark">Hand-Hammered Copper Service</p>
      <p className="mt-1 text-xs text-ink-muted">
        High-resolution photographic culinary showcase.
      </p>
    </div>
  );

  if (!webglSupported) {
    return fallbackView;
  }

  return (
    <ThreeErrorBoundary fallback={fallbackView}>
      <div
        ref={containerRef}
        className="relative h-[360px] w-full cursor-grab overflow-hidden rounded-xl border border-earth/15 bg-gradient-to-b from-ivory-50 to-ivory-200 active:cursor-grabbing sm:h-[420px]"
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
          setPointer({ x, y });
        }}
        onPointerLeave={() => setPointer({ x: 0, y: 0 })}
        role="img"
        aria-label="Interactive 3D copper handi vessel with ambient spice particles"
      >
        <Canvas
          shadows
          frameloop={inView && !reducedMotion ? 'always' : 'demand'}
          camera={{ position: [0, 1.35, 3.6], fov: 38 }}
          dpr={[1, 1.5]}
        >
          <ambientLight intensity={0.65} color="#FFF8EC" />
          <directionalLight
            position={[3.5, 5, 3.5]}
            intensity={1.7}
            color="#FFE2B8"
            castShadow
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
          />
          <pointLight position={[-3, 2, -2]} intensity={0.85} color="#87A96B" />
          <BrassHandiSculpture pointer={pointer} reducedMotion={reducedMotion} />
        </Canvas>
        <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-earth/80">
          <span>3D Brass Handi &amp; Spice Atmosphere</span>
          <span>Move pointer to inspect</span>
        </div>
      </div>
    </ThreeErrorBoundary>
  );
}

export default Culinary3DShowcase;
