"use client";

// The only module in the app that imports three. It is reached exclusively
// through next/dynamic with ssr:false from components/molecule-viewer.tsx, and
// only once the viewer is near the viewport, so three never touches first paint.
//
// Draw-call budget: 2. One InstancedMesh for every atom, one for every
// half-stick. Geometry and material are created once per mount and shared by
// all instances; the frame callback allocates nothing at all.

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MutableRefObject } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { PreparedMolecule } from "./prepare-molecule";
import { atomColor, halfBondColor } from "./palette";
import {
  DEMOTE_MS,
  PROMOTE_MS,
  SAMPLE_WINDOW,
  TIERS,
  dprFor,
  tierDown,
  tierUp,
  type DeviceSignals,
  type QualityTier,
  type TierSettings,
} from "./quality";
import type { MoleculeApi, MoleculeSceneProps } from "./types";

/* ------------------------------------------------------------------ *
 * Module-level scratch. Reused by the (synchronous) buffer fills and by
 * the frame callback so neither ever allocates.
 * ------------------------------------------------------------------ */
const UP = new THREE.Vector3(0, 1, 0);
const NO_ROTATION = new THREE.Quaternion();
const _position = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _direction = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _matrix = new THREE.Matrix4();
const _color = new THREE.Color();
const _offset = new THREE.Vector3();
const _spherical = new THREE.Spherical();

/** Frames discarded after mount or a tier change: shader compile, texture
 *  upload and the PMREM pass all land here and are not representative. */
const WARMUP_FRAMES = 22;
const INTRO_SECONDS = 0.75;

/** A vertical one-finger swipe must keep scrolling the page, never the model. */
const CANVAS_STYLE: CSSProperties = {
  background: "transparent",
  touchAction: "pan-y",
};

/* ------------------------------------------------------------------ *
 * Atoms
 * ------------------------------------------------------------------ */

function AtomCloud({
  prepared,
  dark,
  settings,
}: {
  prepared: PreparedMolecule;
  dark: boolean;
  settings: TierSettings;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const invalidate = useThree((state) => state.invalidate);

  const geometry = useMemo(
    () =>
      new THREE.SphereGeometry(
        1,
        settings.sphereWidthSegments,
        settings.sphereHeightSegments
      ),
    [settings.sphereWidthSegments, settings.sphereHeightSegments]
  );
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.33,
        metalness: 0,
        envMapIntensity: 0.9,
      }),
    []
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    material.envMapIntensity = dark ? 0.62 : 0.95;
    invalidate();
  }, [dark, material, invalidate]);

  // Layout effect, not effect: the buffers must be correct before the first
  // frame is painted, or the opening frame shows every instance stacked at the
  // origin with an identity matrix.
  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const { positions, radii, elements, atomCount } = prepared;
    for (let i = 0; i < atomCount; i += 1) {
      _position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      const r = radii[i];
      _scale.set(r, r, r);
      _matrix.compose(_position, NO_ROTATION, _scale);
      mesh.setMatrixAt(i, _matrix);
      _color.set(atomColor(elements[i], dark));
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [prepared, dark, geometry, invalidate]);

  if (prepared.atomCount === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, prepared.atomCount]}
      frustumCulled={false}
    />
  );
}

/* ------------------------------------------------------------------ *
 * Bonds — two half-sticks per stick, each carrying its own atom's colour.
 * ------------------------------------------------------------------ */

function BondCloud({
  prepared,
  dark,
  settings,
}: {
  prepared: PreparedMolecule;
  dark: boolean;
  settings: TierSettings;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const invalidate = useThree((state) => state.invalidate);

  const geometry = useMemo(
    () => new THREE.CylinderGeometry(1, 1, 1, settings.cylinderRadialSegments, 1, true),
    [settings.cylinderRadialSegments]
  );
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        roughness: 0.52,
        metalness: 0,
        envMapIntensity: 0.7,
      }),
    []
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    material.envMapIntensity = dark ? 0.5 : 0.75;
    invalidate();
  }, [dark, material, invalidate]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const { halfMid, halfDir, halfLength, halfRadius, halfElements, halfCount } = prepared;
    for (let i = 0; i < halfCount; i += 1) {
      _direction.set(halfDir[i * 3], halfDir[i * 3 + 1], halfDir[i * 3 + 2]);
      _quaternion.setFromUnitVectors(UP, _direction);
      _position.set(halfMid[i * 3], halfMid[i * 3 + 1], halfMid[i * 3 + 2]);
      _scale.set(halfRadius[i], halfLength[i], halfRadius[i]);
      _matrix.compose(_position, _quaternion, _scale);
      mesh.setMatrixAt(i, _matrix);
      const [r, g, b] = halfBondColor(halfElements[i], dark);
      _color.setRGB(r, g, b, THREE.SRGBColorSpace);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [prepared, dark, geometry, invalidate]);

  if (prepared.halfCount === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, prepared.halfCount]}
      frustumCulled={false}
    />
  );
}

/* ------------------------------------------------------------------ *
 * A baked studio environment, generated on the GPU in one pass from a
 * 32x16 gradient. No network request, no HDR file, no per-frame cost —
 * just a real specular response, which is most of what makes the balls
 * read as objects rather than as flat circles.
 * ------------------------------------------------------------------ */

function gradientEquirect(dark: boolean): THREE.DataTexture {
  const width = 32;
  const height = 16;
  const data = new Uint8Array(width * height * 4);

  const sky = dark ? [150, 176, 176] : [255, 253, 248];
  const horizon = dark ? [26, 42, 44] : [203, 216, 214];
  const ground = dark ? [7, 16, 15] : [44, 48, 52];

  for (let y = 0; y < height; y += 1) {
    // Row 0 is the bottom of the equirect in WebGL's texture order.
    const v = y / (height - 1);
    const top = v > 0.5;
    const mix = top ? (v - 0.5) * 2 : v * 2;
    const from = top ? horizon : ground;
    const to = top ? sky : horizon;
    for (let x = 0; x < width; x += 1) {
      // A slight cool/warm sweep across the sphere gives the highlights a
      // direction, which reads as a lit studio rather than a grey box.
      const sweep = Math.cos((x / width) * Math.PI * 2) * 10;
      const index = (y * width + x) * 4;
      data[index] = clampByte(from[0] + (to[0] - from[0]) * mix - sweep);
      data[index + 1] = clampByte(from[1] + (to[1] - from[1]) * mix);
      data[index + 2] = clampByte(from[2] + (to[2] - from[2]) * mix + sweep);
      data[index + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function Environment({ enabled, dark }: { enabled: boolean; dark: boolean }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!enabled) {
      scene.environment = null;
      return;
    }
    const source = gradientEquirect(dark);
    const generator = new THREE.PMREMGenerator(gl);
    let target: THREE.WebGLRenderTarget | null = null;
    try {
      target = generator.fromEquirectangular(source);
      scene.environment = target.texture;
    } catch {
      scene.environment = null;
    }
    generator.dispose();
    source.dispose();
    invalidate();

    return () => {
      scene.environment = null;
      target?.dispose();
    };
  }, [enabled, dark, gl, scene, invalidate]);

  return null;
}

/* ------------------------------------------------------------------ *
 * Fog. One line in the shader, zero per-frame cost, and the cheapest
 * honest depth cue there is: the far side of the model recedes into the
 * card colour instead of competing with the near side.
 * ------------------------------------------------------------------ */

function Depth({ color, radius }: { color: string; radius: number }) {
  const scene = useThree((state) => state.scene);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const fog = new THREE.Fog(new THREE.Color(color), radius * 2.05, radius * 4.3);
    scene.fog = fog;
    invalidate();
    return () => {
      scene.fog = null;
    };
  }, [color, radius, scene, invalidate]);

  return null;
}

/* ------------------------------------------------------------------ *
 * Camera + pointer controls
 * ------------------------------------------------------------------ */

function cameraPosition(radius: number): [number, number, number] {
  const distance = radius * 2.55;
  const direction = new THREE.Vector3(0.58, 0.42, 1).normalize();
  return [direction.x * distance, direction.y * distance, direction.z * distance];
}

function Controls({
  radius,
  interactive,
  spin,
  zoomEnabled,
  onApi,
  controlsRef,
}: {
  radius: number;
  interactive: boolean;
  spin: boolean;
  zoomEnabled: boolean;
  onApi: (api: MoleculeApi | null) => void;
  controlsRef: MutableRefObject<OrbitControls | null>;
}) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const home = useRef(new THREE.Vector3());

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 0.6;
    controls.autoRotateSpeed = 0.9;
    controls.minDistance = radius * 1.55;
    controls.maxDistance = radius * 4.4;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI - 0.2;
    // One finger rotates, two fingers dolly. Combined with touchAction below,
    // a vertical swipe is handed back to the page instead of being swallowed.
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    // OrbitControls.connect() forces touch-action:none, which traps page
    // scrolling on a phone. Put it back.
    gl.domElement.style.touchAction = "pan-y";

    home.current.copy(camera.position);
    controlsRef.current = controls;

    // Only kick the render loop when the user actually starts something; the
    // controls' own "change" event fires from update() too and would keep the
    // loop alive forever.
    const onStart = () => invalidate();
    controls.addEventListener("start", onStart);

    return () => {
      controls.removeEventListener("start", onStart);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl, invalidate, radius, controlsRef]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (controls) controls.enabled = interactive;
  }, [interactive, controlsRef]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.autoRotate = spin;
    if (spin) invalidate();
  }, [spin, controlsRef, invalidate]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (controls) controls.enableZoom = zoomEnabled;
  }, [zoomEnabled, controlsRef]);

  const rotate = useCallback(
    (azimuth: number, polar: number) => {
      const controls = controlsRef.current;
      if (!controls) return;
      _offset.copy(camera.position).sub(controls.target);
      _spherical.setFromVector3(_offset);
      _spherical.theta -= azimuth;
      _spherical.phi = Math.min(
        controls.maxPolarAngle,
        Math.max(controls.minPolarAngle, _spherical.phi - polar)
      );
      _offset.setFromSpherical(_spherical);
      camera.position.copy(controls.target).add(_offset);
      camera.lookAt(controls.target);
      controls.update();
      invalidate();
    },
    [camera, controlsRef, invalidate]
  );

  const zoom = useCallback(
    (factor: number) => {
      const controls = controlsRef.current;
      if (!controls) return;
      _offset.copy(camera.position).sub(controls.target);
      const distance = Math.min(
        controls.maxDistance,
        Math.max(controls.minDistance, _offset.length() * factor)
      );
      _offset.setLength(distance);
      camera.position.copy(controls.target).add(_offset);
      controls.update();
      invalidate();
    },
    [camera, controlsRef, invalidate]
  );

  const reset = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.target.set(0, 0, 0);
    camera.position.copy(home.current);
    camera.lookAt(controls.target);
    controls.update();
    invalidate();
  }, [camera, controlsRef, invalidate]);

  useEffect(() => {
    onApi({ rotate, zoom, reset });
    return () => onApi(null);
  }, [onApi, rotate, zoom, reset]);

  return null;
}

/* ------------------------------------------------------------------ *
 * The render driver. With frameloop="demand" nothing renders unless
 * something here asks for it, so an idle, off-screen or hidden viewer
 * costs exactly zero frames.
 * ------------------------------------------------------------------ */

function Driver({
  controlsRef,
  groupRef,
  active,
  intro,
  tier,
  maxFps,
  onTier,
  onFirstFrame,
}: {
  controlsRef: MutableRefObject<OrbitControls | null>;
  groupRef: MutableRefObject<THREE.Group | null>;
  active: boolean;
  intro: boolean;
  tier: QualityTier;
  maxFps: number;
  onTier: (tier: QualityTier) => void;
  onFirstFrame?: () => void;
}) {
  const progress = useRef(intro ? 0 : 1);
  const continuous = useRef(false);
  const timer = useRef<number | null>(null);
  const announced = useRef(false);

  // Quality governor state. Fixed-size buffers; never reallocated.
  const samples = useRef(new Float32Array(SAMPLE_WINDOW));
  const sorted = useRef(new Float32Array(SAMPLE_WINDOW));
  const filled = useRef(0);
  const warm = useRef(0);
  const settled = useRef(false);
  const demoted = useRef(false);
  const promotions = useRef(0);
  const invalidate = useThree((state) => state.invalidate);

  // Coming back into view (or back to a visible tab) needs one frame to
  // restart the loop; going out of view needs nothing at all.
  useEffect(() => {
    if (active) invalidate();
  }, [active, invalidate]);

  useEffect(() => {
    // A tier change invalidates every measurement taken before it.
    warm.current = 0;
    filled.current = 0;
  }, [tier]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    },
    []
  );

  useEffect(() => {
    if (!intro) progress.current = 1;
  }, [intro]);

  useFrame((state, delta) => {
    if (!announced.current) {
      announced.current = true;
      onFirstFrame?.();
    }

    const deltaMs = delta * 1000;
    let wants = false;

    const group = groupRef.current;
    if (group && progress.current < 1) {
      progress.current = Math.min(1, progress.current + delta / INTRO_SECONDS);
      const eased = 1 - Math.pow(1 - progress.current, 3);
      const scale = 0.88 + 0.12 * eased;
      group.scale.set(scale, scale, scale);
      group.rotation.y = (1 - eased) * -0.42;
      wants = true;
    }

    const controls = controlsRef.current;
    if (controls && controls.enabled) {
      // update() returns true while the camera is still moving (damping,
      // autorotation, an in-flight drag).
      if (controls.update(delta)) wants = true;
      if (controls.autoRotate) wants = true;
    }

    // Measure only genuinely back-to-back frames; a lone frame after a theme
    // change has a delta of seconds and would read as a stall.
    if (continuous.current && wants) {
      if (warm.current < WARMUP_FRAMES) {
        warm.current += 1;
      } else {
        samples.current[filled.current] = deltaMs;
        filled.current += 1;
        if (filled.current >= SAMPLE_WINDOW) {
          filled.current = 0;
          sorted.current.set(samples.current);
          sorted.current.sort();
          const median = sorted.current[SAMPLE_WINDOW >> 1];
          settled.current = true;
          if (median > DEMOTE_MS && tier !== "low") {
            demoted.current = true;
            onTier(tierDown(tier));
          } else if (
            median < PROMOTE_MS &&
            !demoted.current &&
            promotions.current < 2 &&
            tier !== "high"
          ) {
            promotions.current += 1;
            onTier(tierUp(tier));
          }
        }
      }
    }

    continuous.current = wants;
    if (!wants || !active) return;

    // Frame cap, applied only once the tier has stopped moving so that the
    // measurement above sees real frame times.
    const minFrameMs = 1000 / maxFps;
    if (!settled.current || maxFps >= 60 || deltaMs >= minFrameMs - 1.5) {
      state.invalidate();
    } else {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(
        () => state.invalidate(),
        Math.ceil(minFrameMs - deltaMs)
      );
    }
  });

  return null;
}

/* ------------------------------------------------------------------ *
 * Context loss + deterministic teardown
 * ------------------------------------------------------------------ */

function Lifecycle({ onFailure }: { onFailure: (failure: "context-lost") => void }) {
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    const canvas = gl.domElement;
    const handleLost = (event: Event) => {
      // Let the browser restore the context if it ever wants to; we show the
      // flat structure in the meantime rather than a black rectangle.
      event.preventDefault();
      onFailure("context-lost");
    };
    canvas.addEventListener("webglcontextlost", handleLost);
    return () => canvas.removeEventListener("webglcontextlost", handleLost);
  }, [gl, onFailure]);

  useEffect(
    () => () => {
      // Browsers cap live WebGL contexts (~16) and start killing the oldest
      // once you pass it. react-three-fiber releases ours 500ms after unmount;
      // doing it here as well makes it immediate and deterministic when a
      // reader walks through several drug pages in a row.
      try {
        gl.dispose();
        gl.forceContextLoss();
      } catch {
        /* already gone */
      }
    },
    [gl]
  );

  return null;
}

/* ------------------------------------------------------------------ *
 * Scene
 * ------------------------------------------------------------------ */

export function MoleculeScene({
  prepared,
  signals,
  baseline,
  dark,
  fogColor,
  reducedMotion,
  active,
  spin,
  interactive,
  zoom,
  engaged,
  onApi,
  onFailure,
  onFirstFrame,
}: MoleculeSceneProps) {
  const [tier, setTier] = useState<QualityTier>(baseline);
  const controlsRef = useRef<OrbitControls | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);

  const settings = TIERS[tier];
  // MSAA cannot be changed after the context exists, so it is decided once,
  // from the conservative baseline, and never revisited.
  const antialias = TIERS[baseline].antialias;
  const dpr = dprFor(tier, signals);
  const radius = prepared.radius;
  const intro = settings.intro && !reducedMotion;

  // Both of these must be referentially stable: react-three-fiber re-runs its
  // configure() on every render and compares them to decide whether to rebuild
  // the camera and the renderer.
  const cameraConfig = useMemo(
    () => ({
      position: cameraPosition(radius),
      fov: 40,
      near: Math.max(0.05, radius * 0.15),
      far: radius * 9,
    }),
    [radius]
  );
  const glConfig = useMemo(
    () => ({
      antialias,
      alpha: true,
      stencil: false,
      depth: true,
      powerPreference: (baseline === "high" ? "default" : "low-power") as
        | "default"
        | "low-power",
      preserveDrawingBuffer: false,
    }),
    [antialias, baseline]
  );

  const handleTier = useCallback((next: QualityTier) => {
    setTier((current) => (current === next ? current : next));
  }, []);

  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      camera={cameraConfig}
      gl={glConfig}
      style={CANVAS_STYLE}
    >
      <Environment enabled={settings.environment} dark={dark} />
      <Depth color={fogColor} radius={radius} />

      {/* Key + fill only. No shadow maps: they are the single most expensive
          thing you can switch on for a mobile GPU and buy very little here. */}
      <hemisphereLight
        intensity={settings.environment ? 0.35 : 0.85}
        color={dark ? "#9fc0bd" : "#ffffff"}
        groundColor={dark ? "#0b1413" : "#b9bdc4"}
      />
      <directionalLight
        position={[radius * 1.6, radius * 2.4, radius * 1.9]}
        intensity={settings.environment ? 1.05 : 1.35}
      />
      <directionalLight
        position={[-radius * 2, -radius * 0.6, -radius * 1.4]}
        intensity={0.32}
        color="#79cfc8"
      />

      <group ref={groupRef} scale={intro ? 0.88 : 1}>
        <AtomCloud prepared={prepared} dark={dark} settings={settings} />
        <BondCloud prepared={prepared} dark={dark} settings={settings} />
      </group>

      <Controls
        radius={radius}
        interactive={interactive}
        spin={spin && interactive && !reducedMotion && active}
        zoomEnabled={zoom && engaged}
        onApi={onApi}
        controlsRef={controlsRef}
      />
      <Driver
        controlsRef={controlsRef}
        groupRef={groupRef}
        active={active}
        intro={intro}
        tier={tier}
        maxFps={settings.maxFps}
        onTier={handleTier}
        onFirstFrame={onFirstFrame}
      />
      <Lifecycle onFailure={onFailure} />
    </Canvas>
  );
}

export default MoleculeScene;
