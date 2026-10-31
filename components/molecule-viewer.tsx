"use client";

import { useRef, useEffect, useState, Suspense, lazy } from "react";
import { cn } from "@/lib/utils";
import { CAFFEINE_ATOMS, CAFFEINE_BONDS, ATOM_META } from "@/lib/caffeine";

// Lazy-load the heavy 3D canvas only in the browser, never during SSR.
// 0 MB of model weight on initial load; the canvas mounts on client only.
const CaffeineScene = lazy(() =>
  import("@/components/molecule-viewer/caffeine-scene").then((m) => ({
    default: m.CaffeineScene,
  }))
);

function isWebGLAvailable() {
  if (typeof window === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
  } catch {
    return false;
  }
}

function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Static 2D SVG fallback — the molecule rendered from the same real data,
// used when WebGL is unavailable or the user prefers reduced motion.
export function MoleculeFallback({ className }: { className?: string }) {
  const bonds: string[] = [];
  for (const [a, b] of CAFFEINE_BONDS) {
    const [x1, y1] = [CAFFEINE_ATOMS[a][0] * 22, -CAFFEINE_ATOMS[a][1] * 22];
    const [x2, y2] = [CAFFEINE_ATOMS[b][0] * 22, -CAFFEINE_ATOMS[b][1] * 22];
    bonds.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-width="1.5"/>`);
  }
  const atoms = CAFFEINE_ATOMS.map(([x, y, , el], i) => {
    const meta = ATOM_META[el];
    const cx = (x * 22).toFixed(1);
    const cy = (-y * 22).toFixed(1);
    return `<circle cx="${cx}" cy="${cy}" r="${(meta.radius * 42).toFixed(1)}" fill="${meta.color}"/>`;
  }).join("");
  return (
    <svg
      viewBox="-70 -70 140 140"
      className={cn("h-full w-full", className)}
      role="img"
      aria-label="Caffeine molecule, C8H10N4O2 — ball-and-stick model"
    >
      <g dangerouslySetInnerHTML={{ __html: bonds + atoms }} />
    </svg>
  );
}

export function MoleculeViewer({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [can3D, setCan3D] = useState(false);

  useEffect(() => {
    setCan3D(isWebGLAvailable() && !prefersReducedMotion());
  }, []);

  return (
    <div ref={ref} className={cn("relative overflow-hidden", className)}>
      {can3D ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              Building molecule…
            </div>
          }
        >
          <CaffeineScene />
        </Suspense>
      ) : (
        <MoleculeFallback className="opacity-90" />
      )}
    </div>
  );
}