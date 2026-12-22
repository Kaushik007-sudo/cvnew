import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
  type Texture,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TrackDefinition, TrackEnvironment } from "../config";
import { SHOULDER_WIDTH } from "../simulation";
import { createPathPoint, samplePath, type TrackPath } from "../track-path";
import {
  createBarrierTexture,
  createCheckerTexture,
  createChevronTexture,
  createFacadeTextures,
  createKerbTexture,
  createRoadTexture,
  createSignTexture,
} from "./textures";

export type World = {
  scene: Scene;
  sun: DirectionalLight;
  /** Sky dome, kept centred on the camera. */
  sky: Mesh;
  update: (time: number) => void;
};

type Random = () => number;

function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Repeatable value noise in 0..1. */
function noise(x: number, z: number) {
  const hash = (ix: number, iz: number) => {
    const value = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const top = hash(ix, iz) + (hash(ix + 1, iz) - hash(ix, iz)) * ux;
  const bottom =
    hash(ix, iz + 1) + (hash(ix + 1, iz + 1) - hash(ix, iz + 1)) * ux;
  return top + (bottom - top) * uz;
}

export function createSky(environment: TrackEnvironment) {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new Color(environment.skyTop) },
      horizon: { value: new Color(environment.skyHorizon) },
      sunColor: { value: new Color(environment.sunColor) },
      sunDirection: {
        value: new Vector3(...environment.sunDirection).normalize(),
      },
      night: { value: environment.night ? 1 : 0 },
      stars: {
        value: environment.night && environment.weather === "none" ? 1 : 0,
      },
      clouds: { value: environment.weather === "none" ? 0.55 : 0.9 },
    },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        vec4 projected = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = projected.xyww;
      }`,
    fragmentShader: `
      uniform vec3 top; uniform vec3 horizon; uniform vec3 sunColor;
      uniform vec3 sunDirection; uniform float night; uniform float stars;
      uniform float clouds;
      varying vec3 vDirection;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
          mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float layered(vec2 p) {
        return noise(p) * 0.5 + noise(p * 2.1) * 0.27 + noise(p * 4.3) * 0.15 + noise(p * 8.7) * 0.08;
      }
      void main() {
        vec3 direction = normalize(vDirection);
        float height = max(direction.y, 0.0);
        vec3 color = mix(horizon, top, pow(smoothstep(0.0, 0.62, height), 0.62));
        float toSun = max(dot(direction, sunDirection), 0.0);
        color += sunColor * (pow(toSun, 900.0) * mix(6.0, 2.2, night)
          + pow(toSun, 24.0) * mix(0.3, 0.1, night) + pow(toSun, 5.0) * mix(0.16, 0.04, night));
        if (direction.y > 0.02) {
          vec2 plane = direction.xz / (direction.y + 0.12);
          float cover = smoothstep(0.48, 0.85, layered(plane * 1.4)) * clouds;
          cover *= smoothstep(0.02, 0.2, direction.y);
          vec3 cloudColor = mix(mix(vec3(1.0), sunColor, 0.35), horizon * 1.25, night);
          color = mix(color, cloudColor, cover * mix(0.7, 0.45, night));
          vec2 cell = floor(direction.xz / (direction.y + 0.4) * 170.0);
          float star = step(0.9965, hash(cell)) * stars * (1.0 - cover);
          color += vec3(star) * height * (0.5 + hash(cell + 9.0));
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(10, 32, 20), material);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

/** A ribbon following the track between two profile points (right, up). */
function buildRibbon(
  path: TrackPath,
  profile: Array<[number, number]>,
  options: {
    from?: number;
    to?: number;
    repeat: number;
    include?: (index: number) => boolean;
  },
) {
  const { from = 0, to = path.count, repeat, include } = options;
  const width = profile.length;
  const rows = to - from + 1;
  const positions = new Float32Array(rows * width * 3);
  const uvs = new Float32Array(rows * width * 2);
  const indices: number[] = [];
  // Whole repeats around a full lap, so the seam at the start line is hidden.
  const lapRepeats = Math.max(1, Math.round(path.length / repeat));

  for (let row = 0; row < rows; row += 1) {
    const i = (from + row) % path.count;
    const rightX = -path.tz[i];
    const rightZ = path.tx[i];
    for (let column = 0; column < width; column += 1) {
      const [right, up] = profile[column];
      const v = row * width + column;
      positions[v * 3] = path.x[i] + rightX * right;
      positions[v * 3 + 1] = path.y[i] + right * path.bank[i] + up;
      positions[v * 3 + 2] = path.z[i] + rightZ * right;
      uvs[v * 2] = column / (width - 1);
      uvs[v * 2 + 1] = ((from + row) / path.count) * lapRepeats;
    }
    if (row === rows - 1 || (include && !include(i))) continue;
    for (let column = 0; column < width - 1; column += 1) {
      const a = row * width + column;
      const c = a + width;
      indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

type Placement = {
  x: number;
  y: number;
  z: number;
  turn?: number;
  scale: number | [number, number, number];
  color?: number;
};

const placer = new Object3D();
const tint = new Color();

function scatter(
  scene: Scene,
  geometry: BufferGeometry,
  material: Material,
  placements: Placement[],
  shadow = false,
) {
  if (!placements.length) {
    geometry.dispose();
    material.dispose();
    return;
  }
  const mesh = new InstancedMesh(geometry, material, placements.length);
  placements.forEach((item, index) => {
    placer.position.set(item.x, item.y, item.z);
    placer.rotation.set(0, item.turn ?? 0, 0);
    if (typeof item.scale === "number") placer.scale.setScalar(item.scale);
    else placer.scale.set(...item.scale);
    placer.updateMatrix();
    mesh.setMatrixAt(index, placer.matrix);
    if (item.color !== undefined)
      mesh.setColorAt(index, tint.setHex(item.color));
  });
  mesh.castShadow = shadow;
  mesh.computeBoundingSphere();
  scene.add(mesh);
}

/** Merges coloured parts into one vertex-coloured geometry. */
function colouredParts(parts: Array<[BufferGeometry, number]>) {
  const ready = parts.map(([geometry, color]) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute("uv");
    const count = flat.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    tint.setHex(color);
    for (let i = 0; i < count; i += 1) tint.toArray(colors, i * 3);
    flat.setAttribute("color", new BufferAttribute(colors, 3));
    flat.computeVertexNormals();
    return flat;
  });
  const merged = mergeGeometries(ready);
  if (!merged) throw new Error("Scenery parts could not be merged");
  return merged;
}

export function buildWorld(
  path: TrackPath,
  track: TrackDefinition,
  glow: Texture,
): World {
  const environment = track.environment;
  const scene = new Scene();
  const random = createRandom(track.level * 7919 + 13);
  const point = createPathPoint();
  const edge = path.halfWidth + SHOULDER_WIDTH;
  const [accentA, accentB] = environment.accents;

  scene.fog = new Fog(
    environment.skyHorizon,
    environment.fogNear,
    environment.fogFar,
  );
  const sky = createSky(environment);
  scene.add(sky);
  scene.add(
    new HemisphereLight(
      environment.ambientSky,
      environment.ambientGround,
      environment.ambientIntensity,
    ),
  );
  const sun = new DirectionalLight(
    environment.sunColor,
    environment.sunIntensity,
  );
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0001;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  const inTunnel = (index: number) =>
    track.tunnels.some(
      ([from, to]) => index >= from * path.count && index <= to * path.count,
    );

  /** Coarse distance to the nearest road centre and that road's height. */
  const nearestRoad = (x: number, z: number) => {
    let distance = Infinity;
    let height = 0;
    for (let i = 0; i < path.count; i += 4) {
      const d = (path.x[i] - x) ** 2 + (path.z[i] - z) ** 2;
      if (d < distance) {
        distance = d;
        height = path.y[i];
      }
    }
    return { distance: Math.sqrt(distance), height };
  };
  const insideLoop = (x: number, z: number) => {
    let inside = false;
    for (let i = 0, j = path.count - 4; i < path.count; j = i, i += 4) {
      if (
        path.z[i] > z !== path.z[j] > z &&
        x <
          ((path.x[j] - path.x[i]) * (z - path.z[i])) /
            (path.z[j] - path.z[i] || 1e-6) +
            path.x[i]
      )
        inside = !inside;
    }
    return inside;
  };

  /** Ground height away from the road; flat next to it. */
  const groundHeight = (x: number, z: number) => {
    const { distance, height } = nearestRoad(x, z);
    const base = height - 1.3;
    const away = Math.max(0, distance - 34);
    const rough = noise(x / 60, z / 60) * 0.65 + noise(x / 23, z / 23) * 0.35;
    switch (environment.scenery) {
      case "canyon": {
        const wall = Math.min(1, away / 38);
        const step = Math.floor(wall * 4 + rough * 1.6) / 4;
        const terrace = step * Math.min(1, away / 12);
        return base + (terrace * 0.75 + wall * 0.25) * (24 + rough * 46);
      }
      case "alpine": {
        const rise = Math.min(1, away / 260);
        return base + away * 0.12 * rough + rise ** 1.3 * (60 + rough * 170);
      }
      case "coast": {
        if (!insideLoop(x, z)) return Math.max(-14, base - away * 0.42);
        return base + Math.min(1, away / 90) * rough * 42;
      }
      case "crown":
        return -60 + rough * 26;
      default:
        return base;
    }
  };

  // --- Road surface -------------------------------------------------------
  const roadTint =
    environment.scenery === "canyon" || environment.scenery === "coast"
      ? "warm"
      : environment.scenery === "alpine"
        ? "cold"
        : "dark";
  const road = new Mesh(
    buildRibbon(
      path,
      [
        [-path.halfWidth, 0],
        [-path.halfWidth / 2, 0.02],
        [0, 0.03],
        [path.halfWidth / 2, 0.02],
        [path.halfWidth, 0],
      ],
      { repeat: 24 },
    ),
    new MeshStandardMaterial({
      map: createRoadTexture(roadTint),
      roughness: environment.wet ? 0.16 : environment.night ? 0.62 : 0.88,
      metalness: environment.wet ? 0.35 : environment.night ? 0.12 : 0,
      envMapIntensity: environment.wet ? 1.5 : 0.7,
    }),
  );
  road.receiveShadow = true;
  scene.add(road);

  const plain = (color: number, options = {}) =>
    new MeshStandardMaterial({ color, roughness: 0.9, ...options });
  const kerb = new MeshStandardMaterial({
    map: createKerbTexture(accentA),
    roughness: 0.7,
  });
  const barrier = new MeshStandardMaterial({
    map: createBarrierTexture(environment.barrier, accentA),
    roughness: 0.75,
    side: DoubleSide,
  });
  const verge = plain(environment.verge);
  const lightStrip = new MeshBasicMaterial({
    color: accentB,
    side: DoubleSide,
  });
  const secondStrip = new MeshBasicMaterial({
    color: accentA,
    side: DoubleSide,
  });

  for (const side of [-1, 1]) {
    // Keep triangle winding facing up on both sides.
    const across = (a: number, b: number, up: number, upB = up) =>
      (side > 0
        ? [
            [a, up],
            [b, upB],
          ]
        : [
            [-b, upB],
            [-a, up],
          ]) as Array<[number, number]>;
    const ribbon = (
      profile: Array<[number, number]>,
      material: Material,
      repeat = 8,
      include?: (index: number) => boolean,
    ) => {
      const mesh = new Mesh(
        buildRibbon(path, profile, { repeat, include }),
        material,
      );
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    };

    ribbon(across(path.halfWidth, edge, 0.04, 0.07), kerb, 5);
    ribbon(
      side > 0
        ? [
            [edge, 0],
            [edge + 0.18, 0.95],
            [edge + 0.5, 0.95],
            [edge + 0.62, 0],
          ]
        : [
            [-edge - 0.62, 0],
            [-edge - 0.5, 0.95],
            [-edge - 0.18, 0.95],
            [-edge, 0],
          ],
      barrier,
      8,
    );
    if (environment.scenery === "crown") {
      // An elevated deck: solid sides instead of a verge.
      ribbon(across(edge + 0.6, edge + 1.2, 0.1), verge, 12);
      const skirt = ribbon(
        [
          [side * (edge + 1.2), 0.1],
          [side * (edge + 0.4), -3.2],
          [0, -3.8],
        ],
        plain(environment.verge, { side: DoubleSide }),
        12,
      );
      skirt.receiveShadow = false;
    } else {
      ribbon(across(edge + 0.6, edge + 11, 0.12, 0), verge, 12);
      ribbon(across(edge + 11, edge + 14, 0, -5), verge, 12);
    }
    if (environment.night)
      ribbon(
        [
          [side * (edge + 0.14), 0.98],
          [side * (edge + 0.14), 1.1],
        ],
        side > 0 ? lightStrip : secondStrip,
        8,
      );
  }

  buildTunnels(scene, path, track, edge);
  buildStartGate(scene, path, track, edge);
  buildCornerSigns(scene, path, environment, edge, inTunnel);
  buildLamps(scene, path, environment, edge, inTunnel, glow);
  buildBillboards(scene, path, environment, edge, inTunnel);

  // --- Terrain ------------------------------------------------------------
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < path.count; i += 1) {
    minX = Math.min(minX, path.x[i]);
    maxX = Math.max(maxX, path.x[i]);
    minZ = Math.min(minZ, path.z[i]);
    maxZ = Math.max(maxZ, path.z[i]);
  }
  const margin = environment.scenery === "city" ? 500 : 420;
  const centreX = (minX + maxX) / 2;
  const centreZ = (minZ + maxZ) / 2;
  const sizeX = maxX - minX + margin * 2;
  const sizeZ = maxZ - minZ + margin * 2;
  const flat = environment.scenery === "city";
  const cell = flat ? 24 : 11;
  const terrain = new PlaneGeometry(
    sizeX,
    sizeZ,
    Math.round(sizeX / cell),
    Math.round(sizeZ / cell),
  );
  terrain.rotateX(-Math.PI / 2);
  terrain.translate(centreX, 0, centreZ);
  const terrainPosition = terrain.getAttribute("position");
  const terrainColors = new Float32Array(terrainPosition.count * 3);
  const groundColor = new Color(environment.ground);
  const altColor = new Color(
    {
      city: environment.ground,
      coast: 0xe6cf9c,
      canyon: 0xe09a62,
      alpine: 0x6d7a86,
      crown: 0xd8a4c4,
    }[environment.scenery],
  );
  const mixed = new Color();
  for (let i = 0; i < terrainPosition.count; i += 1) {
    const x = terrainPosition.getX(i);
    const z = terrainPosition.getZ(i);
    const y = groundHeight(x, z);
    terrainPosition.setY(i, y);
    let blend = noise(x / 35, z / 35) * 0.35;
    if (environment.scenery === "coast") blend = y < 2.6 ? 1 : blend * 0.4;
    if (environment.scenery === "canyon")
      blend = (Math.sin(y * 0.42) * 0.5 + 0.5) * 0.7;
    if (environment.scenery === "alpine")
      blend = noise(x / 18, z / 18) > 0.58 && y > 45 ? 0.75 : blend * 0.25;
    mixed
      .copy(groundColor)
      .lerp(altColor, blend)
      .toArray(terrainColors, i * 3);
  }
  terrain.setAttribute("color", new BufferAttribute(terrainColors, 3));
  terrain.computeVertexNormals();
  const ground = new Mesh(
    terrain,
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: environment.wet ? 0.5 : 1,
      flatShading:
        environment.scenery === "canyon" || environment.scenery === "alpine",
    }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  /** Random spots at least `clear` metres from every part of the road. */
  const spots = (count: number, clear: number, reach: number) => {
    const found: Array<{ x: number; z: number; distance: number }> = [];
    for (let i = 0; i < count; i += 1) {
      samplePath(path, random() * path.length, point);
      const side = random() > 0.5 ? 1 : -1;
      const away = side * (clear + random() ** 1.6 * reach);
      const x = point.x - Math.cos(point.heading) * away;
      const z = point.z + Math.sin(point.heading) * away;
      const { distance } = nearestRoad(x, z);
      if (distance >= clear) found.push({ x, z, distance });
    }
    return found;
  };

  const updates: Array<(time: number) => void> = [];
  if (environment.scenery === "city")
    buildCity(scene, path, environment, random, nearestRoad, edge);
  if (environment.scenery === "coast") {
    const water = buildWater(centreX, centreZ);
    scene.add(water.mesh);
    updates.push(water.update);
    buildPalms(scene, spots(520, edge + 4, 90), groundHeight, random);
    buildVillas(scene, spots(150, 44, 110), groundHeight, random, insideLoop);
  }
  if (environment.scenery === "canyon")
    buildDesert(scene, spots(620, edge + 5, 70), groundHeight, random);
  if (environment.scenery === "alpine")
    buildPines(scene, spots(1300, edge + 5, 190), groundHeight, random);
  if (environment.scenery === "crown")
    buildSkylineTowers(scene, path, environment, random, nearestRoad, edge);

  return {
    scene,
    sun,
    sky,
    update(time) {
      updates.forEach((update) => update(time));
    },
  };
}

function buildTunnels(
  scene: Scene,
  path: TrackPath,
  track: TrackDefinition,
  edge: number,
) {
  for (const [start, end] of track.tunnels) {
    const from = Math.floor(start * path.count);
    const to = Math.floor(end * path.count);
    const profile: Array<[number, number]> = [];
    const outer: Array<[number, number]> = [];
    for (let i = 0; i <= 14; i += 1) {
      const angle = (i / 14) * Math.PI;
      const right = -Math.cos(angle);
      const up = Math.sin(angle) ** 0.7;
      profile.push([right * (edge + 0.7), up * 7.6]);
      outer.push([right * (edge + 2.6), up * 9.2 - 0.2]);
    }
    const shell = new MeshStandardMaterial({
      color: 0x5d6470,
      roughness: 0.8,
      side: DoubleSide,
    });
    scene.add(
      new Mesh(buildRibbon(path, profile, { from, to, repeat: 12 }), shell),
      new Mesh(buildRibbon(path, outer, { from, to, repeat: 12 }), shell),
    );
    for (const index of [from, to]) {
      const i = index % path.count;
      // Close the gap between the inner and outer shells at each mouth.
      const positions: number[] = [];
      const ring: number[] = [];
      profile.forEach((inner, column) => {
        for (const [right, up] of [inner, outer[column]])
          positions.push(
            path.x[i] - path.tz[i] * right,
            path.y[i] + right * path.bank[i] + up,
            path.z[i] + path.tx[i] * right,
          );
        if (column < profile.length - 1) {
          const a = column * 2;
          ring.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      });
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(positions), 3),
      );
      geometry.setIndex(ring);
      geometry.computeVertexNormals();
      scene.add(
        new Mesh(
          geometry,
          new MeshBasicMaterial({
            color: track.environment.accents[1],
            side: DoubleSide,
          }),
        ),
      );
    }
    const lights = new MeshBasicMaterial({ color: 0xfff0cf, side: DoubleSide });
    for (const right of [-4.2, 4.2])
      scene.add(
        new Mesh(
          buildRibbon(
            path,
            [
              [right - 0.25, 7],
              [right + 0.25, 7],
            ],
            { from, to, repeat: 12, include: (i) => i % 4 < 2 },
          ),
          lights,
        ),
      );
  }
}

/** Places an object upright on the road centre, facing oncoming cars. */
function standOnRoad(object: Object3D, path: TrackPath, distance: number) {
  const point = samplePath(path, distance, createPathPoint());
  object.position.set(point.x, point.y, point.z);
  object.rotation.y = point.heading + Math.PI;
}

function buildStartGate(
  scene: Scene,
  path: TrackPath,
  track: TrackDefinition,
  edge: number,
) {
  const gate = new Group();
  const frame = new MeshStandardMaterial({
    color: 0x15181f,
    metalness: 0.6,
    roughness: 0.4,
  });
  const width = edge * 2 + 2.4;
  for (const side of [-1, 1]) {
    const post = new Mesh(new BoxGeometry(0.9, 9, 0.9), frame);
    post.position.set((side * width) / 2, 4.5, 0);
    const strip = new Mesh(
      new BoxGeometry(0.14, 8.4, 0.1),
      new MeshBasicMaterial({ color: track.environment.accents[1] }),
    );
    strip.position.set((side * width) / 2, 4.4, 0.5);
    gate.add(post, strip);
  }
  const beam = new Mesh(new BoxGeometry(width + 0.9, 3.1, 0.8), frame);
  beam.position.y = 8.2;
  const sign = createSignTexture(
    ["VIOLET VELOCITY", `LEVEL ${track.level}  /  ${track.name.toUpperCase()}`],
    track.environment.accents[0],
  );
  const face = new Mesh(
    new PlaneGeometry(8.4, 3.1),
    new MeshBasicMaterial({ map: sign }),
  );
  face.position.set(0, 8.2, 0.42);
  gate.add(beam, face);
  standOnRoad(gate, path, 0);
  scene.add(gate);

  const checker = new Mesh(
    new PlaneGeometry(path.halfWidth * 2, 2.4),
    new MeshStandardMaterial({ map: createCheckerTexture(), roughness: 0.8 }),
  );
  checker.rotation.x = -Math.PI / 2;
  const line = new Group();
  line.add(checker);
  standOnRoad(line, path, 0);
  line.position.y += 0.06;
  scene.add(line);
}

function buildCornerSigns(
  scene: Scene,
  path: TrackPath,
  environment: TrackEnvironment,
  edge: number,
  inTunnel: (index: number) => boolean,
) {
  const point = createPathPoint();
  const right: Placement[] = [];
  const left: Placement[] = [];
  for (let i = 0; i < path.count; i += 5) {
    const curve = path.curvature[i];
    if (Math.abs(curve) < 1 / 110 || inTunnel(i)) continue;
    samplePath(path, i * path.spacing, point);
    const outside = -Math.sign(curve) * (edge + 1.1);
    (curve > 0 ? right : left).push({
      x: point.x - Math.cos(point.heading) * outside,
      y: point.y + outside * point.bank + 1.75,
      z: point.z + Math.sin(point.heading) * outside,
      // Angled towards approaching drivers.
      turn: point.heading + Math.PI + Math.sign(curve) * -0.75,
      scale: 1,
    });
  }
  for (const [placements, flip] of [
    [right, false],
    [left, true],
  ] as const) {
    const geometry = new PlaneGeometry(2.9, 1.35);
    if (flip) {
      const uv = geometry.getAttribute("uv");
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, 1 - uv.getX(i));
    }
    scatter(
      scene,
      geometry,
      new MeshBasicMaterial({
        map: createChevronTexture(environment.accents[2]),
        side: DoubleSide,
      }),
      placements,
    );
  }
}

function buildLamps(
  scene: Scene,
  path: TrackPath,
  environment: TrackEnvironment,
  edge: number,
  inTunnel: (index: number) => boolean,
  glow: Texture,
) {
  if (!environment.night && environment.scenery !== "coast") return;
  const point = createPathPoint();
  const poles: Placement[] = [];
  const pools: BufferGeometry[] = [];
  const halos: Placement[] = [];
  let side = 1;
  for (let distance = 20; distance < path.length - 10; distance += 42) {
    side = -side;
    samplePath(path, distance, point);
    if (inTunnel(Math.round(distance / path.spacing))) continue;
    const at = (away: number, up: number) => ({
      x: point.x - Math.cos(point.heading) * away * side,
      y: point.y + away * side * point.bank + up,
      z: point.z + Math.sin(point.heading) * away * side,
    });
    // The arm of the lamp points along local -x, towards the road.
    const turn = point.heading + (side > 0 ? Math.PI : 0);
    poles.push({ ...at(edge + 1.2, 0), turn, scale: 1 });
    // Wet asphalt mirrors the signs along both kerbs.
    if (environment.wet)
      for (const across of [edge - 3, 3 - edge])
        pools.push(
          buildLightPool(
            path,
            distance,
            across,
            6,
            30,
            environment.accents[across > 0 ? 0 : 1],
          ),
        );
    const color = [0xffd9a0, environment.accents[1]][
      environment.scenery === "crown" ? 1 : 0
    ];
    halos.push({ ...at(edge - 2.3, 8.3), scale: 1, color });
    pools.push(
      buildLightPool(path, distance, side * (edge - 5), 13, 24, color),
    );
  }
  const pole = new CylinderGeometry(0.09, 0.15, 8.6, 6);
  pole.translate(0, 4.3, 0);
  const arm = new BoxGeometry(3.6, 0.14, 0.18);
  arm.translate(1.7, 8.55, 0);
  scatter(
    scene,
    colouredParts([
      [pole, 0x4a4f5c],
      [arm, 0x4a4f5c],
    ]),
    new MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.5,
      roughness: 0.5,
    }),
    poles,
  );
  if (!environment.night) return;
  scatter(
    scene,
    new BoxGeometry(1.5, 0.12, 0.5),
    new MeshBasicMaterial({ color: 0xffffff }),
    halos,
  );
  const merged = mergeGeometries(pools);
  pools.forEach((pool) => pool.dispose());
  if (!merged) return;
  const lit = new Mesh(
    merged,
    new MeshBasicMaterial({
      map: glow,
      vertexColors: true,
      transparent: true,
      opacity: environment.wet ? 0.15 : 0.24,
      blending: AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  scene.add(lit);
}

/** A patch of light that follows the bends and banking of the road. */
function buildLightPool(
  path: TrackPath,
  distance: number,
  centre: number,
  width: number,
  length: number,
  color: number,
) {
  const rows = Math.max(2, Math.round(length / path.spacing));
  const from = Math.max(0, Math.round((distance - length / 2) / path.spacing));
  const low = Math.max(-path.halfWidth, centre - width / 2);
  const high = Math.min(path.halfWidth, centre + width / 2);
  const columns = 5;
  const profile = Array.from({ length: columns }, (_, i): [number, number] => {
    const right = low + ((high - low) * i) / (columns - 1);
    return [right, 0.05 + 0.03 * (1 - Math.abs(right) / path.halfWidth)];
  });
  const geometry = buildRibbon(path, profile, {
    from,
    to: from + rows,
    repeat: 1,
  });
  const uv = geometry.getAttribute("uv");
  const colors = new Float32Array(uv.count * 3);
  tint.setHex(color);
  for (let i = 0; i < uv.count; i += 1) {
    const right = profile[i % columns][0];
    uv.setXY(i, (right - centre) / width + 0.5, Math.floor(i / columns) / rows);
    tint.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  return geometry;
}

function buildBillboards(
  scene: Scene,
  path: TrackPath,
  environment: TrackEnvironment,
  edge: number,
  inTunnel: (index: number) => boolean,
) {
  const [a, b, c] = environment.accents;
  const signs = [
    createSignTexture(["VIOLET VELOCITY", "RULE THE ROAD"], a),
    createSignTexture(["VOLTRIX", "ENERGY FOR THE BRAVE"], b),
    createSignTexture(["SUBHA PRASAD", "SUBHAPRASAD.COM"], c),
    createSignTexture(["NIGHTGRIP", "TYRES THAT BITE"], a, false),
  ].map((map) => new MeshBasicMaterial({ map }));
  const frame = new MeshStandardMaterial({ color: 0x2a2e38, roughness: 0.6 });
  const panel = new PlaneGeometry(11, 4.1);
  const back = new BoxGeometry(11.4, 4.5, 0.3);
  const leg = new BoxGeometry(0.35, 6, 0.35);
  const count = Math.floor(path.length / 240);
  for (let i = 0; i < count; i += 1) {
    const distance = 150 + i * 240;
    const index = Math.round(distance / path.spacing) % path.count;
    if (inTunnel(index) || inTunnel((index + 12) % path.count)) continue;
    const board = new Group();
    const face = new Mesh(panel, signs[i % signs.length]);
    face.position.set(0, 7, 0.2);
    const rear = new Mesh(back, frame);
    rear.position.y = 7;
    board.add(face, rear);
    for (const x of [-4, 4]) {
      const post = new Mesh(leg, frame);
      post.position.set(x, 2.4, -0.1);
      board.add(post);
    }
    standOnRoad(board, path, distance);
    const side = i % 2 ? 1 : -1;
    const heading = board.rotation.y - Math.PI;
    const away = side * (edge + 8);
    board.position.x -= Math.cos(heading) * away;
    board.position.z += Math.sin(heading) * away;
    board.rotation.y += side * 0.35;
    scene.add(board);
  }
}

/** Box with window-sized UVs, so facades never stretch. */
function buildingGeometry(
  x: number,
  y: number,
  z: number,
  turn: number,
  width: number,
  height: number,
  depth: number,
  shade: Color,
) {
  const geometry = new BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute("uv");
  const normal = geometry.getAttribute("normal");
  const colors = new Float32Array(uv.count * 3);
  const shift = Math.floor(Math.abs(x * 3 + z)) % 8;
  for (let i = 0; i < uv.count; i += 1) {
    if (Math.abs(normal.getY(i)) > 0.5) {
      // Roof: a corner of the texture that is plain wall.
      uv.setXY(i, 0.004, 0.004);
    } else {
      const across = Math.abs(normal.getX(i)) > 0.5 ? depth : width;
      uv.setXY(
        i,
        (uv.getX(i) * Math.round(across / 3.4) + shift) / 8,
        (uv.getY(i) * Math.round(height / 3.6) + shift) / 8,
      );
    }
    shade.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
  geometry.applyMatrix4(
    new Matrix4().compose(
      new Vector3(x, y + height / 2, z),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn),
      new Vector3(1, 1, 1),
    ),
  );
  return geometry;
}

function facadeMaterial(environment: TrackEnvironment, litShare: number) {
  const warm = environment.wet
    ? ["#bfe9ff", "#fff1d0", "#2affc6"]
    : ["#ffd9a0", "#fff4dc", "#a8d4ff", "#ff9ecb"];
  const textures = createFacadeTextures(warm, litShare);
  return new MeshStandardMaterial({
    map: textures.wall,
    emissiveMap: textures.glow,
    emissive: 0xffffff,
    emissiveIntensity: 1.1,
    vertexColors: true,
    roughness: 0.55,
    metalness: 0.2,
  });
}

function buildCity(
  scene: Scene,
  path: TrackPath,
  environment: TrackEnvironment,
  random: Random,
  nearestRoad: (x: number, z: number) => { distance: number; height: number },
  edge: number,
) {
  const point = createPathPoint();
  const blocks: BufferGeometry[] = [];
  const neon: Placement[] = [];
  const beacons: Placement[] = [];
  const shade = new Color();

  const addTower = (
    x: number,
    z: number,
    y: number,
    turn: number,
    width: number,
    depth: number,
    height: number,
  ) => {
    shade.setHSL(0.58 + random() * 0.16, 0.18, 0.3 + random() * 0.3);
    blocks.push(buildingGeometry(x, y, z, turn, width, height, depth, shade));
    if (height > 55) {
      // Stepped crown on the tall ones.
      blocks.push(
        buildingGeometry(
          x,
          y + height,
          z,
          turn,
          width * 0.66,
          height * 0.22,
          depth * 0.66,
          shade,
        ),
      );
      beacons.push({ x, y: y + height * 1.22 + 1, z, scale: 0.9 });
    }
  };

  for (const side of [-1, 1]) {
    for (let distance = 0; distance < path.length; distance += 25) {
      samplePath(path, distance, point);
      const depth = 14 + random() * 10;
      const away = side * (edge + 13 + depth / 2 + random() * 4);
      const x = point.x - Math.cos(point.heading) * away;
      const z = point.z + Math.sin(point.heading) * away;
      if (nearestRoad(x, z).distance < edge + 12 + depth / 2) continue;
      const height = 14 + random() ** 2 * 62;
      addTower(
        x,
        z,
        point.y - 2,
        point.heading,
        15 + random() * 7,
        depth,
        height,
      );
      if (random() > 0.45) {
        const face = side * (edge + 12.4);
        neon.push({
          x: point.x - Math.cos(point.heading) * face,
          y: point.y + 5 + random() * 6,
          z: point.z + Math.sin(point.heading) * face,
          turn: point.heading,
          scale: random() > 0.5 ? [0.3, 0.5, 9] : [0.3, 7, 1.1],
          color: environment.accents[Math.floor(random() * 3)],
        });
      }
    }
  }
  for (let i = 0; i < 260; i += 1) {
    samplePath(path, random() * path.length, point);
    const away = (random() > 0.5 ? 1 : -1) * (75 + random() * 260);
    const x = point.x - Math.cos(point.heading) * away;
    const z = point.z + Math.sin(point.heading) * away;
    const { distance, height } = nearestRoad(x, z);
    if (distance < 58) continue;
    addTower(
      x,
      z,
      height - 2,
      random() * 3,
      20 + random() * 16,
      20 + random() * 16,
      40 + random() ** 1.5 * 150,
    );
  }

  const merged = mergeGeometries(blocks);
  blocks.forEach((block) => block.dispose());
  if (merged) scene.add(new Mesh(merged, facadeMaterial(environment, 0.42)));
  scatter(
    scene,
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial({ color: 0xffffff }),
    neon,
  );
  scatter(
    scene,
    new IcosahedronGeometry(1, 0),
    new MeshBasicMaterial({ color: 0xff2a2a }),
    beacons,
  );
}

function buildSkylineTowers(
  scene: Scene,
  path: TrackPath,
  environment: TrackEnvironment,
  random: Random,
  nearestRoad: (x: number, z: number) => { distance: number; height: number },
  edge: number,
) {
  const blocks: BufferGeometry[] = [];
  const spires: Placement[] = [];
  const pillars: Placement[] = [];
  const arches: Placement[] = [];
  const shade = new Color();
  const point = createPathPoint();
  for (let i = 0; i < 330; i += 1) {
    samplePath(path, random() * path.length, point);
    const away = (random() > 0.5 ? 1 : -1) * (34 + random() ** 1.5 * 330);
    const x = point.x - Math.cos(point.heading) * away;
    const z = point.z + Math.sin(point.heading) * away;
    const size = 16 + random() * 16;
    const { distance, height } = nearestRoad(x, z);
    if (distance < edge + 8 + size * 0.75) continue;
    const top = 62 + height + random() ** 2 * 95 - 12;
    shade.setHSL(0.72 + random() * 0.12, 0.25, 0.32 + random() * 0.25);
    const turn = random() * 3;
    blocks.push(buildingGeometry(x, -62, z, turn, size, top, size, shade));
    if (random() > 0.6)
      spires.push({ x, y: top - 62 + 9, z, scale: [1, 1, 1] });
  }
  for (let distance = 0; distance < path.length; distance += 60) {
    samplePath(path, distance, point);
    pillars.push({
      x: point.x,
      y: point.y - 53.5,
      z: point.z,
      turn: point.heading,
      scale: 1,
    });
    if (Math.floor(distance / 60) % 3 === 2 && distance < path.length - 90)
      arches.push({
        x: point.x,
        y: point.y,
        z: point.z,
        turn: point.heading,
        scale: 1,
      });
  }
  const merged = mergeGeometries(blocks);
  blocks.forEach((block) => block.dispose());
  if (merged) scene.add(new Mesh(merged, facadeMaterial(environment, 0.5)));
  scatter(
    scene,
    new ConeGeometry(1.4, 18, 6),
    new MeshBasicMaterial({ color: environment.accents[0] }),
    spires,
  );
  scatter(
    scene,
    new BoxGeometry(9, 100, 4),
    new MeshStandardMaterial({ color: environment.verge, roughness: 0.8 }),
    pillars,
  );
  // Glowing rings over the road.
  const ring = new BufferGeometry();
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 12; i += 1) {
    const from = (i / 12) * Math.PI;
    const angle = from + Math.PI / 24;
    const radius = edge + 1.4;
    const piece = new BoxGeometry((Math.PI * radius) / 12 + 0.2, 0.45, 0.6);
    piece.rotateZ(angle + Math.PI / 2);
    piece.translate(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius * 0.82,
      0,
    );
    parts.push(piece);
  }
  const mergedRing = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (mergedRing) ring.copy(mergedRing);
  scatter(
    scene,
    ring,
    new MeshBasicMaterial({ color: environment.accents[1] }),
    arches,
  );
}

function buildWater(x: number, z: number) {
  const material = new ShaderMaterial({
    fog: false,
    uniforms: {
      time: { value: 0 },
      deep: { value: new Color(0x0d5f86) },
      shine: { value: new Color(0xffc793) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float time; uniform vec3 deep; uniform vec3 shine;
      varying vec3 vWorld;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld);
        float far = distance(cameraPosition, vWorld);
        float fade = 1.0 / (1.0 + far * 0.004);
        vec2 p = vWorld.xz;
        vec3 normal = normalize(vec3(
          (sin(p.x * 0.21 + time * 1.3) + sin(p.y * 0.47 - time * 1.7 + p.x * 0.13)) * 0.09 * fade,
          1.0,
          (cos(p.y * 0.27 + time * 1.1) + cos(p.x * 0.39 + time * 1.5)) * 0.09 * fade));
        float edge = pow(1.0 - max(dot(view, normal), 0.0), 3.0);
        vec3 light = normalize(vec3(0.75, 0.32, 0.55));
        float glint = pow(max(dot(reflect(-light, normal), view), 0.0), 90.0);
        vec3 color = mix(deep, shine, clamp(edge * 0.6, 0.0, 0.6)) + shine * glint * 1.6;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geometry = new PlaneGeometry(7000, 7000);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, -1.2, z);
  return {
    mesh,
    update(time: number) {
      material.uniforms.time.value = time;
    },
  };
}

type Spot = { x: number; z: number; distance: number };
type HeightAt = (x: number, z: number) => number;

function buildPalms(
  scene: Scene,
  places: Spot[],
  heightAt: HeightAt,
  random: Random,
) {
  const parts: Array<[BufferGeometry, number]> = [];
  for (let i = 0; i < 4; i += 1) {
    const piece = new CylinderGeometry(
      0.17 - i * 0.02,
      0.21 - i * 0.02,
      2.1,
      6,
    );
    piece.translate(i * i * 0.04, 1 + i * 2, 0);
    parts.push([piece, 0x8a6b4a]);
  }
  for (let i = 0; i < 9; i += 1) {
    const leaf = new PlaneGeometry(3.6, 0.75, 4, 1);
    leaf.rotateX(-Math.PI / 2);
    leaf.translate(1.8, 0, 0);
    const position = leaf.getAttribute("position");
    for (let v = 0; v < position.count; v += 1) {
      const out = position.getX(v) / 3.6;
      position.setY(v, 0.5 * out - 1.7 * out * out);
      position.setZ(v, position.getZ(v) * (1 - out * 0.8));
    }
    leaf.rotateY((i / 9) * Math.PI * 2);
    leaf.translate(0.36, 8, 0);
    parts.push([leaf, i % 2 ? 0x3f8f3a : 0x2f7a36]);
  }
  const placements = places
    .map(({ x, z }) => ({ x, z, y: heightAt(x, z) }))
    .filter(({ y }) => y > 0)
    .map((place) => ({
      ...place,
      turn: random() * 6.28,
      scale: 0.8 + random() * 0.6,
    }));
  scatter(
    scene,
    colouredParts(parts),
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      side: DoubleSide,
    }),
    placements,
    true,
  );
}

function buildVillas(
  scene: Scene,
  places: Spot[],
  heightAt: HeightAt,
  random: Random,
  insideLoop: (x: number, z: number) => boolean,
) {
  const wall = new BoxGeometry(12, 7, 10);
  wall.translate(0, 2, 0);
  const upper = new BoxGeometry(8, 4, 8);
  upper.translate(-1.5, 7.4, 0);
  const roof = new BoxGeometry(9, 0.5, 9);
  roof.translate(-1.5, 9.6, 0);
  const windows = new BoxGeometry(12.1, 1.6, 7);
  windows.translate(0, 3, 0);
  const upperWindows = new BoxGeometry(8.1, 1.5, 6);
  upperWindows.translate(-1.5, 7.5, 0);
  scatter(
    scene,
    colouredParts([
      [wall, 0xf6efe2],
      [upper, 0xfaf5ea],
      [roof, 0xc96f4a],
      [windows, 0x35566b],
      [upperWindows, 0x35566b],
    ]),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    places
      .filter(({ x, z }) => insideLoop(x, z))
      .map(({ x, z }) => ({
        x,
        z,
        y: heightAt(x, z),
        turn: random() * 6.28,
        scale: 0.9 + random() * 0.6,
      })),
    true,
  );
}

function buildDesert(
  scene: Scene,
  places: Spot[],
  heightAt: HeightAt,
  random: Random,
) {
  const rocks: Placement[] = [];
  const cacti: Placement[] = [];
  const shrubs: Placement[] = [];
  for (const { x, z, distance } of places) {
    const y = heightAt(x, z);
    const turn = random() * 6.28;
    const pick = random();
    if (pick < 0.35) cacti.push({ x, y, z, turn, scale: 0.8 + random() * 0.8 });
    else if (pick < 0.68)
      shrubs.push({
        x,
        y: y + 0.2,
        z,
        turn,
        scale: [0.8 + random(), 0.5 + random() * 0.4, 0.8 + random()],
      });
    else {
      const size = distance > 30 ? 2 + random() * 5 : 0.7 + random() * 1.3;
      rocks.push({
        x,
        y: y - size * 0.25,
        z,
        turn,
        scale: [size, size * (0.6 + random() * 0.7), size],
        color: [0xb5552f, 0xc8703f, 0x9c4528][Math.floor(random() * 3)],
      });
    }
  }
  const trunk = new CylinderGeometry(0.3, 0.36, 4.4, 8);
  trunk.translate(0, 2.1, 0);
  const armLeft = new CylinderGeometry(0.2, 0.2, 1.7, 7);
  armLeft.translate(-0.95, 2.9, 0);
  const elbowLeft = new CylinderGeometry(0.18, 0.18, 1, 7);
  elbowLeft.rotateZ(Math.PI / 2);
  elbowLeft.translate(-0.5, 2.1, 0);
  const armRight = armLeft.clone();
  armRight.translate(1.9, -0.7, 0);
  const elbowRight = elbowLeft.clone();
  elbowRight.translate(1, -0.7, 0);
  const green = 0x4e7a3e;
  scatter(
    scene,
    colouredParts([
      [trunk, green],
      [armLeft, green],
      [elbowLeft, green],
      [armRight, green],
      [elbowRight, green],
    ]),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    cacti,
    true,
  );
  scatter(
    scene,
    new DodecahedronGeometry(1, 0),
    new MeshStandardMaterial({ roughness: 1, flatShading: true }),
    rocks,
    true,
  );
  scatter(
    scene,
    new IcosahedronGeometry(1, 0),
    new MeshStandardMaterial({
      color: 0x8a8a4a,
      roughness: 1,
      flatShading: true,
    }),
    shrubs,
  );
}

function buildPines(
  scene: Scene,
  places: Spot[],
  heightAt: HeightAt,
  random: Random,
) {
  const parts: Array<[BufferGeometry, number]> = [];
  const trunk = new CylinderGeometry(0.22, 0.32, 1.8, 6);
  trunk.translate(0, 0.7, 0);
  parts.push([trunk, 0x5a4332]);
  for (let i = 0; i < 4; i += 1) {
    const radius = 2.1 - i * 0.44;
    const leaves = new ConeGeometry(radius, 2.6, 8);
    leaves.translate(0, 2.3 + i * 1.45, 0);
    parts.push([leaves, 0x2c5546]);
    const snow = new ConeGeometry(radius * 0.72, 1.7, 8);
    snow.translate(0, 2.86 + i * 1.45, 0);
    parts.push([snow, 0xf3f8fc]);
  }
  scatter(
    scene,
    colouredParts(parts),
    new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      flatShading: true,
    }),
    places.map(({ x, z }) => ({
      x,
      z,
      y: heightAt(x, z) - 0.3,
      turn: random() * 6.28,
      scale: 0.8 + random() * 1.1,
    })),
    true,
  );
}

/** Frees every GPU resource owned by a scene. */
export function disposeScene(scene: Object3D, keep: Texture[]) {
  const materials = new Set<Material>();
  scene.traverse((object) => {
    const mesh = object as Mesh;
    mesh.geometry?.dispose();
    if (object instanceof InstancedMesh) object.dispose();
    if (mesh.material)
      (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(
        (material) => materials.add(material),
      );
  });
  materials.forEach((material) => {
    for (const value of Object.values(material)) {
      const texture = value as Texture | null;
      if (texture?.isTexture && !keep.includes(texture)) texture.dispose();
    }
    material.dispose();
  });
}
