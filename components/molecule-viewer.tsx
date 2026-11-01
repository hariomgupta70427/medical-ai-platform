"use client";

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { MoleculeAtom, MoleculeBond } from "@/lib/pubchem";
import { ATOM_META } from "@/lib/caffeine";

const MoleculeScene = lazy(() =>
  import("@/components/molecule-viewer/molecule-scene").then((m) => ({
    default: m.MoleculeScene,
  }))
);

function metaFor(element: string) {
  return (
    ATOM_META[element] ?? {
      color: "#8a8f98",
      radius: 0.34,
    }
  );
}

function webglAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

function reducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Honest 2D fallback: projected from the same real coordinates. */
export function MoleculeFallback({
  atoms,
  bonds,
  image2d,
  label,
  className,
}: {
  atoms?: MoleculeAtom[] | null;
  bonds?: MoleculeBond[] | null;
  image2d?: string | null;
  label?: string;
  className?: string;
}) {
  const geometry = useMemo(() => {
    if (!atoms?.length) return null;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of atoms) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    const pad = Math.max(1.4, Math.max(maxX - minX, maxY - minY) * 0.14);
    const x = minX - pad;
    const y = -(maxY + pad);
    const width = Math.max(1, maxX - minX) + pad * 2;
    const height = Math.max(1, maxY - minY) + pad * 2;

    return { x, y, width, height };
  }, [atoms]);

  if (atoms?.length && geometry) {
    return (
      <svg
        viewBox={`${geometry.x} ${geometry.y} ${geometry.width} ${geometry.height}`}
        className={cn("h-full w-full", className)}
        role="img"
        aria-label={label ? `${label} — 2D structure` : "Molecular structure"}
      >
        {(bonds ?? []).map(([a, b], i) => {
          const atomA = atoms[a];
          const atomB = atoms[b];
          if (!atomA || !atomB) return null;
          return (
            <line
              key={i}
              x1={atomA[0]}
              y1={-atomA[1]}
              x2={atomB[0]}
              y2={-atomB[1]}
              stroke="currentColor"
              strokeOpacity={0.45}
              strokeWidth={0.09}
              strokeLinecap="round"
            />
          );
        })}
        {atoms.map(([x, y, , element], i) => {
          const meta = metaFor(element);
          return (
            <circle
              key={i}
              cx={x}
              cy={-y}
              r={meta.radius * 0.78}
              fill={meta.color}
              stroke="rgba(0,0,0,0.12)"
              strokeWidth={0.03}
            />
          );
        })}
      </svg>
    );
  }

  if (image2d) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image2d}
        alt={label ? `${label} — 2D structure from PubChem` : "2D structure from PubChem"}
        className={cn("h-full w-full object-contain", className)}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center px-6 text-center text-sm text-muted-foreground",
        className
      )}
    >
      No structure record is available for this compound.
    </div>
  );
}

export function MoleculeViewer({
  atoms,
  bonds,
  image2d,
  label,
  className,
  interactive = true,
  autoRotate = true,
}: {
  atoms?: MoleculeAtom[] | null;
  bonds?: MoleculeBond[] | null;
  image2d?: string | null;
  label?: string;
  className?: string;
  interactive?: boolean;
  autoRotate?: boolean;
}) {
  const [can3D, setCan3D] = useState(false);

  useEffect(() => {
    setCan3D(Boolean(atoms?.length) && webglAvailable() && !reducedMotion());
  }, [atoms]);

  return (
    <div className={cn("relative overflow-hidden", className)}>
      {can3D && atoms?.length ? (
        <Suspense
          fallback={
            <MoleculeFallback atoms={atoms} bonds={bonds} image2d={image2d} label={label} />
          }
        >
          <MoleculeScene
            atoms={atoms}
            bonds={bonds ?? []}
            interactive={interactive}
            autoRotate={autoRotate}
          />
          {label ? (
            <span className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-[11px] tracking-wide text-muted-foreground/80">
              {label} · drag to rotate
            </span>
          ) : null}
        </Suspense>
      ) : (
        <MoleculeFallback atoms={atoms} bonds={bonds} image2d={image2d} label={label} />
      )}
    </div>
  );
}
