// Device tiering for the 3D viewer. Pure functions, no three, no React — it is
// imported by the shell (main bundle) to decide whether 3D is worth attempting
// at all, and by the scene chunk to pick geometry detail.
//
// Policy: start from the *pessimistic* reading of the static signals and only
// move up after measured frames are comfortably inside budget. A device is
// never assumed fast because it did not answer a question.

export type QualityTier = "low" | "medium" | "high";

export type DeviceSignals = {
  /** window.devicePixelRatio, clamped to something sane. */
  dpr: number;
  /** navigator.hardwareConcurrency, or 0 when the browser withholds it. */
  cores: number;
  /** navigator.deviceMemory in GB, or 0 when withheld (Safari, Firefox). */
  memoryGb: number;
  /** Touch-first pointer — treated as "probably a phone". */
  coarsePointer: boolean;
  /** Narrow viewport, another phone signal. */
  smallViewport: boolean;
  /** Data Saver on: the user has asked every site to be cheap. */
  saveData: boolean;
  reducedMotion: boolean;
};

export type TierSettings = {
  sphereWidthSegments: number;
  sphereHeightSegments: number;
  cylinderRadialSegments: number;
  /** Upper bound on the renderer pixel ratio. */
  maxDpr: number;
  /** Frame cap applied once the tier has settled. 30 halves the cost of the
   *  idle spin on weak hardware and is invisible at these rotation speeds. */
  maxFps: number;
  /** MSAA. Fixed at context creation — cannot change later. */
  antialias: boolean;
  /** Generate the baked PMREM environment (one-time cost, big visual win). */
  environment: boolean;
  /** Run the entrance animation. */
  intro: boolean;
  /** Above this many atoms, hydrogens are dropped (heavy-atom view). */
  hydrogenLimit: number;
  /** Above this many rendered atoms the viewer declines and shows 2D. */
  hardAtomCap: number;
};

export const TIERS: Record<QualityTier, TierSettings> = {
  low: {
    sphereWidthSegments: 12,
    sphereHeightSegments: 8,
    cylinderRadialSegments: 6,
    maxDpr: 1,
    maxFps: 30,
    antialias: false,
    environment: false,
    intro: false,
    hydrogenLimit: 45,
    hardAtomCap: 900,
  },
  medium: {
    sphereWidthSegments: 20,
    sphereHeightSegments: 14,
    cylinderRadialSegments: 10,
    maxDpr: 1.5,
    maxFps: 60,
    antialias: false,
    environment: true,
    intro: true,
    hydrogenLimit: 120,
    hardAtomCap: 1600,
  },
  high: {
    sphereWidthSegments: 32,
    sphereHeightSegments: 22,
    cylinderRadialSegments: 16,
    maxDpr: 2,
    maxFps: 60,
    antialias: true,
    environment: true,
    intro: true,
    hydrogenLimit: 260,
    hardAtomCap: 2400,
  },
};

const ORDER: QualityTier[] = ["low", "medium", "high"];

export function tierUp(tier: QualityTier): QualityTier {
  const next = ORDER[ORDER.indexOf(tier) + 1];
  return next ?? tier;
}

export function tierDown(tier: QualityTier): QualityTier {
  const previous = ORDER[ORDER.indexOf(tier) - 1];
  return previous ?? tier;
}

/** 60fps. Everything below is measured against this. */
export const FRAME_BUDGET_MS = 1000 / 60;
/** Median frame time under this for a whole window => safe to add detail. */
export const PROMOTE_MS = 11;
/** Median frame time over this => shed detail now. */
export const DEMOTE_MS = 22;
/** Continuously-rendered frames per measurement window. */
export const SAMPLE_WINDOW = 48;

export function readDeviceSignals(): DeviceSignals {
  if (typeof window === "undefined") {
    return {
      dpr: 1,
      cores: 0,
      memoryGb: 0,
      coarsePointer: false,
      smallViewport: false,
      saveData: false,
      reducedMotion: false,
    };
  }

  const nav = window.navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };

  return {
    dpr: clamp(window.devicePixelRatio || 1, 1, 4),
    cores: Math.max(0, Math.floor(nav.hardwareConcurrency ?? 0)),
    memoryGb: Math.max(0, nav.deviceMemory ?? 0),
    coarsePointer: safeMatch("(pointer: coarse)"),
    smallViewport: window.innerWidth < 820,
    saveData: Boolean(nav.connection?.saveData),
    reducedMotion: safeMatch("(prefers-reduced-motion: reduce)"),
  };
}

export function prefersReducedMotion(): boolean {
  return safeMatch("(prefers-reduced-motion: reduce)");
}

function safeMatch(query: string): boolean {
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * The tier a device starts on. Deliberately pessimistic: "medium" is the normal
 * answer, "high" needs real evidence of a desktop-class machine, and anything
 * that smells like a budget phone or a metered connection starts at "low".
 */
export function baselineTier(signals: DeviceSignals): QualityTier {
  const { cores, memoryGb, coarsePointer, smallViewport, saveData, dpr } = signals;

  // The user asked every site to be cheap. Respect it literally.
  if (saveData) return "low";

  // Explicitly weak hardware, when the browser tells us.
  if (memoryGb > 0 && memoryGb <= 2) return "low";
  if (cores > 0 && cores <= 2) return "low";

  // A touch device with a high pixel ratio is rendering a lot of pixels for
  // whatever GPU it has; stay at medium at best until frames prove otherwise.
  const phoneish = coarsePointer || smallViewport;

  const strongCpu = cores >= 8;
  const strongMemory = memoryGb >= 8;

  if (!phoneish && strongCpu && strongMemory && dpr <= 2) return "high";

  // Unknown memory (Safari / Firefox) with a decent core count: medium.
  if (cores >= 4 || (cores === 0 && !phoneish)) return "medium";
  if (cores === 0 && phoneish) return "low";

  return "medium";
}

/** Renderer pixel ratio for a tier, never above what the screen actually is. */
export function dprFor(tier: QualityTier, signals: DeviceSignals): number {
  return Math.min(signals.dpr, TIERS[tier].maxDpr);
}
