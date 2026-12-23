import {
  BufferAttribute,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from "three";
import type { LevelData, RockSpot, TreeSpot } from "../level";
import type { Terrain } from "../world";
import { dress, type SharedUniforms, type TextureShelf } from "./looks";
import type { ModelPack } from "./pack";

export type NatureExtra = Record<TreeSpot["kind"], { height: number }>;

const KINDS: TreeSpot["kind"][] = ["pineA", "pineB", "firA", "firS"];
/** Half width of each tree in the far picture. */
const HALF_WIDTH = [5.2, 4.37, 3.33, 2.23];

const SWAY = /* glsl */ `
{
  vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float lift = max(0.0, position.y) * 0.05;
  float gust = sin(time * 0.9 + root.x * 0.13 + root.z * 0.09) + 0.5 * sin(time * 2.1 + root.z * 0.3);
  transformed.x += gust * lift * lift * 0.11;
  transformed.z += gust * lift * lift * 0.06;
  transformed += normal * sin(time * 2.7 + position.x * 3.0 + position.y * 2.0) * 0.012;
}`;

/** Full trees near the player and flat pictures of the same trees further out. */
export class Forest {
  readonly group = new Group();
  private readonly near: Array<{
    leaf: InstancedMesh;
    bark: InstancedMesh;
    spots: TreeSpot[];
  }> = [];
  private readonly matrices = new Map<TreeSpot, Matrix4>();
  private lastX = Infinity;
  private lastZ = Infinity;
  private readonly range = { value: 40 };

  constructor(
    level: LevelData,
    terrain: Terrain,
    pack: ModelPack<NatureExtra>,
    shelf: TextureShelf,
    shared: SharedUniforms,
    private readonly nearReach: number,
  ) {
    this.range.value = nearReach;
    const bark = dress(
      new MeshStandardMaterial({ map: shelf.get("bark"), roughness: 0.95 }),
      shared,
      {
        key: "bark",
        vertexPars: "uniform float time;",
        vertex: SWAY,
        color: "",
      },
    );
    // The bark repeats around and up the trunk.
    const up = new Vector3(0, 1, 0);
    for (const kind of KINDS) {
      const spots = level.trees.filter((tree) => tree.kind === kind);
      const leafMaterial = dress(
        new MeshStandardMaterial({
          map: shelf.get(kind.startsWith("pine") ? "bough_pine" : "bough_fir", {
            flip: false,
            clamp: true,
          }),
          alphaTest: 0.4,
          side: DoubleSide,
          vertexColors: true,
          roughness: 0.85,
          envMapIntensity: 0.8,
        }),
        shared,
        {
          leaves: true,
          key: "leaf",
          vertexPars: "uniform float time;",
          vertex: SWAY,
          color:
            "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.76, 0.84), snow * smoothstep(0.1, 0.7, (vec4(normalize(vNormal), 0.0) * viewMatrix).y) * 0.62);",
        },
      );
      const capacity = Math.max(1, Math.min(spots.length, 160));
      const barkGeometry = pack.geometry(`${kind}_bark`);
      const uv = barkGeometry.getAttribute("uv");
      const uvs = new Float32Array(uv.count * 2);
      for (let i = 0; i < uv.count; i += 1) {
        uvs[i * 2] = uv.getX(i) * 2;
        uvs[i * 2 + 1] = uv.getY(i) * 9;
      }
      barkGeometry.setAttribute("uv", new BufferAttribute(uvs, 2));
      const leaf = new InstancedMesh(
        pack.geometry(`${kind}_leaf`),
        leafMaterial,
        capacity,
      );
      const trunk = new InstancedMesh(barkGeometry, bark, capacity);
      for (const mesh of [leaf, trunk]) {
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.count = 0;
        this.group.add(mesh);
      }
      this.near.push({ leaf, bark: trunk, spots });
      for (const spot of spots) {
        const turn = new Quaternion().setFromAxisAngle(up, spot.yaw);
        this.matrices.set(
          spot,
          new Matrix4().compose(
            new Vector3(
              spot.x,
              terrain.heightAt(spot.x, spot.z) - 0.12,
              spot.z,
            ),
            turn,
            new Vector3(spot.scale, spot.scale, spot.scale),
          ),
        );
      }
    }
    this.group.add(
      this.createFar(level.trees, terrain, pack.extra, shelf, shared),
    );
  }

  private createFar(
    trees: TreeSpot[],
    terrain: Terrain,
    extra: NatureExtra,
    shelf: TextureShelf,
    shared: SharedUniforms,
  ) {
    const plane = new PlaneGeometry(1, 1);
    plane.translate(0, 0.5, 0);
    // A few more trees stand on the hills outside the playable square.
    const outside: Array<{
      kind: number;
      x: number;
      y: number;
      z: number;
      scale: number;
    }> = [];
    const { half } = terrain;
    for (let k = 0; k < 900; k += 1) {
      const angle = k * 2.399963;
      const distance = half * 1.02 + (k / 900) ** 1.4 * 190;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      const square = 1 / Math.max(Math.abs(dx), Math.abs(dz));
      const x = dx * Math.max(distance, half * square * 1.01);
      const z = dz * Math.max(distance, half * square * 1.01);
      const rim = terrain.heightAt(
        Math.min(half, Math.max(-half, x)),
        Math.min(half, Math.max(-half, z)),
      );
      const out = Math.hypot(x, z) - half * square;
      outside.push({
        kind: k % 3,
        x,
        y: rim + Math.min(26, out * 0.12) - 2.5,
        z,
        scale: 0.8 + ((k * 7) % 10) * 0.05,
      });
    }
    const all = [
      ...trees.map((tree) => ({
        kind: KINDS.indexOf(tree.kind),
        x: tree.x,
        y: terrain.heightAt(tree.x, tree.z) - 0.12,
        z: tree.z,
        scale: tree.scale,
      })),
      ...outside,
    ];
    const kinds = new Float32Array(all.length);
    const material = dress(
      new MeshStandardMaterial({
        map: shelf.get("impostor", { clamp: true }),
        alphaTest: 0.35,
        roughness: 0.9,
        envMapIntensity: 0.8,
      }),
      shared,
      {
        key: "impostor",
        leaves: true,
        uniforms: { nearRange: this.range },
        vertexPars:
          "attribute float kind; uniform float nearRange; varying float vTop;",
        vertex: /* glsl */ `
{
  vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 look = cameraPosition - root;
  float away = length(look.xz);
  look = normalize(vec3(look.x, 0.0, look.z));
  vec3 side = vec3(look.z, 0.0, -look.x);
  transformed = side * position.x + vec3(0.0, position.y, 0.0);
  if (away < nearRange) transformed *= 0.0;
  vTop = position.y;
  vMapUv = vec2((kind + clamp(uv.x, 0.012, 0.988)) * 0.25, uv.y * 0.995);
  vec3 round_ = normalize(side * position.x * 2.4 + look * 0.8 + vec3(0.0, 0.45, 0.0));
  vNormal = normalize((viewMatrix * vec4(round_, 0.0)).xyz);
}`,
        color: `diffuseColor.rgb *= mix(0.5, 1.12, vTop);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.76, 0.84), snow * 0.45);`,
        pars: "varying float vTop;",
      },
    );
    const mesh = new InstancedMesh(plane, material, all.length);
    const matrix = new Matrix4();
    all.forEach((tree, i) => {
      kinds[i] = tree.kind;
      const height = extra[KINDS[tree.kind]].height * tree.scale;
      matrix.makeScale(
        HALF_WIDTH[tree.kind] * 2 * tree.scale,
        height,
        HALF_WIDTH[tree.kind] * 2 * tree.scale,
      );
      matrix.setPosition(tree.x, tree.y, tree.z);
      mesh.setMatrixAt(i, matrix);
    });
    plane.setAttribute("kind", new InstancedBufferAttribute(kinds, 1));
    mesh.frustumCulled = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  update(x: number, z: number) {
    if (Math.hypot(x - this.lastX, z - this.lastZ) < 3) return;
    this.lastX = x;
    this.lastZ = z;
    // The overlap hides the switch from picture to full tree.
    const reach = this.nearReach + 4;
    for (const { leaf, bark, spots } of this.near) {
      let count = 0;
      for (const spot of spots) {
        if (
          Math.hypot(spot.x - x, spot.z - z) > reach ||
          count >= leaf.instanceMatrix.count
        )
          continue;
        const matrix = this.matrices.get(spot) as Matrix4;
        leaf.setMatrixAt(count, matrix);
        bark.setMatrixAt(count, matrix);
        count += 1;
      }
      leaf.count = count;
      bark.count = count;
      leaf.instanceMatrix.needsUpdate = true;
      bark.instanceMatrix.needsUpdate = true;
    }
  }
}

export function createRocks(
  level: LevelData,
  terrain: Terrain,
  pack: ModelPack<NatureExtra>,
  shelf: TextureShelf,
  shared: SharedUniforms,
  detail: boolean,
) {
  const group = new Group();
  const make = (map: string) => {
    const material = new MeshStandardMaterial({
      map: shelf.get(map, { flip: false }),
      roughness: 0.92,
    });
    if (map === "rock" && detail)
      material.normalMap = shelf.get("rock_n", { data: true, flip: false });
    return dress(material, shared, {
      key: map === "rock" ? "rock" : "log",
      color: `{
  float up = smoothstep(0.45, 0.9, (vec4(normalize(vNormal), 0.0) * viewMatrix).y);
  diffuseColor.rgb = mix(diffuseColor.rgb${map === "rock" ? " * vec3(1.35, 1.5, 1.75)" : ""}, vec3(0.075, 0.095, 0.03), up * ${map === "rock" ? "0.45" : "0.3"});
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.76, 0.84), snow * up);
}`,
    });
  };
  const materials = {
    rock: make("rock"),
    log: make("log"),
    stump: make("stump"),
  };
  const up = new Vector3(0, 1, 0);
  for (const kind of [
    "rockA",
    "rockB",
    "rockC",
    "log",
    "stump",
  ] as RockSpot["kind"][]) {
    const spots = level.rocks.filter((rock) => rock.kind === kind);
    if (!spots.length) continue;
    const mesh = new InstancedMesh(
      pack.geometry(kind),
      kind === "log"
        ? materials.log
        : kind === "stump"
          ? materials.stump
          : materials.rock,
      spots.length,
    );
    spots.forEach((spot, i) => {
      mesh.setMatrixAt(
        i,
        new Matrix4().compose(
          new Vector3(
            spot.x,
            terrain.heightAt(spot.x, spot.z) - 0.06 * Math.min(3, spot.scale),
            spot.z,
          ),
          new Quaternion().setFromAxisAngle(up, spot.yaw),
          new Vector3(spot.scale, spot.scale, spot.scale),
        ),
      );
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

export function undergrowthMaterials(
  shelf: TextureShelf,
  shared: SharedUniforms,
  tint: Color,
) {
  const make = (map: string, color: number, gain: number) =>
    dress(
      new MeshStandardMaterial({
        map: shelf.get(map, { flip: false, clamp: true }),
        color: new Color(color).multiply(tint).multiplyScalar(gain),
        alphaTest: 0.35,
        side: DoubleSide,
        roughness: 0.9,
        envMapIntensity: 0.8,
      }),
      shared,
      {
        leaves: true,
        key: "grass",
        vertexPars: "uniform float time; varying float vTip;",
        pars: "varying float vTip;",
        vertex: /* glsl */ `
{
  vec3 root = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float bend = clamp(position.y * 1.6, 0.0, 1.0);
  transformed.x += sin(time * 1.6 + root.x * 0.7 + root.z * 0.5) * 0.05 * bend;
  vTip = bend;
  vNormal = normalize((viewMatrix * vec4(normal.x * 0.4, 1.0, normal.z * 0.4, 0.0)).xyz);
}`,
        color: `diffuseColor.rgb *= mix(0.42, 1.15, vTip);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.76, 0.84), snow * vTip * 0.7);`,
      },
    );
  return {
    grass: make("grass", 0xffffff, 1.7),
    fern: make("fern", 0xffffff, 2.6),
  };
}
