// Shared, three-free types. The shell imports these so that nothing in the
// main bundle has to reach into the scene module (which does import three).

import type { PreparedMolecule } from "./prepare-molecule";
import type { DeviceSignals, QualityTier } from "./quality";

/** Imperative handle the scene publishes so the shell's buttons and key
 *  handlers can drive the camera without owning a three reference. */
export type MoleculeApi = {
  /** Radians. Positive azimuth turns the model to the right. */
  rotate: (azimuth: number, polar: number) => void;
  /** <1 moves the camera closer, >1 further away. */
  zoom: (factor: number) => void;
  reset: () => void;
};

export type SceneFailure = "context-lost" | "init-failed";

export type MoleculeSceneProps = {
  prepared: PreparedMolecule;
  signals: DeviceSignals;
  baseline: QualityTier;
  /** Dark theme is resolved in the shell, where the DOM lives. */
  dark: boolean;
  /** CSS colour string the far side of the model fades into. */
  fogColor: string;
  reducedMotion: boolean;
  /** False while off-screen or the tab is hidden: nothing renders. */
  active: boolean;
  /** Autorotation requested by the page and not paused by the user. */
  spin: boolean;
  interactive: boolean;
  zoom: boolean;
  /** Wheel and pinch zoom only after a deliberate click/focus. */
  engaged: boolean;
  onApi: (api: MoleculeApi | null) => void;
  onFailure: (failure: SceneFailure) => void;
  onFirstFrame?: () => void;
};
