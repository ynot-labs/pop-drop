import * as THREE from 'three';
import type { CosmeticVariant, ToyConfig } from '../data/series01';

export interface ToyMaterialSet {
  outer: THREE.Material;
  inner?: THREE.Material;
  accent: THREE.Material;
}

/** Shared global shader uniforms animated once per frame */
const sharedUniforms = {
  uTime: { value: 0 },
};

export function updateMaterialUniforms(elapsedSeconds: number): void {
  sharedUniforms.uTime.value = elapsedSeconds;
}

const toyMaterialCache = new Map<string, ToyMaterialSet>();

/**
 * Tier 1 — Matte Frosted PVC (R)
 * MeshStandardMaterial (roughness 0.72, metalness 0.0) patched via onBeforeCompile:
 * - Local-Y smooth vertical two-tone pastel gradient (baseColor -> accentColor)
 * - Soft warm Fresnel rim bounce simulating tactile vinyl subsurface feel
 */
function createTier1PVC(baseHex: string, accentHex: string): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.78,
  });

  const cBase = new THREE.Color(baseHex);
  const cAccent = new THREE.Color(accentHex);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseColor = { value: cBase };
    shader.uniforms.uAccentColor = { value: cAccent };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vLocalY;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalY = position.y;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBaseColor;
        uniform vec3 uAccentColor;
        varying float vLocalY;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float gradT = smoothstep(-0.36, 0.42, vLocalY);
        vec3 pvcGrad = mix(uAccentColor, uBaseColor, gradT);
        diffuseColor.rgb *= pvcGrad;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDir = normalize(vViewPosition);
        float pvcRim = pow(1.0 - max(dot(normalize(normal), viewDir), 0.0), 3.0) * 0.22;
        gl_FragColor.rgb += mix(uAccentColor, vec3(1.0, 0.96, 0.92), 0.6) * pvcRim;
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `popdrop-tier1-pvc-${baseHex}-${accentHex}`;
  return mat;
}

/**
 * Tier 2 — Translucent Jelly (SR) — Dual-Mesh Trick (zero refraction pass cost)
 * Outer glossy translucent shell + subtle view-dependent pearlescent rainbow rim.
 */
function createTier2JellyOuter(baseHex: string, accentHex: string): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseHex).lerp(new THREE.Color('#FFFFFF'), 0.25),
    roughness: 0.12,
    metalness: 0.04,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    envMapIntensity: 1.35,
  });

  const cAccent = new THREE.Color(accentHex);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAccent = { value: cAccent };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uAccent;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDir = normalize(vViewPosition);
        float ndv = clamp(dot(normalize(normal), viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.4);
        vec3 pearlRainbow = 0.5 + 0.5 * sin(ndv * 6.28318 + vec3(0.0, 2.0, 4.0));
        gl_FragColor.rgb += mix(uAccent, pearlRainbow, 0.55) * fresnel * 0.45;
        gl_FragColor.a = clamp(gl_FragColor.a + fresnel * 0.24, 0.0, 0.96);
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `popdrop-tier2-jelly-${baseHex}-${accentHex}`;
  return mat;
}

function createTier2JellyInner(accentHex: string): THREE.MeshStandardMaterial {
  const saturated = new THREE.Color(accentHex);
  const hsl = { h: 0, s: 0, l: 0 };
  saturated.getHSL(hsl);
  saturated.setHSL(hsl.h, Math.min(1, hsl.s * 1.25), Math.max(0.45, hsl.l * 0.92));

  return new THREE.MeshStandardMaterial({
    color: saturated,
    emissive: saturated,
    emissiveIntensity: 0.24,
    roughness: 0.32,
    metalness: 0.05,
  });
}

/**
 * Tier 2B — Iridescent Pearl (SR)
 */
function createTier2Pearl(baseHex: string, accentHex: string): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseHex),
    roughness: 0.16,
    metalness: 0.28,
    envMapIntensity: 1.35,
  });

  const cAccent = new THREE.Color(accentHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAccent = { value: cAccent };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uAccent;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDir = normalize(vViewPosition);
        float ndv = clamp(dot(normalize(normal), viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.2);
        vec3 irid = 0.5 + 0.5 * sin(ndv * 6.28318 + vec3(0.0, 2.0, 4.0));
        gl_FragColor.rgb += mix(uAccent, irid, 0.65) * fresnel * 0.42;
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `popdrop-tier2-pearl-${baseHex}-${accentHex}`;
  return mat;
}

/**
 * Tier 3 — Electroplated Liquid Chrome (SSR)
 * metalness 0.96, roughness 0.07, envMapIntensity 1.45 + thin-film pastel chromatic shift
 */
function createTier3Chrome(baseHex: string, accentHex: string): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(baseHex),
    metalness: 0.96,
    roughness: 0.07,
    envMapIntensity: 1.45,
  });

  const cAccent = new THREE.Color(accentHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uAccent = { value: cAccent };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uAccent;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 viewDir = normalize(vViewPosition);
        float ndv = clamp(dot(normalize(normal), viewDir), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.6);
        vec3 thinFilm = 0.5 + 0.5 * cos(6.28318 * (ndv * 0.85 + vec3(0.05, 0.35, 0.65)));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.72 + mix(uAccent, thinFilm, 0.65) * 0.62, rim * 0.85);
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `popdrop-tier3-chrome-${baseHex}-${accentHex}`;
  return mat;
}

/**
 * Tier 4 — Crystal Shell + Floating Nebula Glitter Core (UR)
 */
function createTier4CrystalShell(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    roughness: 0.04,
    metalness: 0.14,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    envMapIntensity: 1.8,
  });

  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `vec3 viewDir = normalize(vViewPosition);
      float ndv = clamp(dot(normalize(normal), viewDir), 0.0, 1.0);
      float rim = pow(1.0 - ndv, 2.8);
      vec3 prism = 0.5 + 0.5 * sin(ndv * 8.0 + vec3(0.0, 2.1, 4.2));
      gl_FragColor.rgb += mix(vec3(1.0), prism, 0.45) * rim * 0.95;
      gl_FragColor.a = clamp(gl_FragColor.a + rim * 0.58, 0.18, 0.92);
      #include <dithering_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => 'popdrop-tier4-crystal-shell';
  return mat;
}

function createTier4GlitterCore(baseHex: string, accentHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uColorA: { value: new THREE.Color(baseHex) },
      uColorB: { value: new THREE.Color(accentHex) },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.897, 441.423, 437.195));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = clamp(dot(N, V), 0.0, 1.0);

        // Swirling nebula base
        float swirl = sin(vLocalPos.x * 7.5 + uTime * 1.4) * cos(vLocalPos.y * 8.5 - uTime * 1.1);
        vec3 nebula = mix(uColorA, uColorB, smoothstep(-0.6, 0.7, swirl + vLocalPos.y * 1.1));
        nebula = mix(nebula, vec3(0.14, 0.09, 0.32), 0.25 * (1.0 - ndv));

        // View-dependent procedural micro-glitter sparkles (2 layered scales)
        vec3 cellA = floor((vLocalPos * 26.0) + V * 2.2);
        vec3 cellB = floor((vLocalPos * 42.0) - V * 1.6 + vec3(0.0, uTime * 0.4, 0.0));
        float hA = hash31(cellA);
        float hB = hash31(cellB);

        float twinkleA = pow(max(0.0, sin(hA * 40.0 + uTime * 5.0 + dot(V, N) * 9.0)), 14.0) * step(0.84, hA);
        float twinkleB = pow(max(0.0, sin(hB * 60.0 - uTime * 6.5 + dot(V, N) * 11.0)), 16.0) * step(0.88, hB);

        vec3 glitterColor = mix(vec3(1.0, 0.97, 0.88), vec3(0.76, 0.92, 1.0), hA);
        vec3 col = nebula + glitterColor * (twinkleA * 1.65 + twinkleB * 1.35);

        // Soft galaxy core rim glow
        float rim = pow(1.0 - ndv, 2.2);
        col += mix(uColorB, vec3(1.0), 0.4) * rim * 0.65;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function getToyMaterials(
  toy: ToyConfig,
  variant: CosmeticVariant = 'standard',
): ToyMaterialSet {
  const cacheKey = `${toy.id}:${variant}`;
  const cached = toyMaterialCache.get(cacheKey);
  if (cached) return cached;

  // Cosmetic custom-paint override (purely visual flex inside 3D Showcase!)
  const effectiveTier =
    variant === 'holo'
      ? 'Tier4_Glitter'
      : variant === 'chrome'
        ? 'Tier3_Chrome'
        : variant === 'pearl'
          ? 'Tier2_Pearl'
          : toy.materialTier;

  let set: ToyMaterialSet;

  switch (effectiveTier) {
    case 'Tier1_PVC': {
      set = {
        outer: createTier1PVC(toy.baseColor, toy.accentColor),
        accent: createTier1PVC(toy.accentColor, toy.baseColor),
      };
      break;
    }
    case 'Tier2_Jelly': {
      set = {
        outer: createTier2JellyOuter(toy.baseColor, toy.accentColor),
        inner: createTier2JellyInner(toy.accentColor),
        accent: new THREE.MeshStandardMaterial({
          color: new THREE.Color(toy.accentColor),
          roughness: 0.14,
          metalness: 0.08,
          envMapIntensity: 1.35,
        }),
      };
      break;
    }
    case 'Tier2_Pearl': {
      set = {
        outer: createTier2Pearl(toy.baseColor, toy.accentColor),
        accent: createTier2Pearl(toy.accentColor, '#FFFFFF'),
      };
      break;
    }
    case 'Tier3_Chrome': {
      set = {
        outer: createTier3Chrome(toy.baseColor, toy.accentColor),
        accent: createTier3Chrome(toy.accentColor, '#F8FAFC'),
      };
      break;
    }
    case 'Tier4_Glitter': {
      set = {
        outer: createTier4CrystalShell(),
        inner: createTier4GlitterCore(toy.baseColor, toy.accentColor),
        accent: createTier3Chrome('#F472B6', '#93C5FD'),
      };
      break;
    }
  }

  toyMaterialCache.set(cacheKey, set);
  return set;
}

let silhouetteMat: THREE.MeshStandardMaterial | null = null;
export function getSilhouetteMaterial(): THREE.MeshStandardMaterial {
  if (!silhouetteMat) {
    silhouetteMat = new THREE.MeshStandardMaterial({
      color: '#D8CEE8',
      roughness: 0.45,
      metalness: 0.05,
      transparent: true,
      opacity: 0.36,
    });
  }
  return silhouetteMat;
}

let clearGlassMat: THREE.MeshStandardMaterial | null = null;
export function getClearAcrylicMaterial(): THREE.MeshStandardMaterial {
  if (!clearGlassMat) {
    clearGlassMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.24,
      envMapIntensity: 1.5,
      depthWrite: false,
    });
  }
  return clearGlassMat;
}
