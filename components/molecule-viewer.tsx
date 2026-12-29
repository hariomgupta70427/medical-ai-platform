"use client";

// Shell for the molecule viewer. Nothing in this file imports three, and the
// 3D chunk is only requested once the viewer is close to the viewport, so a
// first paint of the home page or a drug page carries no 3D cost at all.
//
// Everything below the WebGL line still works: the flat structure is drawn from
// the same real coordinates and is what a reader sees when 3D is unavailable,
// declined (too large), or taken away by the browser.

import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ErrorInfo, KeyboardEvent, ReactNode } from "react";
import { Pause, Play, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MoleculeAtom, MoleculeBond } from "@/lib/pubchem";
import { useI18n } from "@/components/locale-provider";
import { atomColor, atomRadius } from "@/components/molecule-viewer/palette";
import { prepareMolecule } from "@/components/molecule-viewer/prepare-molecule";
import type { PreparedMolecule } from "@/components/molecule-viewer/prepare-molecule";
import {
  TIERS,
  baselineTier,
  readDeviceSignals,
  type DeviceSignals,
  type QualityTier,
} from "@/components/molecule-viewer/quality";
import { useMoleculeText } from "@/components/molecule-viewer/strings";
import type {
  MoleculeApi,
  MoleculeSceneProps,
  SceneFailure,
} from "@/components/molecule-viewer/types";

const MoleculeScene = dynamic<MoleculeSceneProps>(
  () =>
    import("@/components/molecule-viewer/molecule-scene").then((m) => m.MoleculeScene),
  { ssr: false }
);

/** An SVG with thousands of nodes is its own jank source; past this many atoms
 *  the flat view uses PubChem's own depiction instead. */
const MAX_SVG_ATOMS = 400;

/* ------------------------------------------------------------------ *
 * Capability probe. Cached for the page's lifetime and — importantly —
 * the probe context is handed straight back: browsers cap live WebGL
 * contexts and the previous version leaked one per mount.
 * ------------------------------------------------------------------ */

let webglSupport: boolean | null = null;

function supportsWebgl(): boolean {
  if (webglSupport !== null) return webglSupport;
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const context = (canvas.getContext("webgl2") ??
      canvas.getContext("webgl")) as WebGLRenderingContext | WebGL2RenderingContext | null;
    if (!context) {
      webglSupport = false;
      return false;
    }
    context.getExtension("WEBGL_lose_context")?.loseContext();
    webglSupport = true;
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

/** The colour the far side of the model fades into, read from the theme. */
function cardColor(dark: boolean): string {
  if (typeof window === "undefined") return dark ? "#0f1a18" : "#fdfcf9";
  try {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue("--card")
      .trim();
    const parts = raw.split(/\s+/);
    if (parts.length >= 3) return `hsl(${parts[0]}, ${parts[1]}, ${parts[2]})`;
  } catch {
    /* fall through */
  }
  return dark ? "#0f1a18" : "#fdfcf9";
}

/* ------------------------------------------------------------------ *
 * Flat fallback: projected from the same real coordinates.
 * ------------------------------------------------------------------ */

export function MoleculeFallback({
  atoms,
  bonds,
  image2d,
  label,
  className,
  dark = false,
  decorative = false,
}: {
  atoms?: MoleculeAtom[] | null;
  bonds?: MoleculeBond[] | null;
  image2d?: string | null;
  label?: string;
  className?: string;
  dark?: boolean;
  decorative?: boolean;
}) {
  const { t } = useI18n();
  const geometry = useMemo(() => {
    if (!atoms?.length || atoms.length > MAX_SVG_ATOMS) return null;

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

  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({
        role: "img",
        "aria-label": label ? t("molecule.label2d", { label }) : t("molecule.generic"),
      } as const);

  if (atoms?.length && geometry) {
    return (
      <svg
        viewBox={`${geometry.x} ${geometry.y} ${geometry.width} ${geometry.height}`}
        className={cn("h-full w-full", className)}
        {...a11y}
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
        {atoms.map(([x, y, , element], i) => (
          <circle
            key={i}
            cx={x}
            cy={-y}
            r={atomRadius(element) * 0.78}
            fill={atomColor(element, dark)}
            stroke="rgba(0,0,0,0.12)"
            strokeWidth={0.03}
          />
        ))}
      </svg>
    );
  }

  if (image2d) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image2d}
        alt={
          decorative ? "" : label ? t("molecule.alt2dLabel", { label }) : t("molecule.alt2d")
        }
        aria-hidden={decorative || undefined}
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
      aria-hidden={decorative || undefined}
    >
      {t("molecule.none")}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * If the 3D chunk fails to load or the scene throws on first render we
 * fall back rather than blanking the card.
 * ------------------------------------------------------------------ */

class SceneBoundary extends Component<
  { onFailure: (failure: SceneFailure) => void; children: ReactNode },
  { crashed: boolean }
> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onFailure("init-failed");
  }

  render() {
    if (this.state.crashed) return null;
    return this.props.children;
  }
}

/* ------------------------------------------------------------------ *
 * Viewer
 * ------------------------------------------------------------------ */

type Environment = {
  signals: DeviceSignals;
  webgl: boolean;
};

export function MoleculeViewer({
  atoms,
  bonds,
  image2d,
  label,
  className,
  interactive = true,
  autoRotate = true,
  zoom = true,
}: {
  atoms?: MoleculeAtom[] | null;
  bonds?: MoleculeBond[] | null;
  image2d?: string | null;
  label?: string;
  className?: string;
  interactive?: boolean;
  autoRotate?: boolean;
  zoom?: boolean;
}) {
  const { t } = useI18n();
  const text = useMoleculeText();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<MoleculeApi | null>(null);

  const [environment, setEnvironment] = useState<Environment | null>(null);
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [dark, setDark] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failure, setFailure] = useState<SceneFailure | null>(null);
  const [ready, setReady] = useState(false);
  const [spin, setSpin] = useState(autoRotate);
  const [engaged, setEngaged] = useState(false);

  const descriptionId = `${useId()}-molecule`;

  /* Capability + preference probes, all client-only. */
  useEffect(() => {
    setEnvironment({ signals: readDeviceSignals(), webgl: supportsWebgl() });
  }, []);

  /* Load the 3D chunk a little before the viewer arrives; render frames only
     while it is genuinely on screen. */
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      setNear(true);
      setOnScreen(true);
      return;
    }

    const preload = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          preload.disconnect();
        }
      },
      { rootMargin: "300px 0px" }
    );
    const visibility = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) setOnScreen(entry.isIntersecting);
      },
      { threshold: 0 }
    );

    preload.observe(node);
    visibility.observe(node);
    return () => {
      preload.disconnect();
      visibility.disconnect();
    };
  }, []);

  useEffect(() => {
    const read = () => setTabVisible(document.visibilityState === "visible");
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const read = () => setDark(root.classList.contains("dark"));
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReducedMotion(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  const baseline: QualityTier = useMemo(
    () => (environment ? baselineTier(environment.signals) : "low"),
    [environment]
  );

  /* Prepared once, on the main thread, only when the viewer is near. Big
     records are rejected here — before three is ever requested. */
  const prepared: PreparedMolecule | null = useMemo(() => {
    if (!near || !environment || !atoms?.length) return null;
    return prepareMolecule(atoms, bonds, TIERS[baseline]);
  }, [near, environment, atoms, bonds, baseline]);

  const show3D = Boolean(
    environment?.webgl && prepared?.status === "ok" && !failure
  );

  const fogColor = useMemo(() => cardColor(dark), [dark]);

  const handleApi = useCallback((api: MoleculeApi | null) => {
    apiRef.current = api;
  }, []);

  const handleFailure = useCallback((next: SceneFailure) => {
    setFailure(next);
    setReady(false);
  }, []);

  const handleFirstFrame = useCallback(() => setReady(true), []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const api = apiRef.current;
      if (!api) return;
      const step = event.shiftKey ? 0.28 : 0.12;
      switch (event.key) {
        case "ArrowLeft":
          api.rotate(-step, 0);
          break;
        case "ArrowRight":
          api.rotate(step, 0);
          break;
        case "ArrowUp":
          api.rotate(0, step);
          break;
        case "ArrowDown":
          api.rotate(0, -step);
          break;
        case "+":
        case "=":
          if (zoom) api.zoom(0.86);
          break;
        case "-":
        case "_":
          if (zoom) api.zoom(1.16);
          break;
        case "0":
          api.reset();
          break;
        case "p":
        case "P":
          setSpin((value) => !value);
          break;
        default:
          return;
      }
      event.preventDefault();
    },
    [zoom]
  );

  const altText = text("molecule.alt3d", {
    label: label ?? t("molecule.generic"),
    atoms: prepared?.atomCount ?? 0,
    bonds: prepared?.bondCount ?? 0,
    formula: prepared?.formula ?? "",
  });

  const notice = failure
    ? text(failure === "context-lost" ? "molecule.contextLost" : "molecule.noWebgl")
    : environment && !environment.webgl
      ? text("molecule.noWebgl")
      : prepared?.status === "too-large"
        ? text("molecule.tooLarge")
        : null;

  const caption = label
    ? environment?.signals.coarsePointer
      ? text("molecule.gestureHint")
      : t("molecule.drag", { label })
    : null;

  return (
    <div ref={containerRef} className={cn("relative overflow-hidden", className)}>
      {/* The flat structure is the first paint and the floor everything falls
          back to. It cross-fades out once the model's first frame is on screen. */}
      <div
        className={cn(
          "absolute inset-0",
          !reducedMotion && "transition-opacity duration-500 ease-out"
        )}
        style={{ opacity: show3D && ready ? 0 : 1 }}
      >
        <MoleculeFallback
          atoms={atoms}
          bonds={bonds}
          image2d={image2d}
          label={label}
          dark={dark}
          decorative={show3D}
        />
      </div>

      {show3D && prepared && environment ? (
        <>
          <div
            tabIndex={0}
            role="img"
            aria-label={altText}
            aria-describedby={descriptionId}
            onKeyDown={handleKeyDown}
            onPointerDown={() => setEngaged(true)}
            onFocus={() => setEngaged(true)}
            onBlur={() => setEngaged(false)}
            onPointerLeave={() => setEngaged(false)}
            className={cn(
              "absolute inset-0 rounded-[inherit] outline-none",
              "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card",
              !reducedMotion && "transition-opacity duration-700 ease-out"
            )}
            style={{ opacity: ready ? 1 : 0, pointerEvents: ready ? "auto" : "none" }}
          >
            <SceneBoundary onFailure={handleFailure}>
              <MoleculeScene
                prepared={prepared}
                signals={environment.signals}
                baseline={baseline}
                dark={dark}
                fogColor={fogColor}
                reducedMotion={reducedMotion}
                active={onScreen && tabVisible}
                spin={spin && !reducedMotion}
                interactive={interactive}
                zoom={zoom}
                engaged={engaged}
                onApi={handleApi}
                onFailure={handleFailure}
                onFirstFrame={handleFirstFrame}
              />
            </SceneBoundary>
          </div>

          <p id={descriptionId} className="sr-only">
            {text("molecule.keyboardHelp")}
            {prepared.hiddenHydrogens > 0 ? ` ${text("molecule.hiddenHydrogens")}` : ""}
          </p>

          {interactive && ready ? (
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
              {!reducedMotion ? (
                <ViewerButton
                  label={text(spin ? "molecule.spinPause" : "molecule.spinPlay")}
                  onClick={() => setSpin((value) => !value)}
                >
                  {spin ? (
                    <Pause className="h-3.5 w-3.5" strokeWidth={2} />
                  ) : (
                    <Play className="h-3.5 w-3.5" strokeWidth={2} />
                  )}
                </ViewerButton>
              ) : null}
              {zoom ? (
                <>
                  <ViewerButton
                    label={text("molecule.zoomIn")}
                    onClick={() => apiRef.current?.zoom(0.86)}
                  >
                    <ZoomIn className="h-3.5 w-3.5" strokeWidth={2} />
                  </ViewerButton>
                  <ViewerButton
                    label={text("molecule.zoomOut")}
                    onClick={() => apiRef.current?.zoom(1.16)}
                  >
                    <ZoomOut className="h-3.5 w-3.5" strokeWidth={2} />
                  </ViewerButton>
                </>
              ) : null}
              <ViewerButton
                label={text("molecule.resetView")}
                onClick={() => apiRef.current?.reset()}
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
              </ViewerButton>
            </div>
          ) : null}
        </>
      ) : null}

      {caption && show3D ? (
        <span className="pointer-events-none absolute inset-x-0 bottom-3 px-6 text-center text-[11px] tracking-wide text-muted-foreground/80">
          {caption}
        </span>
      ) : null}

      {notice ? (
        <span className="pointer-events-none absolute inset-x-0 bottom-2 px-5 text-center text-[11px] leading-4 text-muted-foreground/80">
          {notice}
        </span>
      ) : null}
    </div>
  );
}

function ViewerButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-card/80 text-muted-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card"
    >
      {children}
    </button>
  );
}
