// Real 3D structure of caffeine (PubChem CID 2519) from the live
// PUG-REST SDF (record_type=3d), parsed 2026-10-31. C8H10N4O2.
// 24 atoms, 25 bonds, coordinates in Angstroms. Real data, not stock art.
export type MoleculeAtom = [number, number, number, string];
export type MoleculeBond = [number, number, number];
export const CAFFEINE_ATOMS: MoleculeAtom[] = [
  [0.47, 2.569, 0.001, 'O'],
  [-3.127, -0.444, -0.0, 'O'],
  [-0.969, -1.312, 0.0, 'N'],
  [2.218, 0.141, -0.0, 'N'],
  [-1.348, 1.08, -0.0, 'N'],
  [1.412, -1.937, 0.0, 'N'],
  [0.858, 0.259, -0.001, 'C'],
  [0.39, -1.026, -0.0, 'C'],
  [0.031, 1.422, -0.001, 'C'],
  [-1.906, -0.249, -0.0, 'C'],
  [2.503, -1.2, 0.0, 'C'],
  [-1.428, -2.696, 0.001, 'C'],
  [3.193, 1.206, 0.0, 'C'],
  [-2.297, 2.188, 0.001, 'C'],
  [3.516, -1.579, 0.001, 'H'],
  [-1.045, -3.197, -0.894, 'H'],
  [-2.519, -2.76, 0.001, 'H'],
  [-1.045, -3.196, 0.896, 'H'],
  [4.199, 0.78, 0.0, 'H'],
  [3.047, 1.809, -0.899, 'H'],
  [3.047, 1.808, 0.9, 'H'],
  [-1.809, 3.165, -0.0, 'H'],
  [-2.932, 2.103, 0.888, 'H'],
  [-2.935, 2.102, -0.885, 'H'],
];
export const CAFFEINE_BONDS: MoleculeBond[] = [
  [0, 8, 2],
  [1, 9, 2],
  [2, 7, 1],
  [2, 9, 1],
  [2, 11, 1],
  [3, 6, 1],
  [3, 10, 1],
  [3, 12, 1],
  [4, 8, 1],
  [4, 9, 1],
  [4, 13, 1],
  [5, 7, 1],
  [5, 10, 2],
  [6, 7, 2],
  [6, 8, 1],
  [10, 14, 1],
  [11, 15, 1],
  [11, 16, 1],
  [11, 17, 1],
  [12, 18, 1],
  [12, 19, 1],
  [12, 20, 1],
  [13, 21, 1],
  [13, 22, 1],
  [13, 23, 1],
];
export const ATOM_META: Record<string, { radius: number; color: string }> = {
  C: { radius: 0.34, color: "#26282d" },
  N: { radius: 0.31, color: "#1d7a78" },
  O: { radius: 0.3, color: "#c2402e" },
  H: { radius: 0.13, color: "#b7b3a8" },
};
export const MOLECULE_LABEL = "Caffeine · CID 2519";
export const MOLECULE_SOURCE = "Real 3D structure from PubChem (NLM/NIH) · C8H10N4O2";
