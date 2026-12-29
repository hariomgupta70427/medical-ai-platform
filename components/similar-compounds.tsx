/**
 * The thin "similar compounds" strip was replaced by the structural analog
 * explorer in components/analog-explorer.tsx, which shows each neighbour's real
 * PubChem properties and the difference from the parent compound.
 *
 * This file stays as a named re-export so any in-flight branch that still
 * imports `SimilarCompounds` keeps compiling. New code should import
 * `AnalogExplorer` directly.
 */
export { AnalogExplorer, AnalogExplorer as SimilarCompounds } from "@/components/analog-explorer";
