"use client";

// New strings for the viewer live here as English fallbacks and are requested
// from the i18n owner by key (see scratchpad/i18n-requests.md). `translate()`
// returns the key itself when a key is missing, so without this shim the UI
// would briefly read "molecule.resetView". Once the keys land in lib/i18n.ts
// the dictionary wins and these are never used.

import { useCallback } from "react";
import { useI18n } from "@/components/locale-provider";

export const MOLECULE_FALLBACK_STRINGS: Record<string, string> = {
  "molecule.alt3d":
    "{label} — interactive 3D ball-and-stick model, {atoms} atoms and {bonds} bonds, molecular formula {formula}.",
  "molecule.keyboardHelp":
    "Rotate with the arrow keys, zoom with plus and minus, press 0 to reset the view, press P to pause or resume the spin.",
  "molecule.gestureHint": "Drag sideways to rotate · pinch to zoom",
  "molecule.hiddenHydrogens":
    "Hydrogen atoms are hidden so this large structure stays smooth.",
  "molecule.tooLarge":
    "This structure is too large to turn smoothly in 3D, so the flat depiction is shown instead.",
  "molecule.contextLost":
    "Your browser released the 3D view to free memory. The flat structure is shown instead.",
  "molecule.noWebgl": "This browser cannot show 3D, so the flat structure is shown instead.",
  "molecule.spinPause": "Pause rotation",
  "molecule.spinPlay": "Resume rotation",
  "molecule.zoomIn": "Zoom in",
  "molecule.zoomOut": "Zoom out",
  "molecule.resetView": "Reset the view",
};

function interpolate(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  let out = text;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{${key}\\}`, "g"), () => String(value));
  }
  return out;
}

export type MoleculeText = (key: string, vars?: Record<string, string | number>) => string;

export function useMoleculeText(): MoleculeText {
  const { t } = useI18n();
  return useCallback(
    (key, vars) => {
      const translated = t(key, vars);
      if (translated !== key) return translated;
      const fallback = MOLECULE_FALLBACK_STRINGS[key];
      return fallback ? interpolate(fallback, vars) : key;
    },
    [t]
  );
}
