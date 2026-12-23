import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  PointLight,
  Quaternion,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { Vec3 } from "../level";
import type { Environment } from "../state";
import type { SurfaceKind } from "../world";
import { FOG_GLSL, type SharedUniforms } from "./looks";

const random = Math.random;
const spread = (size: number) => (random() - 0.5) * 2 * size;

function draw(
  size: number,
  paint: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d") as CanvasRenderingContext2D);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Soft smoke with lumps, four different puffs in one picture. */
function smokeTexture() {
  return draw(256, (context) => {
    for (let cell = 0; cell < 4; cell += 1) {
      const cx = 64 + (cell % 2) * 128;
      const cy = 64 + Math.floor(cell / 2) * 128;
      for (let k = 0; k < 46; k += 1) {
        const angle = random() * 6.28;
        const distance = random() ** 0.7 * 34;
        const r = 10 + random() * 18;
        const x = cx + Math.cos(angle) * distance;
        const y = cy + Math.sin(angle) * distance;
        const gradient = context.createRadialGradient(x, y, 0, x, y, r);
        const shade = 150 + random() * 105;
        gradient.addColorStop(0, `rgba(${shade},${shade},${shade},0.17)`);
        gradient.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
        context.fillStyle = gradient;
        context.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
  });
}

/** Bullet marks: concrete, metal, wood, and glass. */
function markTexture() {
  return draw(256, (context) => {
    const mark = (cell: number, paint: () => void) => {
      context.save();
      context.translate(64 + (cell % 2) * 128, 64 + Math.floor(cell / 2) * 128);
      paint();
      context.restore();
    };
    const blob = (r: number, inner: string, outer: string) => {
      const gradient = context.createRadialGradient(0, 0, 0, 0, 0, r);
      gradient.addColorStop(0, inner);
      gradient.addColorStop(1, outer);
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(0, 0, r, 0, 7);
      context.fill();
    };
    mark(0, () => {
      blob(52, "rgba(205,200,188,0.85)", "rgba(200,196,184,0)");
      context.fillStyle = "rgba(120,114,102,0.9)";
      context.beginPath();
      for (let k = 0; k < 18; k += 1) {
        const r = 17 + random() * 13;
        const a = (k / 18) * 6.28;
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      context.fill();
      blob(13, "rgba(20,18,16,1)", "rgba(40,36,32,0.2)");
    });
    mark(1, () => {
      blob(34, "rgba(170,172,170,0.9)", "rgba(120,120,120,0)");
      blob(15, "rgba(8,8,8,1)", "rgba(20,20,20,0.9)");
      context.strokeStyle = "rgba(220,220,215,0.8)";
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(0, 0, 17, 0, 7);
      context.stroke();
    });
    mark(2, () => {
      context.strokeStyle = "rgba(214,186,140,0.9)";
      context.lineWidth = 3;
      for (let k = 0; k < 9; k += 1) {
        const y = spread(12);
        context.beginPath();
        context.moveTo(-14 - random() * 24, y + spread(3));
        context.lineTo(14 + random() * 24, y + spread(3));
        context.stroke();
      }
      blob(13, "rgba(16,10,6,1)", "rgba(50,34,20,0.5)");
    });
    mark(3, () => {
      blob(58, "rgba(6,6,5,0.95)", "rgba(12,11,10,0)");
    });
  });
}

type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  age: number;
  size: number;
  grow: number;
  r: number;
  g: number;
  b: number;
  a: number;
  turn: number;
  spin: number;
  cell: number;
  gravity: number;
  drag: number;
  glow: number;
};

const PARTICLE_VERTEX = /* glsl */ `
attribute vec3 place;
attribute vec4 tint;
attribute vec4 look;
varying vec2 vUv2;
varying vec4 vTint;
varying float vGlow;
varying vec3 vWorld;
void main() {
  float c = cos(look.y);
  float s = sin(look.y);
  vec2 corner = mat2(c, -s, s, c) * position.xy * look.x;
  vec4 view = viewMatrix * vec4(place, 1.0);
  view.xy += corner;
  gl_Position = projectionMatrix * view;
  vUv2 = (uv + vec2(mod(look.z, 2.0), floor(look.z * 0.5))) * 0.5;
  vTint = tint;
  vGlow = look.w;
  vWorld = place;
}`;
const PARTICLE_FRAGMENT = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv2;
varying vec4 vTint;
varying float vGlow;
varying vec3 vWorld;
${FOG_GLSL}
void main() {
  vec4 color = texture2D(map, vUv2);
  // Fire is brighter in the lumps and dark orange between them.
  color.rgb = vGlow > 0.0 ? vTint.rgb * vGlow * (0.25 + 5.0 * pow(color.r, 3.0)) : color.rgb * vTint.rgb;
  color.a *= vTint.a;
  if (color.a < 0.004) discard;
  if (vGlow <= 0.0) color.rgb = applyHaze(color.rgb, vWorld);
  gl_FragColor = color;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const PUFFS = 720;
const SPARKS = 260;
const MARKS = 180;
const SHELLS = 60;
const CHUNKS = 150;
const TRACERS = 48;

type Loose = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  floor: number;
  turn: Quaternion;
  spin: Vector3;
  size: number;
};

/** Smoke, sparks, bullet marks, shells, tracers, and blast light. All of it is reused, never created while playing. */
export class Effects {
  readonly group = new Group();
  private readonly puffs: Particle[] = [];
  private readonly puffMesh: Mesh;
  private readonly puffAttributes: {
    place: InstancedBufferAttribute;
    tint: InstancedBufferAttribute;
    look: InstancedBufferAttribute;
  };
  private readonly sparks: Array<
    Vec3 & {
      vx: number;
      vy: number;
      vz: number;
      life: number;
      age: number;
      heat: number;
    }
  > = [];
  private readonly sparkLines: LineSegments;
  private readonly marks: InstancedMesh;
  private markAt = 0;
  private readonly markOwners: Array<string | undefined> = [];
  private readonly shells: InstancedMesh;
  private readonly shellList: Loose[] = [];
  private readonly chunks: InstancedMesh;
  private readonly chunkList: Loose[] = [];
  private readonly tracers: InstancedMesh;
  private readonly tracerList: Array<{
    from: Vector3;
    to: Vector3;
    age: number;
  }> = [];
  readonly flash = new PointLight(0xffb468, 0, 22, 1.6);
  private flashFor = 0;
  private flashPower = 0;
  private readonly ambientTint: Color;
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();

  constructor(shared: SharedUniforms, env: Environment) {
    const light = 0.25 + env.daylight * 0.75;
    this.ambientTint = new Color(env.fog.color)
      .lerp(new Color(0xffffff), 0.35)
      .multiplyScalar(light);
    const quad = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute("position", quad.getAttribute("position"));
    geometry.setAttribute("uv", quad.getAttribute("uv"));
    const make = (size: number) => {
      const attribute = new InstancedBufferAttribute(
        new Float32Array(PUFFS * size),
        size,
      );
      attribute.setUsage(DynamicDrawUsage);
      return attribute;
    };
    this.puffAttributes = { place: make(3), tint: make(4), look: make(4) };
    geometry.setAttribute("place", this.puffAttributes.place);
    geometry.setAttribute("tint", this.puffAttributes.tint);
    geometry.setAttribute("look", this.puffAttributes.look);
    geometry.instanceCount = 0;
    this.puffMesh = new Mesh(
      geometry,
      new ShaderMaterial({
        vertexShader: PARTICLE_VERTEX,
        fragmentShader: PARTICLE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
        uniforms: {
          map: { value: smokeTexture() },
          fogTint: shared.fogTint,
          fogSun: shared.fogSun,
          fogDensity: shared.fogDensity,
          sunDirection: shared.sunDirection,
        },
      }),
    );
    this.puffMesh.frustumCulled = false;
    this.puffMesh.renderOrder = 5;

    const line = new BufferGeometry();
    line.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(SPARKS * 6), 3).setUsage(
        DynamicDrawUsage,
      ),
    );
    line.setAttribute(
      "color",
      new BufferAttribute(new Float32Array(SPARKS * 6), 3).setUsage(
        DynamicDrawUsage,
      ),
    );
    this.sparkLines = new LineSegments(
      line,
      new MeshBasicMaterial({
        vertexColors: true,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }) as never,
    );
    this.sparkLines.frustumCulled = false;
    line.setDrawRange(0, 0);

    const markGeometry = new PlaneGeometry(1, 1);
    markGeometry.setAttribute(
      "cell",
      new InstancedBufferAttribute(new Float32Array(MARKS), 1),
    );
    const markMaterial = new MeshStandardMaterial({
      map: markTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      roughness: 0.95,
    });
    markMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "attribute float cell;\nvoid main() {")
        .replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\nvMapUv = (uv + vec2(mod(cell, 2.0), 1.0 - floor(cell * 0.5))) * 0.5;",
        );
    };
    this.marks = new InstancedMesh(markGeometry, markMaterial, MARKS);
    this.marks.frustumCulled = false;
    this.marks.count = 0;
    this.marks.renderOrder = 1;
    this.marks.receiveShadow = true;

    const brass = new CylinderGeometry(0.0055, 0.0055, 0.034, 8);
    this.shells = new InstancedMesh(
      brass,
      new MeshStandardMaterial({
        color: 0xb98f45,
        roughness: 0.3,
        metalness: 0.9,
      }),
      SHELLS,
    );
    this.chunks = new InstancedMesh(
      new BoxGeometry(1, 0.55, 0.8),
      new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
      CHUNKS,
    );
    this.chunks.instanceColor = new InstancedBufferAttribute(
      new Float32Array(CHUNKS * 3),
      3,
    );
    this.tracers = new InstancedMesh(
      new BoxGeometry(1, 1, 1),
      new MeshBasicMaterial({
        color: new Color(5, 3.4, 1.7),
        transparent: true,
        opacity: 0.75,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
      TRACERS,
    );
    for (const mesh of [this.shells, this.chunks, this.tracers]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    }
    this.flash.layers.enable(1);
    this.group.add(
      this.puffMesh,
      this.sparkLines,
      this.marks,
      this.shells,
      this.chunks,
      this.tracers,
      this.flash,
    );
  }

  private puff(part: Partial<Particle> & Vec3) {
    if (this.puffs.length >= PUFFS) this.puffs.shift();
    this.puffs.push({
      vx: 0,
      vy: 0,
      vz: 0,
      life: 1,
      age: 0,
      size: 0.3,
      grow: 0.6,
      r: 1,
      g: 1,
      b: 1,
      a: 0.5,
      turn: random() * 6.28,
      spin: spread(0.7),
      cell: Math.floor(random() * 4),
      gravity: 0,
      drag: 1.6,
      glow: 0,
      ...part,
    });
  }

  private spark(
    at: Vec3,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    heat = 1,
  ) {
    if (this.sparks.length >= SPARKS) this.sparks.shift();
    this.sparks.push({
      x: at.x,
      y: at.y,
      z: at.z,
      vx,
      vy,
      vz,
      life,
      age: 0,
      heat,
    });
  }

  light(at: Vec3, power: number, time: number) {
    if (this.flashFor > 0 && power < this.flash.intensity) return;
    this.flash.position.set(at.x, at.y, at.z);
    this.flashPower = power;
    this.flashFor = time;
  }

  muzzle(at: Vec3, dir: Vec3, size: number, own: boolean) {
    if (size > 0.4)
      this.light(
        {
          x: at.x + dir.x * 0.3,
          y: at.y + dir.y * 0.3 + 0.05,
          z: at.z + dir.z * 0.3,
        },
        18 * size,
        0.05,
      );
    const tint = this.ambientTint;
    for (let k = 0; k < (own ? 2 : 1); k += 1)
      this.puff({
        x: at.x + dir.x * 0.1,
        y: at.y + dir.y * 0.1,
        z: at.z + dir.z * 0.1,
        vx: dir.x * (1.6 + random()) + spread(0.2),
        vy: dir.y * 1.5 + 0.25,
        vz: dir.z * (1.6 + random()) + spread(0.2),
        life: 0.5 + random() * 0.5,
        size: 0.06,
        grow: 0.5,
        r: tint.r * 0.8,
        g: tint.g * 0.8,
        b: tint.b * 0.8,
        a: own ? 0.13 : 0.22,
        drag: 3.2,
      });
    if (own) return;
    for (let k = 0; k < 3; k += 1)
      this.puff({
        x: at.x + dir.x * (0.05 + k * 0.12),
        y: at.y + dir.y * (0.05 + k * 0.12),
        z: at.z + dir.z * (0.05 + k * 0.12),
        life: 0.05,
        size: (0.34 - k * 0.07) * size,
        grow: 0,
        r: 1,
        g: 0.6,
        b: 0.25,
        a: 1,
        glow: 1,
      });
  }

  impact(at: Vec3, normal: Vec3, surface: SurfaceKind, owner?: string) {
    const tint = this.ambientTint;
    const out = (k: number) => ({
      vx: normal.x * k + spread(0.7),
      vy: normal.y * k + spread(0.5) + 0.4,
      vz: normal.z * k + spread(0.7),
    });
    const metal = surface === "metal" || surface === "corrugated";
    const base: Record<string, [number, number, number]> = {
      wood: [0.5, 0.36, 0.2],
      ground: [0.26, 0.2, 0.13],
      gravel: [0.45, 0.42, 0.37],
      brick: [0.5, 0.3, 0.22],
      water: [0.7, 0.76, 0.8],
      sandbag: [0.5, 0.45, 0.32],
    };
    const [r, g, b] = base[surface] ?? [0.62, 0.6, 0.56];
    const place = {
      x: at.x + normal.x * 0.03,
      y: at.y + normal.y * 0.03,
      z: at.z + normal.z * 0.03,
    };
    if (metal)
      for (let k = 0; k < 9; k += 1)
        this.spark(
          place,
          normal.x * 3 + spread(3.4),
          normal.y * 3 + spread(3) + 1,
          normal.z * 3 + spread(3.4),
          0.12 + random() * 0.28,
        );
    for (let k = 0; k < (metal ? 2 : 5); k += 1)
      this.puff({
        ...place,
        ...out(1.5 + random() * 1.6),
        life: 0.4 + random() * 0.55,
        size: 0.08 + random() * 0.07,
        grow: 0.8,
        r: r * tint.r * 1.3,
        g: g * tint.g * 1.3,
        b: b * tint.b * 1.3,
        a: metal ? 0.25 : 0.5,
        drag: 4,
      });
    if (!metal && surface !== "water")
      for (let k = 0; k < 4; k += 1)
        this.chunk(
          place,
          [r, g, b],
          0.008 + random() * 0.014,
          normal.x * 2 + spread(1.5),
          normal.y * 2 + 1.6 + random(),
          normal.z * 2 + spread(1.5),
          at.y - 2.5,
        );
    if (surface === "ground" || surface === "water" || surface === "gravel")
      return;
    this.mark(
      at,
      normal,
      metal ? 1 : surface === "wood" ? 2 : 0,
      metal ? 0.045 : 0.1,
      owner,
    );
  }

  private mark(
    at: Vec3,
    normal: Vec3,
    cell: number,
    size: number,
    owner?: string,
  ) {
    const index = this.markAt % MARKS;
    this.markAt += 1;
    this.marks.count = Math.min(MARKS, this.markAt);
    this.turn.setFromUnitVectors(
      this.spot.set(0, 0, 1),
      this.size.set(normal.x, normal.y, normal.z),
    );
    this.turn.multiply(
      new Quaternion().setFromAxisAngle(this.spot, random() * 6.28),
    );
    this.matrix.compose(
      new Vector3(
        at.x + normal.x * 0.004,
        at.y + normal.y * 0.004,
        at.z + normal.z * 0.004,
      ),
      this.turn,
      this.size.setScalar(size),
    );
    this.marks.setMatrixAt(index, this.matrix);
    this.marks.instanceMatrix.needsUpdate = true;
    const cells = this.marks.geometry.getAttribute("cell");
    cells.setX(index, cell);
    cells.needsUpdate = true;
    this.markOwners[index] = owner;
  }

  /** Marks vanish together with the thing they were on. */
  clearMarks(owner: string) {
    this.markOwners.forEach((name, index) => {
      if (name !== owner) return;
      this.matrix.makeScale(0, 0, 0);
      this.marks.setMatrixAt(index, this.matrix);
      this.marks.instanceMatrix.needsUpdate = true;
    });
  }

  blood(at: Vec3, dir: Vec3) {
    for (let k = 0; k < 4; k += 1)
      this.puff({
        x: at.x,
        y: at.y,
        z: at.z,
        vx: dir.x * (0.6 + random() * 1.6) + spread(0.5),
        vy: spread(0.5) + 0.2,
        vz: dir.z * (0.6 + random() * 1.6) + spread(0.5),
        life: 0.25 + random() * 0.25,
        size: 0.07,
        grow: 0.7,
        r: 0.22,
        g: 0.012,
        b: 0.01,
        a: 0.5,
        drag: 5,
        gravity: 2,
      });
  }

  explosion(at: Vec3, size: number) {
    const tint = this.ambientTint;
    this.light({ x: at.x, y: at.y + 1.2, z: at.z }, 420 * size, 0.5);
    for (let k = 0; k < 20; k += 1)
      this.puff({
        x: at.x + spread(0.5) * size,
        y: at.y + 0.5 + random() * size,
        z: at.z + spread(0.5) * size,
        vx: spread(5) * size,
        vy: 1 + random() * 5 * size,
        vz: spread(5) * size,
        life: 0.4 + random() * 0.55,
        size: 1.1 * size,
        grow: 3.4 * size,
        r: 1,
        g: 0.17 + random() * 0.16,
        b: 0.02,
        a: 0.7,
        glow: 1,
        drag: 5,
      });
    for (let k = 0; k < 26; k += 1) {
      const dark = 0.06 + random() * 0.14;
      this.puff({
        x: at.x + spread(0.8) * size,
        y: at.y + 0.4 + random() * 1.4 * size,
        z: at.z + spread(0.8) * size,
        vx: spread(3.4) * size,
        vy: 0.8 + random() * 3.2 * size,
        vz: spread(3.4) * size,
        life: 1.8 + random() * 2.8,
        size: 1.3 * size,
        grow: 1.9 * size,
        r: dark * tint.r * 1.6,
        g: dark * tint.g * 1.5,
        b: dark * tint.b * 1.4,
        a: 0.62,
        drag: 2.2,
        gravity: -0.35,
        spin: spread(0.4),
      });
    }
    for (let k = 0; k < 10; k += 1) {
      const angle = (k / 10) * 6.28;
      this.puff({
        x: at.x,
        y: at.y + 0.2,
        z: at.z,
        vx: Math.cos(angle) * 8 * size,
        vy: 0.4,
        vz: Math.sin(angle) * 8 * size,
        life: 0.8 + random() * 0.6,
        size: 0.6 * size,
        grow: 1.8 * size,
        r: 0.42 * tint.r,
        g: 0.37 * tint.g,
        b: 0.3 * tint.b,
        a: 0.4,
        drag: 4,
      });
    }
    for (let k = 0; k < 40; k += 1)
      this.spark(
        at,
        spread(13) * size,
        random() * 12 * size,
        spread(13) * size,
        0.4 + random() * 0.8,
        1.2,
      );
    for (let k = 0; k < 30; k += 1)
      this.chunk(
        { x: at.x, y: at.y + 0.3, z: at.z },
        [0.2, 0.17, 0.14],
        0.03 + random() * 0.09,
        spread(8) * size,
        3 + random() * 8 * size,
        spread(8) * size,
        at.y,
      );
    this.mark(
      { x: at.x, y: at.y + 0.02, z: at.z },
      { x: 0, y: 1, z: 0 },
      3,
      4.2 * size,
    );
  }

  /** Lasting smoke and fire over a burning wreck. */
  burn(at: Vec3, dt: number) {
    if (random() < dt * 16)
      this.puff({
        x: at.x + spread(1.1),
        y: at.y + 0.2,
        z: at.z + spread(1.6),
        vy: 1.6 + random(),
        life: 0.5 + random() * 0.35,
        size: 0.7,
        grow: 0.3,
        r: 1,
        g: 0.2,
        b: 0.02,
        a: 0.75,
        glow: 0.9,
        drag: 0.6,
      });
    if (random() < dt * 7) {
      const dark = 0.05 + random() * 0.07;
      this.puff({
        x: at.x + spread(0.9),
        y: at.y + 1.4,
        z: at.z + spread(1.3),
        vx: 0.7,
        vy: 2.4 + random(),
        vz: 0.25,
        life: 5 + random() * 3,
        size: 1.1,
        grow: 1.1,
        r: dark,
        g: dark,
        b: dark,
        a: 0.62,
        drag: 0.15,
      });
    }
    if (random() < dt * 8)
      this.spark(
        { x: at.x + spread(1), y: at.y + 1, z: at.z + spread(1.5) },
        spread(1),
        2 + random() * 3,
        spread(1),
        0.6 + random(),
        0.9,
      );
  }

  /** Small flames, sparks and thin smoke over a camp fire. */
  campfire(at: Vec3, dt: number) {
    if (random() < dt * 22)
      this.puff({
        x: at.x + spread(0.2),
        y: at.y + 0.12,
        z: at.z + spread(0.2),
        vy: 0.7 + random() * 0.6,
        life: 0.35 + random() * 0.35,
        size: 0.26,
        grow: -0.2,
        r: 1,
        g: 0.32,
        b: 0.05,
        a: 0.8,
        glow: 0.9,
        drag: 0.4,
      });
    if (random() < dt * 1.6)
      this.puff({
        x: at.x + spread(0.15),
        y: at.y + 0.9,
        z: at.z + spread(0.15),
        vx: 0.25,
        vy: 0.9,
        life: 4,
        size: 0.35,
        grow: 0.4,
        r: 0.16,
        g: 0.15,
        b: 0.14,
        a: 0.16,
        drag: 0.1,
      });
    if (random() < dt * 2.5)
      this.spark(
        { x: at.x + spread(0.2), y: at.y + 0.4, z: at.z + spread(0.2) },
        spread(0.4),
        1 + random() * 1.4,
        spread(0.4),
        0.5 + random() * 0.6,
        0.6,
      );
  }

  glass(at: Vec3) {
    for (let k = 0; k < 26; k += 1)
      this.chunk(
        { x: at.x + spread(0.5), y: at.y + spread(0.5), z: at.z + spread(0.5) },
        [0.62, 0.72, 0.72],
        0.012 + random() * 0.03,
        spread(1.4),
        random() * 1.5,
        spread(1.4),
        at.y - 1.7,
      );
  }

  dust(at: Vec3, dt: number, reach: number) {
    if (random() > dt * 40) return;
    const angle = random() * 6.28;
    const tint = this.ambientTint;
    this.puff({
      x: at.x + Math.cos(angle) * reach * 0.4,
      y: at.y + 0.2,
      z: at.z + Math.sin(angle) * reach * 0.4,
      vx: Math.cos(angle) * 9,
      vy: 0.5,
      vz: Math.sin(angle) * 9,
      life: 1.2 + random(),
      size: 1,
      grow: 2.2,
      r: 0.5 * tint.r,
      g: 0.45 * tint.g,
      b: 0.36 * tint.b,
      a: 0.2,
      drag: 1,
    });
  }

  splash(at: Vec3) {
    for (let k = 0; k < 6; k += 1)
      this.puff({
        ...at,
        vx: spread(0.8),
        vy: 0.7 + random(),
        vz: spread(0.8),
        life: 0.4,
        size: 0.1,
        grow: 0.5,
        r: 0.7,
        g: 0.75,
        b: 0.78,
        a: 0.3,
        gravity: 6,
      });
  }

  private chunk(
    at: Vec3,
    color: [number, number, number],
    size: number,
    vx: number,
    vy: number,
    vz: number,
    floor: number,
  ) {
    const index =
      this.chunkList.length < CHUNKS
        ? this.chunkList.length
        : Math.floor(random() * CHUNKS);
    this.chunkList[index] = {
      ...at,
      vx,
      vy,
      vz,
      life: 2.5 + random() * 2,
      floor,
      size,
      turn: new Quaternion().random(),
      spin: new Vector3(spread(9), spread(9), spread(9)),
    };
    this.chunks.setColorAt(index, new Color(...color));
    if (this.chunks.instanceColor) this.chunks.instanceColor.needsUpdate = true;
  }

  shell(at: Vector3, right: Vector3, floor: number) {
    if (this.shellList.length >= SHELLS) this.shellList.shift();
    const force = 1.6 + random() * 0.9;
    this.shellList.push({
      x: at.x,
      y: at.y,
      z: at.z,
      vx: right.x * force + spread(0.2),
      vy: 1.3 + random() * 0.6,
      vz: right.z * force + spread(0.2),
      life: 7,
      floor,
      size: 1,
      turn: new Quaternion().random(),
      spin: new Vector3(spread(22), spread(22), spread(22)),
    });
  }

  tracer(from: Vec3, to: Vec3) {
    if (this.tracerList.length >= TRACERS) this.tracerList.shift();
    this.tracerList.push({
      from: new Vector3(from.x, from.y, from.z),
      to: new Vector3(to.x, to.y, to.z),
      age: 0,
    });
  }

  update(dt: number) {
    const { place, tint, look } = this.puffAttributes;
    let count = 0;
    for (let i = this.puffs.length - 1; i >= 0; i -= 1) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.puffs.splice(i, 1);
        continue;
      }
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vy = p.vy * slow - p.gravity * dt;
      p.vz *= slow;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.turn += p.spin * dt;
      p.size += p.grow * dt * (1 - (p.age / p.life) * 0.6);
    }
    const write = (p: Particle) => {
      const t = p.age / p.life;
      place.setXYZ(count, p.x, p.y, p.z);
      tint.setXYZW(
        count,
        p.r,
        p.g,
        p.b,
        p.a * Math.min(1, t * 9 + (p.glow ? 1 : 0.2)) * (1 - t) ** 0.8,
      );
      look.setXYZW(count, p.size * 1.6, p.turn, p.cell, p.glow * (1 - t * 0.6));
      count += 1;
    };
    // Fire is drawn over the smoke.
    for (const p of this.puffs) if (!p.glow) write(p);
    for (const p of this.puffs) if (p.glow) write(p);
    place.needsUpdate = tint.needsUpdate = look.needsUpdate = true;
    (this.puffMesh.geometry as InstancedBufferGeometry).instanceCount = count;

    const position = this.sparkLines.geometry.getAttribute("position");
    const color = this.sparkLines.geometry.getAttribute("color");
    let lines = 0;
    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.age += dt;
      if (s.age > s.life) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy -= 9 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const heat = (1 - s.age / s.life) * s.heat * 3;
      position.setXYZ(lines * 2, s.x, s.y, s.z);
      position.setXYZ(
        lines * 2 + 1,
        s.x - s.vx * 0.022,
        s.y - s.vy * 0.022,
        s.z - s.vz * 0.022,
      );
      color.setXYZ(lines * 2, heat, heat * 0.62, heat * 0.25);
      color.setXYZ(lines * 2 + 1, heat * 0.3, heat * 0.12, 0);
      lines += 1;
    }
    position.needsUpdate = color.needsUpdate = true;
    this.sparkLines.geometry.setDrawRange(0, lines * 2);

    this.moveLoose(this.shells, this.shellList, dt);
    this.moveLoose(this.chunks, this.chunkList, dt);

    let n = 0;
    for (let i = this.tracerList.length - 1; i >= 0; i -= 1) {
      const t = this.tracerList[i];
      t.age += dt;
      if (t.age > 0.05) {
        this.tracerList.splice(i, 1);
        continue;
      }
      const length = t.from.distanceTo(t.to);
      this.turn.setFromUnitVectors(
        this.spot.set(0, 0, 1),
        this.size.copy(t.to).sub(t.from).normalize(),
      );
      this.matrix.compose(
        this.spot.copy(t.from).lerp(t.to, 0.5),
        this.turn,
        this.size.set(0.012, 0.012, length),
      );
      this.tracers.setMatrixAt(n, this.matrix);
      n += 1;
    }
    this.tracers.count = n;
    if (n) this.tracers.instanceMatrix.needsUpdate = true;

    this.flashFor = Math.max(0, this.flashFor - dt);
    this.flash.intensity =
      this.flashFor > 0 ? this.flashPower * Math.min(1, this.flashFor * 14) : 0;
  }

  private moveLoose(mesh: InstancedMesh, list: Loose[], dt: number) {
    let n = 0;
    for (const item of list) {
      if (item.life > 0) {
        item.life -= dt;
        if (item.y > item.floor + 0.006 || item.vy > 0) {
          item.vy -= 9.8 * dt;
          item.x += item.vx * dt;
          item.y += item.vy * dt;
          item.z += item.vz * dt;
          this.turn
            .set(
              item.spin.x * dt * 0.5,
              item.spin.y * dt * 0.5,
              item.spin.z * dt * 0.5,
              1,
            )
            .normalize();
          item.turn.premultiply(this.turn);
          if (item.y < item.floor) {
            item.y = item.floor + 0.006;
            if (item.vy < -1.2) {
              item.vy *= -0.32;
              item.vx *= 0.5;
              item.vz *= 0.5;
            } else item.vy = 0;
          }
        }
      }
      const size = item.life <= 0 ? 0 : item.size * Math.min(1, item.life * 2);
      this.matrix.compose(
        this.spot.set(item.x, item.y, item.z),
        item.turn,
        this.size.setScalar(size),
      );
      mesh.setMatrixAt(n, this.matrix);
      n += 1;
    }
    mesh.count = n;
    if (n) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.traverse((child) => {
      if (!(child instanceof Mesh || child instanceof LineSegments)) return;
      child.geometry.dispose();
      const material = child.material as MeshStandardMaterial;
      material.map?.dispose();
      material.dispose();
    });
  }
}

/** Rain or snow in a box that moves with the player, hidden under roofs. */
export class Precipitation {
  readonly mesh: LineSegments;
  private readonly material: ShaderMaterial;

  constructor(
    env: Environment,
    private readonly count: number,
  ) {
    const snow = env.weather === "snow";
    const position = new Float32Array(count * 6);
    const end = new Float32Array(count * 2);
    for (let i = 0; i < count; i += 1) {
      const x = random();
      const y = random();
      const z = random();
      position.set([x, y, z, x, y, z], i * 6);
      end.set([0, 1], i * 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(position, 3));
    geometry.setAttribute("end", new BufferAttribute(end, 1));
    this.material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        roof: { value: 1e4 },
        tint: {
          value: new Color(env.fog.color)
            .lerp(new Color(0xffffff), 0.5)
            .multiplyScalar(0.4 + env.daylight * 0.7),
        },
        fall: { value: snow ? 1.6 : 15 },
        streak: { value: snow ? 0.02 : 0.42 },
        wind: { value: env.weather === "storm" ? 4.2 : 1.2 },
        strength: { value: snow ? 0.75 : 0.3 },
      },
      vertexShader: /* glsl */ `
attribute float end;
uniform float time; uniform float fall; uniform float streak; uniform float wind;
varying float vFade; varying float vHeight;
void main() {
  vec3 box = vec3(26.0, 16.0, 26.0);
  vec3 p = position * box;
  p.y -= time * fall * (0.85 + 0.3 * fract(position.x * 91.7));
  p.x += time * wind + sin(time * 1.3 + position.z * 40.0) * step(fall, 3.0) * 0.4;
  p = mod(p - cameraPosition, box) - box * 0.5 + cameraPosition;
  p.y += end * streak;
  p.x -= end * streak * wind / fall;
  vHeight = p.y;
  vFade = smoothstep(13.0, 5.0, distance(p, cameraPosition)) * smoothstep(0.4, 1.6, distance(p, cameraPosition));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
      fragmentShader: /* glsl */ `
uniform vec3 tint; uniform float strength; uniform float roof;
varying float vFade; varying float vHeight;
void main() {
  if (vHeight < roof) discard;
  gl_FragColor = vec4(tint, vFade * strength);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new LineSegments(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  /** `roof` is the height of the roof above the player, or far below zero outdoors. */
  update(time: number, roof: number) {
    this.material.uniforms.time.value = time;
    this.material.uniforms.roof.value = roof;
    this.mesh.visible = this.count > 0;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
