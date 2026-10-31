"use client";

// React Three Fiber v8 scene for the caffeine molecule. Imported lazily
// from the browser only (never SSR). Real 3D coordinates from PubChem.
import { Canvas } from "@react-three/fiber";
import { OrbitControls, AdaptiveDpr } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import { CAFFEINE_ATOMS, CAFFEINE_BONDS, ATOM_META, MOLECULE_LABEL } from "@/lib/caffeine";

const ELEMENT_NAME: Record<string, string> = {
  C: "Carbon",
  N: "Nitrogen",
  O: "Oxygen",
  H: "Hydrogen",
};

function Atom({ pos, element }: { pos: [number, number, number]; element: string }) {
  const meta = ATOM_META[element] ?? ATOM_META.C;
  return (
    <mesh position={pos}>
      <sphereGeometry args={[meta.radius, 24, 24]} />
      <meshStandardMaterial
        color={meta.color}
        roughness={0.35}
        metalness={0.05}
        emissive={meta.color}
        emissiveIntensity={0.12}
      />
    </mesh>
  );
}

function Bond({
  a,
  b,
  order,
}: {
  a: [number, number, number, string];
  b: [number, number, number, string];
  order: number;
}) {
  // Cylinder between two atom centres using a Three.js matrix to orient it.
  const { position, quaternion, length } = useMemo(() => {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length() || 1e-6;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
    return { position: mid.toArray() as [number, number, number], quaternion: quat.toArray() as [number, number, number, number], length: len };
  }, [a, b]);

  const count = order >= 3 ? 3 : order >= 2 ? 2 : 1;
  const radius = order >= 2 ? 0.11 : 0.085;
  const gap = order === 1 ? 0.15 : 0.22;

  return (
    <group position={position} quaternion={quaternion}>
      {Array.from({ length: count }).map((_, i) => {
        const offset = count === 1 ? 0 : (i - (count - 1) / 2) * gap;
        return (
          <mesh key={i} position={[0, 0, offset]}>
            <cylinderGeometry args={[radius, radius, length * 0.9, 12]} />
            <meshStandardMaterial color="#4a4d52" roughness={0.4} metalness={0.08} />
          </mesh>
        );
      })}
    </group>
  );
}

export function CaffeineScene() {
  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [7, 6, 10], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        style={{ background: "transparent" }}
      >
        <AdaptiveDpr pixelated />
        <ambientLight intensity={0.55} />
        <directionalLight position={[6, 8, 5]} intensity={1.1} />
        <directionalLight position={[-6, -3, -4]} intensity={0.4} color="#9adbd6" />
        <pointLight position={[0, 6, -6]} intensity={0.5} color="#7fd4cc" />

        {CAFFEINE_ATOMS.map(([x, y, z, el], i) => (
          <Atom key={i} pos={[x, y, z]} element={el} />
        ))}
        {CAFFEINE_BONDS.map(([a, b, order], i) => (
          <Bond key={i} a={CAFFEINE_ATOMS[a]} b={CAFFEINE_ATOMS[b]} order={order} />
        ))}

        <OrbitControls
          enablePan={false}
          autoRotate
          autoRotateSpeed={1.1}
          minDistance={5}
          maxDistance={16}
          enableDamping
          dampingFactor={0.08}
        />
      </Canvas>
      <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11px] tracking-wide text-muted-foreground/80">
        {MOLECULE_LABEL} · drag to rotate
      </span>
    </div>
  );
}