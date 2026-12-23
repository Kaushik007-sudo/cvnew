import {
  Color,
  DataTexture,
  DoubleSide,
  FrontSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  type Material,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import type { Environment } from "../state";
import type { LookId } from "./kit";
import { LAMP_RANGE, type LightVolume } from "./light-volume";

const BASE = "/games/iron-veil/tex/";

/** Loads each picture once and keeps it for the whole visit to the mission. */
export class TextureShelf {
  private readonly loader = new TextureLoader();
  private readonly shelf = new Map<string, Texture>();
  private readonly waiting: Array<Promise<unknown>> = [];

  constructor(private readonly anisotropy: number) {}

  get(
    name: string,
    options: { data?: boolean; flip?: boolean; clamp?: boolean } = {},
  ) {
    const known = this.shelf.get(name);
    if (known) return known;
    let done: () => void = () => {};
    this.waiting.push(new Promise<void>((resolve) => (done = resolve)));
    const texture = this.loader.load(
      `${BASE}${name}.webp`,
      done,
      undefined,
      () => {
        console.error(`Iron Veil: could not load the texture ${name}`);
        done();
      },
    );
    texture.colorSpace = options.data ? LinearSRGBColorSpace : SRGBColorSpace;
    if (options.flip === false) texture.flipY = false;
    if (!options.clamp) texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = this.anisotropy;
    this.shelf.set(name, texture);
    return texture;
  }

  ready() {
    return Promise.all(this.waiting);
  }

  dispose() {
    for (const texture of this.shelf.values()) texture.dispose();
    this.shelf.clear();
  }
}

type Uniform<T> = { value: T };

/** Values that every world material reads: light volume, fog, and weather. */
export type SharedUniforms = {
  volumeA: Uniform<Texture | null>;
  volumeB: Uniform<Texture | null>;
  volumeMin: Uniform<Vector3>;
  volumeSize: Uniform<Vector3>;
  sunDirection: Uniform<Vector3>;
  fogTint: Uniform<Color>;
  fogSun: Uniform<Color>;
  fogDensity: Uniform<number>;
  shadowCentre: Uniform<Vector3>;
  shadowReach: Uniform<number>;
  wetness: Uniform<number>;
  time: Uniform<number>;
  snow: Uniform<number>;
  /** 1 with power, 0 after the generator is switched off. */
  lampPower: Uniform<number>;
  /** Place and reach of the camp fire, which needs no power. */
  flame: Uniform<Vector4>;
  /** 1 while the camera is outdoors. Indoors there is hardly any haze. */
  openAir: Uniform<number>;
  /** Extra light in the dark parts, for night vision. */
  boost: Uniform<number>;
};

export function sharedUniforms(env: Environment, sun: Vector3): SharedUniforms {
  const fog = new Color(env.fog.color);
  return {
    volumeA: { value: null },
    volumeB: { value: null },
    volumeMin: { value: new Vector3() },
    volumeSize: { value: new Vector3(1, 1, 1) },
    sunDirection: { value: sun },
    fogTint: { value: fog },
    fogSun: {
      value: new Color(env.sun.color)
        .lerp(fog, 0.35)
        .multiplyScalar(0.7 + env.sun.power * 0.13),
    },
    fogDensity: { value: env.fog.density },
    shadowCentre: { value: new Vector3() },
    shadowReach: { value: 45 },
    wetness: {
      value:
        env.weather === "rain" || env.weather === "storm"
          ? 1
          : env.weather === "mist"
            ? 0.28
            : 0,
    },
    time: { value: 0 },
    snow: { value: env.ground?.snow ?? 0 },
    boost: { value: 0 },
    lampPower: { value: 1 },
    flame: { value: new Vector4(0, -1e4, 0, 1) },
    openAir: { value: 1 },
  };
}

export function bindVolume(shared: SharedUniforms, volume: LightVolume) {
  shared.volumeA.value = volume.lamps;
  shared.volumeB.value = volume.directions;
  shared.volumeMin.value.copy(volume.min);
  shared.volumeSize.value.copy(volume.size);
}

const VERTEX_PARS = /* glsl */ `
varying vec3 vWorld;
#ifdef USE_SURF
attribute vec2 surf;
varying vec2 vSurf;
#endif
`;

const VERTEX_MAIN = /* glsl */ `
#include <project_vertex>
{
  vec4 placed = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  placed = instanceMatrix * placed;
  #endif
  vWorld = (modelMatrix * placed).xyz;
}
#ifdef USE_SURF
vSurf = surf;
#endif
`;

export const FOG_GLSL = /* glsl */ `
uniform vec3 fogTint;
uniform vec3 fogSun;
uniform float fogDensity;
uniform vec3 sunDirection;
vec3 applyHaze(vec3 color, vec3 place) {
  vec3 ray = place - cameraPosition;
  float far = length(ray);
  // Mist gathers low and thins out with height.
  float middle = max(0.0, (place.y + cameraPosition.y) * 0.5);
  float density = fogDensity * (0.45 + 0.75 * exp(-middle * 0.055));
  float haze = 1.0 - exp(-density * max(0.0, far - 2.0));
  float glow = pow(max(0.0, dot(ray / max(far, 0.001), sunDirection)), 7.0);
  return mix(color, mix(fogTint, fogSun, glow * 0.85), haze);
}
`;

const FRAGMENT_PARS = /* glsl */ `
varying vec3 vWorld;
#ifdef USE_SURF
varying vec2 vSurf;
#endif
uniform highp sampler3D volumeA;
uniform highp sampler3D volumeB;
uniform vec3 volumeMin;
uniform vec3 volumeSize;
uniform vec3 shadowCentre;
uniform float shadowReach;
uniform float wetness;
uniform float boost;
uniform float snow;
uniform float lampPower;
uniform vec4 flame;
uniform float openAir;
float bakedSun = 1.0;
float bakedSky = 1.0;
vec3 bakedLamp = vec3(0.0);
vec3 bakedFlow = vec3(0.0);
void readVolume(vec3 place, vec3 facing) {
  vec3 cell = (place + facing * 0.55 - volumeMin) / volumeSize;
  vec3 edge = min(cell, 1.0 - cell) * volumeSize;
  float inside = clamp(min(edge.x, min(edge.y + 1.0, edge.z)) * 0.5, 0.0, 1.0);
  if (inside <= 0.0) return;
  vec4 lamp = texture(volumeA, cell);
  vec4 flow = texture(volumeB, cell);
  bakedSky = mix(1.0, lamp.a, inside);
  bakedLamp = lamp.rgb * lamp.rgb * ${LAMP_RANGE.toFixed(1)} * inside
    * max(lampPower, 1.0 - smoothstep(0.6, 1.0, distance(place, flame.xyz) / flame.w));
  bakedFlow = flow.rgb * 2.0 - 1.0;
  bakedSun = mix(1.0, flow.a, inside);
}
float farShadow(float near) {
  float away = distance(vWorld.xz, shadowCentre.xz) / shadowReach;
  return mix(near, smoothstep(0.25, 0.75, bakedSun), smoothstep(0.78, 0.98, away));
}
${FOG_GLSL}
`;

const SHADOW_CALL =
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \], ([^;]*?) \) : 1\.0;/;

const LIGHTS_BEGIN = /* glsl */ `
vec3 facing = (vec4(normal, 0.0) * viewMatrix).xyz;
${ShaderChunk.lights_fragment_begin.replace(
  SHADOW_CALL,
  "directLight.color *= farShadow(( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], $1 ) : 1.0);",
)}
`;

const LIGHTS_END = /* glsl */ `
#include <lights_fragment_end>
{
  float open = bakedSky * bakedSky * 0.3 + bakedSky * 0.7 + 0.02 + boost;
  reflectedLight.indirectDiffuse *= open;
  reflectedLight.indirectSpecular *= mix(open, open * open, 0.6);
  float focus = clamp(length(bakedFlow), 0.0, 1.0);
  vec3 toLamp = bakedFlow / max(focus, 0.05);
  float direct = max(0.0, dot(facing, toLamp));
  vec3 lamp = bakedLamp * 1.7 * (0.34 + 0.75 * mix(0.45, direct, focus));
  reflectedLight.indirectDiffuse += lamp * material.diffuseColor * RECIPROCAL_PI * (1.0 + boost);
  vec3 toEye = normalize(cameraPosition - vWorld);
  float shine = pow(max(0.0, dot(facing, normalize(toLamp + toEye))), mix(120.0, 4.0, sqrt(material.roughness)));
  reflectedLight.indirectSpecular += bakedLamp * material.specularColor * shine * focus * (1.0 - material.roughness) * 2.2;
}
`;

/** Snow lies on level faces under open sky. */
const SNOW = /* glsl */ `
if (snow > 0.0) {
  float level_ = smoothstep(0.55, 0.85, (vec4(normalize(vNormal), 0.0) * viewMatrix).y);
  float patch_ = 0.5 + 0.5 * sin(vWorld.x * 2.3 + sin(vWorld.z * 1.7) * 1.4) * sin(vWorld.z * 2.9 + vWorld.x);
  float lie = snow * level_ * smoothstep(0.5, 0.8, bakedSky) * mix(0.7, 1.0, patch_);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.75, 0.83), lie);
  roughnessFactor = mix(roughnessFactor, 0.92, lie);
}`;

export type LookOptions = {
  /** Snow collects on it. */
  snowy?: boolean;
  /** Reads roughness and metalness from the "surf" attribute. */
  surf?: boolean;
  /** Mean brightness of the picture. Turns on the large, faint stains. */
  stains?: number;
  /** Soft edges stay lit from both sides, for leaves. */
  leaves?: boolean;
  /** Extra code. `pars` go before main, `color` after the map, `vertex` after begin_vertex. */
  vertexPars?: string;
  vertex?: string;
  pars?: string;
  color?: string;
  rough?: string;
  normal?: string;
  uniforms?: Record<string, Uniform<unknown>>;
  key?: string;
};

/** Connects a standard material to the light volume, the haze, and the weather. */
export function dress<T extends MeshStandardMaterial>(
  material: T,
  shared: SharedUniforms,
  options: LookOptions = {},
): T {
  if (options.surf) material.defines = { ...material.defines, USE_SURF: "" };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, options.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "void main() {",
        `${VERTEX_PARS}${options.vertexPars ?? ""}\nvoid main() {`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\n${options.vertex ?? ""}`,
      )
      .replace("#include <project_vertex>", VERTEX_MAIN);
    const stains = options.stains
      ? `{
  float broad = texture2D(map, vMapUv * 0.171 + 0.37).g / ${options.stains.toFixed(3)};
  diffuseColor.rgb *= mix(1.0, broad, 0.55);
}`
      : "";
    let fragment = shader.fragmentShader
      .replace(
        "void main() {",
        `${FRAGMENT_PARS}${options.pars ?? ""}\nvoid main() {`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\n${stains}\n${options.color ?? ""}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `float roughnessFactor = roughness;
#ifdef USE_SURF
roughnessFactor = vSurf.x;
#endif
${options.rough ?? ""}
readVolume(vWorld, (vec4(normalize(vNormal), 0.0) * viewMatrix).xyz * (gl_FrontFacing ? 1.0 : -1.0));
{
  float flat_ = smoothstep(0.2, 0.9, (vec4(vNormal, 0.0) * viewMatrix).y);
  float wet = wetness * (0.45 + 0.55 * flat_) * smoothstep(0.35, 0.8, bakedSky);
  diffuseColor.rgb *= 1.0 - wet * 0.32;
  roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.42, wet);
}${options.snowy ? SNOW : ""}`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `float metalnessFactor = metalness;
#ifdef USE_SURF
metalnessFactor = vSurf.y;
#endif`,
      )
      .replace("#include <lights_fragment_begin>", LIGHTS_BEGIN)
      .replace("#include <lights_fragment_end>", LIGHTS_END)
      .replace(
        "#include <opaque_fragment>",
        "#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, applyHaze(gl_FragColor.rgb, vWorld), mix(0.1, 1.0, max(openAir, smoothstep(0.02, 0.35, bakedSky))));",
      );
    if (options.leaves)
      fragment = fragment.replace(
        "#include <normal_fragment_begin>",
        "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;",
      );
    if (options.normal)
      fragment = fragment.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${options.normal}`,
      );
    shader.fragmentShader = fragment;
  };
  const key = `iron-veil-${options.key ?? ""}-${options.stains ?? 0}-${options.leaves ? 1 : 0}`;
  material.customProgramCacheKey = () => key;
  return material;
}

type LookSpec = {
  map?: string;
  mean?: number;
  normal?: number;
  parameters?: MeshStandardMaterialParameters;
};

/** The mean is the linear green of the picture, so tints keep their brightness. */
const LOOKS: Partial<Record<LookId, LookSpec>> = {
  concrete: { map: "concrete", mean: 0.19, normal: 1 },
  plaster: { map: "plaster", mean: 0.55, normal: 0.8 },
  brick: { map: "brick", mean: 0.08, normal: 1.2 },
  corrugated: { map: "corrugated", mean: 0.44, normal: 1.1 },
  metal: { map: "metal", mean: 0.56, normal: 0.7 },
  asphalt: { map: "asphalt", mean: 0.042, normal: 1 },
  slab: { map: "slab", mean: 0.17, normal: 1 },
  tiles: { map: "tiles", mean: 0.32, normal: 0.6 },
  wood: { map: "wood", mean: 0.17, normal: 1 },
  roof: { map: "roof", mean: 0.058, normal: 1 },
  sandbag: { normal: 1.6 },
};

/** Diamond wire pattern with see-through gaps. The small sizes keep some wire, so fences do not vanish far away. */
function chainLink() {
  const sizes = [256, 128, 64, 32, 16, 8, 4, 2, 1];
  const levels = sizes.map((size) => {
    const data = new Uint8Array(size * size * 4);
    const cells = 8;
    const wire = Math.max(0.055, (cells / size) * 0.55);
    for (let j = 0; j < size; j += 1)
      for (let i = 0; i < size; i += 1) {
        const u = ((i + 0.5) / size) * cells;
        const v = ((j + 0.5) / size) * cells;
        const p = Math.abs(((((u + v) % 1) + 1) % 1) - 0.5);
        const q = Math.abs(((((u - v) % 1) + 1) % 1) - 0.5);
        const near = Math.min(0.5 - p, 0.5 - q);
        const alpha =
          size <= 16
            ? 0.34
            : Math.max(0, Math.min(1, (wire - near) / (cells / size) + 0.5));
        const shade = 120 + 60 * (1 - near / wire);
        data.set(
          [shade, shade + 4, shade - 4, alpha * 255],
          (j * size + i) * 4,
        );
      }
    return { data, width: size, height: size };
  });
  const texture = new DataTexture(levels[0].data, 256, 256);
  texture.mipmaps = levels as never;
  texture.generateMipmaps = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export class LookBook {
  private readonly made = new Map<LookId, MeshStandardMaterial>();
  private readonly extra: Texture[] = [];

  constructor(
    private readonly shelf: TextureShelf,
    private readonly shared: SharedUniforms,
    private readonly detail: boolean,
  ) {}

  get(look: LookId): Material {
    const known = this.made.get(look);
    if (known) return known;
    const spec = LOOKS[look] ?? {};
    const material = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0,
      ...spec.parameters,
    });
    if (spec.map) material.map = this.shelf.get(spec.map);
    // The wood picture is quite red.
    if (look === "wood") material.color.setRGB(0.8, 1, 1.3);
    if (spec.normal && this.detail) {
      material.normalMap = this.shelf.get(
        look === "sandbag" ? "cloth_n" : `${spec.map}_n`,
        { data: true },
      );
      material.normalScale = new Vector2(spec.normal, spec.normal);
    }
    if (look === "glow") {
      material.emissive = new Color(0xffffff);
      material.emissiveIntensity = 2.6;
    }
    if (look === "mesh") {
      const wires = chainLink();
      material.map = wires;
      this.extra.push(wires);
      material.alphaTest = 0.3;
      material.alphaToCoverage = true;
      material.metalness = 0.4;
    }
    if (look === "glass") {
      material.transparent = true;
      material.opacity = 0.32;
      material.depthWrite = false;
      material.side = FrontSide;
      material.envMapIntensity = 1.6;
    }
    dress(material, this.shared, {
      surf: true,
      snowy: look !== "glass" && look !== "glow" && look !== "mesh",
      stains:
        this.detail && spec.map && look !== "wood" ? spec.mean : undefined,
      key: `${look === "glow" ? "glow" : "world"}${look === "glass" || look === "mesh" ? "-bare" : ""}`,
    });
    if (look === "glow") {
      const before = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance *= vColor.rgb * mix(0.02, 1.0, lampPower);",
        );
      };
    }
    this.made.set(look, material);
    return material;
  }

  /** Both sides, for flags and thin sheets. */
  static twoSided(material: MeshStandardMaterial) {
    material.side = DoubleSide;
    return material;
  }

  dispose() {
    for (const material of this.made.values()) material.dispose();
    this.made.clear();
    for (const texture of this.extra) texture.dispose();
  }
}
