"use client";

// Generic React Three Fiber scene for any PubChem 3D record. Lazy-loaded from
// the browser only; no model weight and no canvas during SSR.
import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr, OrbitControls } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { MoleculeAtom, MoleculeBond } from "@/lib/pubchem";
import { ATOM_META } from "@/lib/caffeine";

type Vec3 = [number, number, number];

function metaFor(element: string) {
  return ATOM_META[element] ?? {
    color: "#8a8f98",
    radius: 0.34,
  };
}

function Atom({ pos, element }: { pos: Vec3; element: string }) {
  const meta = metaFor(element);
  return (
    <mesh position={pos}>
      <sphereGeometry args={[meta.radius, 24, 24]} />
      <meshStandardMaterial
        color={meta.color}
        roughness={0.34}
        metalness={0.06}
        emissive={meta.color}
        emissiveIntensity={0.12}
      />
    </mesh>
  );
}

function Bond({ a, b, order }: { a: Vec3; b: Vec3; order: number }) {
  const { position, quaternion, length } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length() || 1e-6;
    const mid = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const up = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
    return {
      position: mid.toArray() as Vec3,
      quaternion: quat.toArray() as [number, number, number, number],
      length: len,
    };
  }, [a, b]);

  const count = order >= 3 ? 3 : order >= 2 ? 2 : 1;
  const radius = order >= 2 ? 0.105 : 0.08;
  const gap = order === 1 ? 0.14 : 0.2;

  return (
    <group position={position} quaternion={quaternion}>
      {Array.from({ length: count }).map((_, i) => {
        const offset = count === 1 ? 0 : (i - (count - 1) / 2) * gap;
        return (
          <mesh key={i} position={[0, 0, offset]}>
            <cylinderGeometry args={[radius, radius, length * 0.92, 12]} />
            <meshStandardMaterial color="#4a4d52" roughness={0.42} metalness={0.08} />
          </mesh>
        );
      })}
    </group>
  );
}

export function MoleculeScene({
  atoms,
  bonds,
  autoRotate = true,
  interactive = true,
}: {
  atoms: MoleculeAtom[];
  bonds: MoleculeBond[];
  autoRotate?: boolean;
  interactive?: boolean;
}) {
  const { centered, radius } = useMemo(() => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const [x, y, z] of atoms) {
      cx += x;
      cy += y;
      cz += z;
    }
    const n = Math.max(1, atoms.length);
    cx /= n;
    cy /= n;
    cz /= n;

    let max = 0;
    const shifted: MoleculeAtom[] = atoms.map(([x, y, z, el]) => {
      const p: MoleculeAtom = [x - cx, y - cy, z - cz, el];
      max = Math.max(max, Math.hypot(p[0], p[1], p[2]));
      return p;
    });

    return { centered: shifted, radius: Math.max(3, max) };
  }, [atoms]);

  const camera = useMemo<Vec3>(() => [radius * 2.1, radius * 1.55, radius * 2.5], [radius]);

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: camera, fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        style={{ background: "transparent" }}
      >
        <AdaptiveDpr pixelated />
        <ambientLight intensity={0.6} />
        <directionalLight position={[radius * 2, radius * 3, radius * 2]} intensity={1.05} />
        <directionalLight position={[-radius * 2, -radius, -radius * 2]} intensity={0.4} color="#9adbd6" />
        <pointLight position={[0, radius * 2, -radius * 2]} intensity={0.5} color="#7fd4cc" />

        {centered.map(([x, y, z, el], i) => (
          <Atom key={i} pos={[x, y, z]} element={el} />
        ))}
        {bonds.map(([a, b, order], i) => {
          const atomA = centered[a];
          const atomB = centered[b];
          if (!atomA || !atomB) return null;
          return (
            <Bond
              key={i}
              a={[atomA[0], atomA[1], atomA[2]]}
              b={[atomB[0], atomB[1], atomB[2]]}
              order={order}
            />
          );
        })}

        <OrbitControls
          enablePan={false}
          autoRotate={autoRotate && interactive}
          autoRotateSpeed={1.05}
          minDistance={radius * 1.4}
          maxDistance={radius * 5}
          enableDamping
          dampingFactor={0.08}
          enabled={interactive}
        />
      </Canvas>
    </div>
  );
}
