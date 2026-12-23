import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  RGBAFormat,
  Vector2,
} from "three";
import type { LevelData, PaintStroke } from "../level";
import { TERRAIN_CELL, type Terrain } from "../world";
import { dress, type SharedUniforms, type TextureShelf } from "./looks";

const PAINT = 1024;

function strokeWeight(stroke: PaintStroke, x: number, z: number) {
  let distance: number;
  if (stroke.kind === "rect")
    distance = Math.max(
      stroke.x0 - x,
      x - stroke.x1,
      stroke.z0 - z,
      z - stroke.z1,
    );
  else {
    distance = Infinity;
    for (let k = 0; k < stroke.points.length - 1; k += 1) {
      const [ax, az] = stroke.points[k];
      const [bx, bz] = stroke.points[k + 1];
      const length = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const t = Math.min(
        1,
        Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length),
      );
      distance = Math.min(
        distance,
        Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t),
      );
    }
    distance -= stroke.width / 2;
  }
  return Math.min(1, Math.max(0, 0.5 - distance / (stroke.soft * 2)));
}

/** Where the ground is soil, gravel, or asphalt. The rest is forest floor. */
export class GroundPaint {
  readonly data = new Uint8Array(PAINT * PAINT * 4);
  readonly texture: DataTexture;
  private readonly half: number;

  constructor(level: LevelData) {
    this.half = level.terrain.half;
    const { data, half } = this;
    for (let i = 3; i < data.length; i += 4) data[i] = 255;
    const pixel = (half * 2) / PAINT;
    const channel = { soil: 0, gravel: 1, asphalt: 2 };
    for (const stroke of level.paint) {
      const pad = stroke.soft + (stroke.kind === "path" ? stroke.width / 2 : 0);
      const xs =
        stroke.kind === "rect"
          ? [stroke.x0, stroke.x1]
          : stroke.points.map((p) => p[0]);
      const zs =
        stroke.kind === "rect"
          ? [stroke.z0, stroke.z1]
          : stroke.points.map((p) => p[1]);
      const clampTo = (v: number) =>
        Math.min(PAINT - 1, Math.max(0, Math.floor((v + half) / pixel)));
      const i0 = clampTo(Math.min(...xs) - pad);
      const i1 = clampTo(Math.max(...xs) + pad);
      const j0 = clampTo(Math.min(...zs) - pad);
      const j1 = clampTo(Math.max(...zs) + pad);
      for (let j = j0; j <= j1; j += 1)
        for (let i = i0; i <= i1; i += 1) {
          const weight = strokeWeight(
            stroke,
            (i + 0.5) * pixel - half,
            (j + 0.5) * pixel - half,
          );
          if (weight <= 0) continue;
          const at = (j * PAINT + i) * 4;
          for (let c = 0; c < 3; c += 1) data[at + c] *= 1 - weight;
          data[at + channel[stroke.layer]] += weight * 255;
        }
    }
    // Trees shade the ground under them.
    for (const tree of level.trees) {
      const reach = (tree.kind === "firS" ? 1.6 : 3.4) * tree.scale;
      const span = Math.ceil(reach / pixel);
      const ci = Math.floor((tree.x + half) / pixel);
      const cj = Math.floor((tree.z + half) / pixel);
      for (let j = cj - span; j <= cj + span; j += 1)
        for (let i = ci - span; i <= ci + span; i += 1) {
          if (i < 0 || j < 0 || i >= PAINT || j >= PAINT) continue;
          const distance = Math.hypot(i - ci, j - cj) * pixel;
          const shade = Math.max(0, 1 - distance / reach);
          data[(j * PAINT + i) * 4 + 3] *= 1 - shade * 0.42;
        }
    }
    this.texture = new DataTexture(data, PAINT, PAINT, RGBAFormat);
    this.texture.minFilter = LinearFilter;
    this.texture.magFilter = LinearFilter;
    this.texture.needsUpdate = true;
  }

  /** 1 on wild ground, 0 on roads and yards. */
  wild(x: number, z: number) {
    const i = Math.floor(((x + this.half) / (this.half * 2)) * PAINT);
    const j = Math.floor(((z + this.half) / (this.half * 2)) * PAINT);
    if (i < 0 || j < 0 || i >= PAINT || j >= PAINT) return 0;
    const at = (j * PAINT + i) * 4;
    return (
      1 -
      Math.min(
        1,
        (this.data[at] * 0.8 +
          this.data[at + 1] * 1.5 +
          this.data[at + 2] * 2) /
          255,
      )
    );
  }
}

const GROUND_PARS = /* glsl */ `
uniform sampler2D paint;
uniform sampler2D soilMap;
uniform sampler2D gravelMap;
uniform sampler2D asphaltMap;
uniform sampler2D soilNormal;
uniform sampler2D gravelNormal;
uniform sampler2D asphaltNormal;
uniform float groundHalf;
uniform vec3 groundTint;
vec4 groundMix;
float puddle;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
`;

const GROUND_COLOR = /* glsl */ `
{
  vec2 g = vWorld.xz;
  float rough1 = noise2(g * 1.7) * 0.6 + noise2(g * 5.3) * 0.4;
  float broad = noise2(g * 0.11) * 0.6 + noise2(g * 0.31 + 7.0) * 0.4;
  vec4 w = texture2D(paint, g / (groundHalf * 2.0) + 0.5);
  float shade = w.a;
  // Worn, uneven borders instead of straight ones.
  vec3 k = smoothstep(vec3(0.18), vec3(0.82), w.rgb + (rough1 - 0.5) * 0.5 * (1.0 - abs(w.rgb * 2.0 - 1.0)));
  float steep = 1.0 - (vec4(normalize(vNormal), 0.0) * viewMatrix).y;
  k.r = max(k.r, smoothstep(0.16, 0.34, steep) * (1.0 - k.b));
  k.r = max(k.r, smoothstep(0.62, 0.86, broad + rough1 * 0.15) * 0.75 * (1.0 - k.g) * (1.0 - k.b));
  groundMix = vec4(k, 1.0);
  vec3 floor_ = mix(vec3(diffuseColor.g), diffuseColor.rgb, 0.42) * vec3(1.02, 1.0, 0.84) * groundTint;
  floor_ *= mix(0.72, 1.18, broad);
  // Moss and low growth between the needles.
  float moss = smoothstep(0.42, 0.7, noise2(g * 0.23 + 31.0) * 0.65 + rough1 * 0.35);
  floor_ = mix(floor_, floor_.g * vec3(0.62, 0.86, 0.3) * 1.35, moss * 0.75);
  vec3 soil = texture2D(soilMap, g / 3.1).rgb * vec3(0.94, 1.0, 1.02) * mix(0.75, 1.1, broad);
  vec3 gravel = texture2D(gravelMap, g / 2.6).rgb * mix(0.62, 0.95, broad);
  vec3 tar = texture2D(asphaltMap, g / 4.3).rgb * vec3(0.94, 1.02, 1.0) * mix(1.75, 2.15, broad);
  tar = mix(tar, tar * vec3(1.5, 1.36, 1.15), smoothstep(0.5, 0.8, rough1 * 0.4 + broad * 0.6) * 0.45);
  vec3 mixed = mix(floor_, soil, k.r);
  mixed = mix(mixed, gravel, k.g);
  mixed = mix(mixed, tar, k.b);
  float cover = snow * smoothstep(0.35, 0.6, 1.0 - steep * 2.0 + (rough1 - 0.5) * 0.5);
  mixed = mix(mixed, vec3(0.72, 0.77, 0.85) * mix(0.86, 1.0, rough1), cover * (1.0 - k.b * 0.45));
  diffuseColor.rgb = mixed * mix(1.0, shade, 0.85);
  puddle = wetness * smoothstep(0.6, 0.72, noise2(g * 0.42 + 3.0) * 0.7 + rough1 * 0.12 + 0.12) * max(k.b, k.g * 0.5) * (1.0 - cover);
  diffuseColor.rgb *= 1.0 - puddle * 0.45;
}
`;

export function createGround(
  terrain: Terrain,
  paint: GroundPaint,
  shelf: TextureShelf,
  shared: SharedUniforms,
  options: { detail: boolean; tint: Color },
) {
  const material = new MeshStandardMaterial({
    map: shelf.get("needles"),
    roughness: 0.95,
  });
  if (options.detail) {
    material.normalMap = shelf.get("needles_n", { data: true });
    material.normalScale = new Vector2(1.1, 1.1);
  }
  const normals = options.detail
    ? /* glsl */ `
{
  vec2 g = vWorld.xz;
  vec3 m = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
  m = mix(m, texture2D(soilNormal, g / 3.1).xyz * 2.0 - 1.0, groundMix.r);
  m = mix(m, texture2D(gravelNormal, g / 2.6).xyz * 2.0 - 1.0, groundMix.g);
  m = mix(m, texture2D(asphaltNormal, g / 4.3).xyz * 2.0 - 1.0, groundMix.b);
  m.xy *= 1.15 * (1.0 - puddle);
  vec3 up = (vec4(normalize(vNormal), 0.0) * viewMatrix).xyz;
  vec3 bent = normalize(up + vec3(m.x, 0.0, -m.y) * 0.9);
  normal = normalize((viewMatrix * vec4(bent, 0.0)).xyz);
}`
    : "";
  const uniforms: Record<string, { value: unknown }> = {
    paint: { value: paint.texture },
    soilMap: { value: shelf.get("soil") },
    gravelMap: { value: shelf.get("gravel") },
    asphaltMap: { value: shelf.get("asphalt") },
    groundHalf: { value: terrain.half },
    groundTint: { value: options.tint },
  };
  if (options.detail) {
    uniforms.soilNormal = { value: shelf.get("soil_n", { data: true }) };
    uniforms.gravelNormal = { value: shelf.get("gravel_n", { data: true }) };
    uniforms.asphaltNormal = { value: shelf.get("asphalt_n", { data: true }) };
  }
  dress(material, shared, {
    pars: GROUND_PARS,
    color: GROUND_COLOR,
    rough: "roughnessFactor = mix(mix(0.95, 0.78, groundMix.b), 0.06, puddle);",
    normal: normals,
    uniforms,
    key: `ground-${options.detail ? 1 : 0}`,
  });

  const group = new Group();
  const { size, heights, half } = terrain;
  const row = size + 1;
  const chunk = 34;
  const normalAt = (i: number, j: number) => {
    const at = (p: number, q: number) =>
      heights[
        Math.min(size, Math.max(0, q)) * row + Math.min(size, Math.max(0, p))
      ];
    const x = at(i - 1, j) - at(i + 1, j);
    const z = at(i, j - 1) - at(i, j + 1);
    const length = Math.hypot(x, TERRAIN_CELL * 2, z);
    return [x / length, (TERRAIN_CELL * 2) / length, z / length];
  };
  for (let cj = 0; cj < size; cj += chunk)
    for (let ci = 0; ci < size; ci += chunk) {
      const w = Math.min(chunk, size - ci);
      const h = Math.min(chunk, size - cj);
      const count = (w + 1) * (h + 1);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const index: number[] = [];
      for (let j = 0; j <= h; j += 1)
        for (let i = 0; i <= w; i += 1) {
          const at = j * (w + 1) + i;
          const x = (ci + i) * TERRAIN_CELL - half;
          const z = (cj + j) * TERRAIN_CELL - half;
          position.set([x, heights[(cj + j) * row + ci + i], z], at * 3);
          normal.set(normalAt(ci + i, cj + j), at * 3);
          uv.set([x / 3.4, -z / 3.4], at * 2);
          if (i === w || j === h || terrain.holes[(cj + j) * size + ci + i])
            continue;
          index.push(at, at + w + 1, at + 1, at + 1, at + w + 1, at + w + 2);
        }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(position, 3));
      geometry.setAttribute("normal", new BufferAttribute(normal, 3));
      geometry.setAttribute("uv", new BufferAttribute(uv, 2));
      geometry.setIndex(index);
      const mesh = new Mesh(geometry, material);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  group.add(createHills(terrain, shared, options.tint));
  return group;
}

/** Forested ridges around the playable square, so the world has no edge. */
function createHills(terrain: Terrain, shared: SharedUniforms, tint: Color) {
  const rings = [0, 14, 45, 110, 220, 380, 620];
  const sides = 128;
  const { half } = terrain;
  const position: number[] = [];
  const index: number[] = [];
  const ridge = (angle: number, k: number) =>
    Math.sin(angle * 3 + k) * 0.5 +
    Math.sin(angle * 7 + k * 2.3) * 0.3 +
    Math.sin(angle * 17 + k * 5.1) * 0.14 +
    Math.sin(angle * 41 + k) * 0.05;
  rings.forEach((out, r) => {
    for (let k = 0; k <= sides; k += 1) {
      const angle = (k / sides) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      // Starts on the square rim and turns into a circle further out.
      const square = (half - 1) / Math.max(Math.abs(dx), Math.abs(dz));
      const round = half * 1.15 + out;
      const mix = Math.min(1, r / 3);
      const distance =
        r === 0
          ? square
          : Math.max(square + out * 0.6, square * (1 - mix) + round * mix);
      const x = dx * distance;
      const z = dz * distance;
      const rim = terrain.heightAt(
        Math.min(half, Math.max(-half, x)),
        Math.min(half, Math.max(-half, z)),
      );
      const height =
        r === 0
          ? rim - 0.4
          : rim * Math.max(0, 1 - r * 0.25) +
            r * 9 +
            ridge(angle, r) * (6 + r * 9) +
            (r > 4 ? (r - 4) * 28 : 0);
      position.push(x, height, z);
      if (r === rings.length - 1 || k === sides) continue;
      const at = r * (sides + 1) + k;
      index.push(
        at,
        at + 1,
        at + sides + 1,
        at + 1,
        at + sides + 2,
        at + sides + 1,
      );
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3),
  );
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    color: new Color(0x27301d).multiply(tint),
    roughness: 1,
    side: 2,
  });
  dress(material, shared, {
    key: "hills",
    pars: "float hashH(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9, 78.2))) * 43758.5); }",
    color: `diffuseColor.rgb *= 0.55 + 0.8 * hashH(vWorld.xz * 0.35 + vWorld.y * 0.2);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.76), snow * 0.5);`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** River surface that follows the terrain's water area. */
export function createWater(level: LevelData, shared: SharedUniforms) {
  const { water, half } = level.terrain;
  if (!water) return null;
  const cell = 4;
  const count = Math.floor((half * 2) / cell);
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j < count; j += 1)
    for (let i = 0; i < count; i += 1) {
      const x = i * cell - half;
      const z = j * cell - half;
      const near = [0, cell].some((dx) =>
        [0, cell].some((dz) => water.inside(x + dx, z + dz)),
      );
      if (!near) continue;
      const base = position.length / 3;
      position.push(
        x,
        water.level,
        z,
        x + cell,
        water.level,
        z,
        x,
        water.level,
        z + cell,
        x + cell,
        water.level,
        z + cell,
      );
      index.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(position), 3),
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(
      new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setIndex(index);
  const material = new MeshStandardMaterial({
    color: 0x0c1512,
    roughness: 0.12,
    metalness: 0,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 0.75,
  });
  dress(material, shared, {
    key: "water",
    pars: `uniform float time;
float hashW(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noiseW(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashW(i), hashW(i + vec2(1, 0)), f.x), mix(hashW(i + vec2(0, 1)), hashW(i + vec2(1, 1)), f.x), f.y); }
float waves(vec2 p) { return noiseW(p * 0.9 + vec2(-time * 0.7, time * 0.12)) + 0.5 * noiseW(p * 2.3 + vec2(-time * 1.2, -time * 0.2)) + 0.25 * noiseW(p * 5.7 + vec2(-time * 1.7, time * 0.4)); }`,
    normal: `{
  float e = 0.12;
  float h = waves(vWorld.xz);
  vec3 bent = normalize(vec3((h - waves(vWorld.xz + vec2(e, 0.0))) * 0.55, 1.0, (h - waves(vWorld.xz + vec2(0.0, e))) * 0.55));
  normal = normalize((viewMatrix * vec4(bent, 0.0)).xyz);
}`,
  });
  // The normal chunk only runs with this define or a map, so it is added to the begin chunk.
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/** Grass and ferns in a square around the player. They move along with the player. */
export class Undergrowth {
  readonly group = new Group();
  private readonly meshes: Array<{ mesh: InstancedMesh; size: number }> = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private readonly matrix = new Matrix4();

  constructor(
    kinds: Array<{
      geometry: BufferGeometry;
      material: MeshStandardMaterial;
      size: number;
    }>,
    private readonly terrain: Terrain,
    private readonly paint: GroundPaint,
    private readonly blocked: (x: number, z: number, y: number) => boolean,
    private readonly reach: number,
    private readonly spacing: number,
    private readonly water?: { level: number },
  ) {
    const capacity = Math.ceil(((reach * 2) / spacing) ** 2);
    for (const kind of kinds) {
      const mesh = new InstancedMesh(kind.geometry, kind.material, capacity);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.meshes.push({ mesh, size: kind.size });
      this.group.add(mesh);
    }
  }

  update(x: number, z: number) {
    if (Math.hypot(x - this.lastX, z - this.lastZ) < 2.5) return;
    this.lastX = x;
    this.lastZ = z;
    const { spacing, reach, meshes, matrix } = this;
    const counts = meshes.map(() => 0);
    const hash = (i: number, j: number, k: number) => {
      const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const i0 = Math.floor((x - reach) / spacing);
    const i1 = Math.floor((x + reach) / spacing);
    const j0 = Math.floor((z - reach) / spacing);
    const j1 = Math.floor((z + reach) / spacing);
    for (let j = j0; j <= j1; j += 1)
      for (let i = i0; i <= i1; i += 1) {
        const px = (i + hash(i, j, 1)) * spacing;
        const pz = (j + hash(i, j, 2)) * spacing;
        const distance = Math.hypot(px - x, pz - z);
        if (distance > reach) continue;
        const patch = Math.sin(px * 0.19 + 2) * Math.cos(pz * 0.16) * 0.5 + 0.5;
        if (hash(i, j, 3) > this.paint.wild(px, pz) * (0.35 + patch * 0.65))
          continue;
        const y = this.terrain.heightAt(px, pz);
        if (this.water && y < this.water.level + 0.15) continue;
        if (this.terrain.slopeAt(px, pz) > 0.8 || this.blocked(px, pz, y))
          continue;
        const roll = hash(i, j, 4);
        const kind = Math.min(
          meshes.length - 1,
          Math.floor(roll * meshes.length),
        );
        // Shrinks towards the rim so that nothing pops in.
        const fade = Math.min(1, (reach - distance) / 5);
        const scale =
          meshes[kind].size *
          (0.7 + hash(i, j, 5) * 0.75) *
          (0.15 + 0.85 * fade);
        const angle = hash(i, j, 6) * Math.PI * 2;
        matrix.makeRotationY(angle);
        matrix.scale({
          x: scale,
          y: scale * (0.8 + hash(i, j, 7) * 0.4),
          z: scale,
        } as never);
        matrix.setPosition(px, y - 0.02, pz);
        meshes[kind].mesh.setMatrixAt(counts[kind], matrix);
        counts[kind] += 1;
      }
    meshes.forEach(({ mesh }, k) => {
      mesh.count = counts[k];
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}
