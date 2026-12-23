import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  CanvasTexture,
  DoubleSide,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SpotLight,
  SRGBColorSpace,
  Vector3,
} from "three";
import type { Prop } from "../level";
import type { Simulation } from "../simulation";
import type { DoorState, InteractiveState } from "../state";
import { Kit, type LookId } from "./kit";
import type { LookBook } from "./looks";
import type { Wardrobe } from "./people";
import { drawHelicopterBody, drawMainRotor, drawTailRotor } from "./props";
import { drawCharge, weaponModel } from "./weapons";

const STEEL = { rough: 0.4, metal: 0.8 };
const PAINT = { rough: 0.6, metal: 0.1, bevel: 0.01 };

function build(kit: Kit, looks: LookBook, shadow = true) {
  const group = new Group();
  for (const look of kit.buckets.keys() as Iterable<LookId>) {
    const mesh = new Mesh(kit.geometry(look) ?? undefined, looks.get(look));
    mesh.castShadow = shadow && look !== "glow" && look !== "glass";
    mesh.receiveShadow = look !== "glow";
    group.add(mesh);
  }
  return group;
}

function drawDoor(kit: Kit, door: DoorState) {
  // Hinge at the origin, the leaf runs along +x.
  const w = door.width;
  const h = door.height;
  const m = w / 2;
  if (door.kind === "barrier") {
    kit.box("plain", 0x3b3f38, 0, 0.55, 0, 0.34, 1.1, 0.34, PAINT);
    kit.box("plain", 0x55594f, -0.45, 1.0, 0, 0.5, 0.3, 0.26, PAINT);
    for (let k = 0; k < 7; k += 1)
      kit.box(
        "plain",
        k % 2 ? 0xc7c4b4 : 0x9c2416,
        (w * (k + 0.5)) / 7,
        1.0,
        0,
        w / 7,
        0.1,
        0.07,
        { rough: 0.55 },
      );
    return;
  }
  if (door.kind === "gate") {
    const steel = 0x4f584a;
    for (const y of [0.12, h * 0.5, h - 0.05])
      kit.box("metal", steel, m, y, 0, w - 0.06, 0.08, 0.07, PAINT);
    for (const x of [0.05, m, w - 0.05])
      kit.box("metal", steel, x, h / 2, 0, 0.08, h - 0.05, 0.07, PAINT);
    kit.box("corrugated", 0x7d8874, m, h * 0.28, 0, w - 0.1, h * 0.46, 0.03);
    for (let x = 0.18; x < w - 0.1; x += 0.14)
      kit.cylinder(
        "plain",
        steel,
        x,
        h * 0.75,
        0,
        0.012,
        0.012,
        h * 0.48,
        "y",
        6,
        STEEL,
      );
    return;
  }
  if (door.kind === "wood") {
    kit.box("plain", 0x6b5a48, m, h / 2, 0, w, h, 0.045, {
      bevel: 0.004,
      rough: 0.62,
    });
    for (const s of [-1, 1]) {
      kit.box(
        "plain",
        0x5f4f3e,
        m,
        h * 0.72,
        s * 0.024,
        w * 0.62,
        h * 0.36,
        0.008,
        { bevel: 0.003 },
      );
      kit.box(
        "plain",
        0x5f4f3e,
        m,
        h * 0.27,
        s * 0.024,
        w * 0.62,
        h * 0.34,
        0.008,
        { bevel: 0.003 },
      );
    }
  } else {
    const thick = door.kind === "blast" ? 0.16 : 0.06;
    const paint = door.key
      ? 0x5e4a3c
      : door.kind === "blast"
        ? 0x6b6a55
        : 0x56604f;
    kit.box("metal", paint, m, h / 2, 0, w, h, thick, PAINT);
    for (const s of [-1, 1]) {
      kit.box(
        "metal",
        paint,
        m,
        h * 0.3,
        s * (thick / 2 + 0.004),
        w * 0.76,
        h * 0.42,
        0.012,
        PAINT,
      );
      kit.box(
        "plain",
        0x8e9088,
        m,
        0.12,
        s * (thick / 2 + 0.004),
        w * 0.9,
        0.2,
        0.004,
        STEEL,
      );
      for (let k = 0; k < 6; k += 1)
        kit.cylinder(
          "plain",
          0x3f453c,
          0.05 + (w - 0.1) * (k / 5),
          h - 0.06,
          s * (thick / 2 + 0.004),
          0.012,
          0.012,
          0.008,
          "z",
          6,
          STEEL,
        );
      if (door.kind === "steel") {
        kit.box(
          "plain",
          0x11181a,
          m,
          h * 0.76,
          s * (thick / 2 + 0.002),
          0.2,
          0.3,
          0.008,
          { rough: 0.08, metal: 0.4 },
        );
        for (const x of [-0.05, 0, 0.05])
          kit.box(
            "plain",
            0x3f453c,
            m + x,
            h * 0.76,
            s * (thick / 2 + 0.008),
            0.008,
            0.3,
            0.006,
            STEEL,
          );
      } else {
        for (const y of [0.5, h - 0.5])
          kit.box(
            "metal",
            0x3f4438,
            m,
            y,
            s * (thick / 2 + 0.02),
            w * 0.95,
            0.14,
            0.05,
            PAINT,
          );
        kit.cylinder(
          "plain",
          0xa9a18a,
          m,
          h * 0.52,
          s * (thick / 2 + 0.05),
          0.17,
          0.17,
          0.03,
          "z",
          20,
          STEEL,
        );
      }
      if (door.key) {
        kit.box(
          "plain",
          0x202324,
          w - 0.09,
          1.32,
          s * (thick / 2 + 0.012),
          0.07,
          0.12,
          0.02,
          PAINT,
        );
        kit.box(
          "glow",
          0xff4a30,
          w - 0.09,
          1.36,
          s * (thick / 2 + 0.023),
          0.012,
          0.012,
          0.002,
        );
      }
    }
  }
  for (const s of [-1, 1]) {
    kit.cylinder(
      "plain",
      0x9b9d94,
      w - 0.075,
      1.04,
      s * 0.05,
      0.012,
      0.012,
      0.05,
      "z",
      8,
      STEEL,
    );
    kit.rod(
      "plain",
      0x9b9d94,
      [
        [w - 0.075, 1.04, s * 0.075],
        [w - 0.19, 1.04, s * 0.075],
      ],
      0.0095,
      8,
      STEEL,
    );
    kit.box(
      "plain",
      0x7d7f77,
      w - 0.075,
      1.0,
      s * 0.027,
      0.045,
      0.19,
      0.006,
      STEEL,
    );
  }
  for (const y of [0.25, h - 0.3])
    kit.cylinder(
      "plain",
      0x6d7068,
      0.0,
      y,
      0,
      0.014,
      0.014,
      0.11,
      "y",
      8,
      STEEL,
    );
}

function drawInteractive(kit: Kit, entry: InteractiveState) {
  switch (entry.kind) {
    case "documents":
      if (/safe/i.test(entry.label)) return;
      kit.box("sandbag", 0xa99468, 0, 0, 0, 0.24, 0.012, 0.32, {
        bevel: 0.003,
      });
      kit.box("plain", 0xe2dfd2, 0.01, 0.009, 0, 0.215, 0.008, 0.295, {
        rough: 0.95,
      });
      kit.box("sandbag", 0x9e8a60, -0.004, 0.016, 0.004, 0.24, 0.005, 0.32);
      kit.box("plain", 0x8c1f15, 0.02, 0.0195, 0.05, 0.13, 0.001, 0.03, {
        rough: 0.7,
      });
      return;
    case "keycard":
      kit.box("plain", 0xd9d8cc, 0, 0.004, 0, 0.085, 0.003, 0.054, {
        rough: 0.35,
      });
      kit.box("plain", 0x274a78, 0, 0.0058, -0.015, 0.085, 0.0006, 0.016, {
        rough: 0.35,
      });
      kit.rod(
        "plain",
        0x274a78,
        [
          [0.042, 0.004, 0],
          [0.09, 0.004, 0.03],
          [0.13, 0.004, -0.02],
          [0.08, 0.004, -0.07],
        ],
        0.004,
        5,
      );
      return;
    case "ammo":
      for (let k = 0; k < 3; k += 1)
        kit.box("metal", 0x4d5636, (k - 1) * 0.17, 0.08, 0, 0.14, 0.17, 0.27, {
          ...PAINT,
          bevel: 0.01,
        });
      for (let k = 0; k < 3; k += 1) {
        kit.rod(
          "plain",
          0x23251f,
          [
            [(k - 1) * 0.17, 0.165, -0.06],
            [(k - 1) * 0.17, 0.19, -0.05],
            [(k - 1) * 0.17, 0.19, 0.05],
            [(k - 1) * 0.17, 0.165, 0.06],
          ],
          0.006,
          6,
          STEEL,
        );
        kit.box(
          "plain",
          0xc9b13c,
          (k - 1) * 0.17,
          0.1,
          0.1355,
          0.09,
          0.02,
          0.001,
        );
      }
      return;
    case "medkit":
      kit.box("plain", 0xb9b9ad, 0, 0.07, 0, 0.32, 0.2, 0.12, {
        rough: 0.5,
        bevel: 0.015,
      });
      kit.box("plain", 0x9a1d14, 0, 0.08, 0.0605, 0.036, 0.11, 0.001);
      kit.box("plain", 0x9a1d14, 0, 0.08, 0.0605, 0.11, 0.036, 0.001);
      kit.rod(
        "plain",
        0x33352f,
        [
          [-0.05, 0.17, 0],
          [-0.05, 0.2, 0],
          [0.05, 0.2, 0],
          [0.05, 0.17, 0],
        ],
        0.008,
        6,
      );
      return;
    case "armor":
      kit.at(0, 0.2, 0, [-0.2, 0, 0], () => {
        kit.box("sandbag", 0x434a34, 0, 0, 0, 0.42, 0.48, 0.09, {
          bevel: 0.03,
        });
        for (let k = 0; k < 3; k += 1)
          kit.box(
            "sandbag",
            0x4d553b,
            (k - 1) * 0.13,
            -0.09,
            0.07,
            0.11,
            0.17,
            0.06,
            { bevel: 0.012 },
          );
        for (const s of [-1, 1])
          kit.box(
            "sandbag",
            0x3a412d,
            s * 0.13,
            0.27,
            -0.01,
            0.08,
            0.12,
            0.06,
            { bevel: 0.015 },
          );
      });
      return;
    case "charges":
      for (let k = 0; k < 3; k += 1)
        kit.at(
          (k - 1) * 0.23,
          0.045 + (k === 1 ? 0.002 : 0),
          0,
          [-Math.PI / 2, 0, k * 0.1],
          () => drawCharge(kit),
        );
      return;
    case "grenades":
      for (let k = 0; k < 3; k += 1) {
        kit.cylinder(
          "plain",
          0x47502f,
          (k - 1) * 0.09,
          0.04,
          (k % 2) * 0.05,
          0.032,
          0.03,
          0.075,
          "y",
          14,
          { rough: 0.6 },
        );
        kit.cylinder(
          "plain",
          0x8d8a76,
          (k - 1) * 0.09,
          0.09,
          (k % 2) * 0.05,
          0.011,
          0.012,
          0.025,
          "y",
          10,
          STEEL,
        );
      }
      return;
    case "alarm":
      kit.box("metal", 0x7c1f16, 0, 0, 0.03, 0.26, 0.36, 0.1, PAINT);
      kit.box("plain", 0x1a1c1b, 0, 0.08, 0.082, 0.18, 0.09, 0.005, {
        rough: 0.3,
      });
      kit.box(
        "glow",
        entry.used ? 0x202020 : 0xff5a38,
        -0.06,
        -0.05,
        0.083,
        0.03,
        0.03,
        0.006,
      );
      kit.cylinder(
        "plain",
        0xc7b02c,
        0.05,
        -0.06,
        0.09,
        0.035,
        0.035,
        0.03,
        "z",
        16,
        { rough: 0.4 },
      );
      kit.rod(
        "plain",
        0x3a3d37,
        [
          [0, 0.18, 0.03],
          [0, 1.4, 0.03],
        ],
        0.012,
        6,
        STEEL,
      );
      return;
    case "terminal":
      kit.box("plain", 0x1a1b1c, 0, -0.12, 0.03, 0.34, 0.02, 0.14, {
        rough: 0.5,
        bevel: 0.004,
      });
      return;
    case "evidence":
      kit.box("plain", 0x1b1d1e, 0, 0, 0.02, 0.4, 0.26, 0.05, {
        rough: 0.5,
        bevel: 0.006,
      });
      kit.box("glow", 0x3f8f6a, 0, 0.01, 0.0465, 0.35, 0.2, 0.002);
      return;
    case "valve":
      for (let k = 0; k < 12; k += 1) {
        const a = (k / 12) * 6.28;
        const b = ((k + 1) / 12) * 6.28;
        kit.rod(
          "plain",
          0x9c2416,
          [
            [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.08],
            [Math.cos(b) * 0.17, Math.sin(b) * 0.17, 0.08],
          ],
          0.015,
          6,
          PAINT,
        );
      }
      for (let k = 0; k < 3; k += 1)
        kit.at(0, 0, 0.08, [0, 0, k * 1.05], () =>
          kit.box("plain", 0x9c2416, 0, 0, 0, 0.32, 0.02, 0.02, PAINT),
        );
      kit.cylinder(
        "plain",
        0x55594f,
        0,
        0,
        0.02,
        0.03,
        0.03,
        0.12,
        "z",
        10,
        STEEL,
      );
      return;
    default:
  }
}

/** Kinds that disappear once they are taken. */
const TAKEN = new Set([
  "documents",
  "keycard",
  "ammo",
  "medkit",
  "armor",
  "charges",
  "grenades",
  "evidence",
]);

function signTexture(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 236;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;
  context.fillStyle = "#cdc9b6";
  context.fillRect(0, 0, 512, 236);
  context.fillStyle = "#8e2116";
  context.fillRect(0, 0, 512, 62);
  context.fillStyle = "#e6e2d2";
  context.font = "700 44px Arial, sans-serif";
  context.textAlign = "center";
  context.fillText("WARNING", 256, 47);
  context.fillStyle = "#1c1a16";
  context.font = "700 54px Arial, sans-serif";
  const words = text.split(" ");
  const half = Math.ceil(words.length / 2);
  const lines =
    words.length > 1
      ? [words.slice(0, half).join(" "), words.slice(half).join(" ")]
      : [text];
  lines.forEach((line, i) =>
    context.fillText(
      line,
      256,
      134 + i * 62 + (lines.length === 1 ? 30 : 0),
      480,
    ),
  );
  context.globalAlpha = 0.12;
  for (let k = 0; k < 90; k += 1) {
    context.fillStyle = k % 2 ? "#5a3a20" : "#201c18";
    context.fillRect(
      (k * 97) % 512,
      (k * 61) % 236,
      3 + (k % 9) * 4,
      2 + (k % 4) * 3,
    );
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const spot = new Vector3();
const turn = new Quaternion();
const euler = new Euler();

/** Things that move or disappear: doors, cameras, searchlights, supplies, the helicopter. */
export class Fixtures {
  readonly group = new Group();
  private readonly doors: Array<{
    door: DoorState;
    leaf: Group;
    closed: number;
  }> = [];
  private readonly items: Array<{ entry: InteractiveState; group: Group }> = [];
  private readonly cameras: Group[] = [];
  private readonly lamps: Array<{ head: Group; cone: Mesh; pool: Mesh }> = [];
  private readonly beam: SpotLight;
  private readonly drops: Group[] = [];
  /** A small sign that floats over a gun the player can use. */
  private readonly dropSigns: Mesh[] = [];
  private readonly signShape = new OctahedronGeometry(0.06);
  private readonly signLook = new MeshBasicMaterial({ color: 0xffb020 });
  private readonly charges: Group[] = [];
  private readonly grenades: Mesh[] = [];
  private helicopter: { body: Group; main: Group; tail: Group } | null = null;
  private readonly textures: CanvasTexture[] = [];
  private time = 0;

  constructor(
    private readonly sim: Simulation,
    private readonly looks: LookBook,
    private readonly wardrobe: Wardrobe,
    private readonly beams: boolean,
  ) {
    for (const door of sim.doors) {
      const kit = new Kit();
      drawDoor(kit, door);
      const leaf = build(kit, looks);
      const closed =
        door.axis === "x"
          ? door.sign > 0
            ? 0
            : Math.PI
          : door.sign > 0
            ? -Math.PI / 2
            : Math.PI / 2;
      leaf.position.set(door.x, door.y, door.z);
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = closed;
      this.group.add(leaf);
      this.doors.push({ door, leaf, closed });
    }
    for (const entry of sim.interactives) {
      const kit = new Kit();
      drawInteractive(kit, entry);
      const item = build(kit, looks, false);
      item.position.set(entry.x, entry.y, entry.z);
      item.rotation.y = entry.yaw;
      this.group.add(item);
      this.items.push({ entry, group: item });
    }
    for (const camera of sim.cameras) {
      const kit = new Kit();
      kit.box("plain", 0xb9bab0, 0, 0, 0.02, 0.12, 0.11, 0.3, {
        rough: 0.5,
        bevel: 0.012,
      });
      kit.box("plain", 0xa5a69c, 0, 0.062, 0.04, 0.15, 0.012, 0.36, {
        rough: 0.5,
      });
      kit.cylinder("plain", 0x0b0d0e, 0, 0, 0.18, 0.042, 0.042, 0.03, "z", 16, {
        rough: 0.1,
        metal: 0.5,
      });
      kit.box("glow", 0xff3020, 0.04, -0.035, 0.172, 0.012, 0.012, 0.002);
      kit.rod(
        "plain",
        0x7c7e76,
        [
          [0, -0.05, -0.05],
          [0, -0.17, -0.08],
          [0, -0.17, -0.34],
        ],
        0.016,
        8,
        STEEL,
      );
      const model = build(kit, looks);
      model.position.set(camera.x, camera.y, camera.z);
      model.rotation.order = "YXZ";
      this.group.add(model);
      this.cameras.push(model);
    }
    const coneMaterial = () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: {
          strength: { value: 1 },
          tint: { value: new Color(1, 0.92, 0.75) },
        },
        vertexShader: `varying float vAlong; varying vec3 vNormalV; varying vec3 vView;
void main() { vAlong = uv.y; vNormalV = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vView = normalize(-v.xyz); gl_Position = projectionMatrix * v; }`,
        fragmentShader: `varying float vAlong; varying vec3 vNormalV; varying vec3 vView; uniform float strength; uniform vec3 tint;
void main() { float rim = pow(abs(dot(vNormalV, vView)), 2.2); float a = rim * pow(vAlong, 1.7) * strength; gl_FragColor = vec4(tint * a, a); }`,
      });
    for (const light of sim.searchlights) {
      const kit = new Kit();
      kit.cylinder("plain", 0x3a4036, 0, 0, 0, 0.2, 0.23, 0.32, "z", 20, PAINT);
      kit.cylinder("glow", 0xfff1cf, 0, 0, 0.163, 0.2, 0.2, 0.004, "z", 20);
      for (const s of [-1, 1])
        kit.rod(
          "plain",
          0x2f342b,
          [
            [s * 0.26, 0, 0],
            [s * 0.26, -0.36, 0],
            [0, -0.4, 0],
          ],
          0.02,
          6,
          STEEL,
        );
      const head = build(kit, looks);
      head.position.set(light.x, light.y, light.z);
      head.rotation.order = "YXZ";
      const geometry = new ConeGeometry(1, 1, 28, 1, true);
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(0, 0, 0.5);
      const cone = new Mesh(geometry, coneMaterial());
      cone.renderOrder = 4;
      cone.frustumCulled = false;
      const pool = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial());
      pool.visible = false;
      this.group.add(head, cone);
      this.lamps.push({ head, cone, pool });
    }
    this.beam = new SpotLight(0xffeccb, 0, 80, 0.075, 0.6, 1.1);
    this.group.add(this.beam, this.beam.target);
    this.addSigns(sim.level.props);
  }

  private addSigns(props: Prop[]) {
    for (const prop of props) {
      if (prop.kind !== "signBoard" || !prop.text) continue;
      const texture = signTexture(prop.text);
      this.textures.push(texture);
      const material = new MeshStandardMaterial({
        map: texture,
        roughness: 0.7,
      });
      const sign = new Mesh(new PlaneGeometry(1.46, 0.67), material);
      sign.position.set(
        prop.x + Math.sin(prop.yaw) * 0.02,
        prop.y + 1.45,
        prop.z + Math.cos(prop.yaw) * 0.02,
      );
      sign.rotation.y = prop.yaw;
      this.group.add(sign);
    }
  }

  private ensureHelicopter() {
    if (this.helicopter) return this.helicopter;
    const body = new Kit();
    drawHelicopterBody(body, 0x3b423c, false);
    const rotor = new Kit();
    drawMainRotor(rotor, 0, 0, 0, 0, -0.03);
    const tail = new Kit();
    drawTailRotor(tail);
    const parts = {
      body: build(body, this.looks),
      main: build(rotor, this.looks),
      tail: build(tail, this.looks),
    };
    parts.main.position.set(0, 3.92, 0.35);
    parts.tail.position.set(0.24, 4.05, -9.85);
    parts.body.add(parts.main, parts.tail);
    parts.body.rotation.order = "YXZ";
    this.group.add(parts.body);
    this.helicopter = parts;
    return parts;
  }

  /** Builds the helicopter ahead of time, so that its first look does not stutter. */
  warmUp() {
    this.ensureHelicopter().body.visible = false;
  }

  update(dt: number, player: { x: number; z: number }) {
    const { sim } = this;
    this.time += dt;
    for (const { door, leaf, closed } of this.doors) {
      const swing = door.swing * door.swing * (3 - 2 * door.swing);
      if (door.kind === "barrier") leaf.rotation.z = swing * 1.35;
      else
        leaf.rotation.y =
          closed +
          swing *
            door.direction *
            (door.axis === "x" ? 1 : -1) *
            door.sign *
            (door.kind === "gate" ? 1.7 : 1.75) *
            (door.axis === "x" ? 1 : 1);
    }
    for (const { entry, group } of this.items)
      group.visible =
        (entry.enabled || !TAKEN.has(entry.kind)) &&
        !(entry.used && TAKEN.has(entry.kind));
    sim.cameras.forEach((camera, i) => {
      const model = this.cameras[i];
      model.rotation.y = camera.angle;
      model.rotation.x =
        camera.alive && !sim.camerasOff && !sim.powerOff ? 0.35 : 0.9;
    });
    let nearest = -1;
    let nearestDistance = 70;
    sim.searchlights.forEach((light, i) => {
      const { head, cone } = this.lamps[i];
      cone.visible = light.alive && !sim.powerOff;
      spot.set(
        light.target.x - light.x,
        light.target.y - light.y,
        light.target.z - light.z,
      );
      const length = spot.length();
      euler.set(
        -Math.asin(spot.y / length),
        Math.atan2(spot.x, spot.z),
        0,
        "YXZ",
      );
      head.quaternion.setFromEuler(euler);
      cone.position.set(light.x, light.y, light.z);
      cone.quaternion.copy(head.quaternion);
      cone.scale.set(length * 0.07, length * 0.07, length * 0.98);
      (cone.material as ShaderMaterial).uniforms.strength.value =
        0.22 * (1.25 - sim.env.daylight * 0.55);
      const distance = Math.hypot(
        light.target.x - player.x,
        light.target.z - player.z,
      );
      if (light.alive && !sim.powerOff && distance < nearestDistance) {
        nearest = i;
        nearestDistance = distance;
      }
    });
    if (this.beams && nearest >= 0) {
      const light = sim.searchlights[nearest];
      this.beam.position.set(light.x, light.y, light.z);
      this.beam.target.position.set(
        light.target.x,
        light.target.y,
        light.target.z,
      );
      this.beam.intensity = 700;
    } else this.beam.intensity = 0;

    while (this.drops.length < sim.dropped.length) {
      const drop = sim.dropped[this.drops.length];
      const group = new Group();
      for (const part of ["body", "magazine", "slide"] as const) {
        const geometry = this.wardrobe.gun(drop.weapon, part);
        if (!geometry) continue;
        const mesh = new Mesh(geometry, this.wardrobe.gunMaterial);
        if (part === "magazine")
          mesh.position.fromArray(weaponModel(drop.weapon).magazineAt);
        group.add(mesh);
      }
      group.position.set(drop.x, drop.y + 0.03, drop.z);
      group.rotation.set(0, drop.yaw, Math.PI / 2, "YXZ");
      this.group.add(group);
      this.drops.push(group);
      const sign = new Mesh(this.signShape, this.signLook);
      sign.scale.y = 1.5;
      this.group.add(sign);
      this.dropSigns.push(sign);
    }
    this.drops.forEach((group, i) => {
      const drop = sim.dropped[i];
      const sign = this.dropSigns[i];
      group.visible =
        Boolean(drop) && !drop.taken && sim.time >= (drop.landsAt ?? 0);
      sign.visible =
        group.visible &&
        Math.hypot(drop.x - sim.player.x, drop.z - sim.player.z) < 18 &&
        Math.abs(drop.y - sim.player.y) < 4 &&
        sim.gains(drop);
      if (!sign.visible) return;
      sign.position.set(
        drop.x,
        drop.y + 0.5 + Math.sin(sim.time * 2.4 + i) * 0.05,
        drop.z,
      );
      sign.rotation.y = sim.time * 1.6;
    });

    while (this.charges.length < sim.charges.length) {
      const kit = new Kit();
      drawCharge(kit);
      const group = build(kit, this.looks, false);
      this.group.add(group);
      this.charges.push(group);
    }
    this.charges.forEach((group, i) => {
      const charge = sim.charges[i];
      group.visible = Boolean(charge);
      if (!charge) return;
      group.position.set(charge.x, charge.y, charge.z);
      group.quaternion.setFromUnitVectors(
        spot.set(0, 0, 1),
        new Vector3(charge.nx, charge.ny, charge.nz),
      );
    });

    while (this.grenades.length < sim.grenades.length) {
      const mesh = new Mesh(
        this.wardrobe.gun("grenade", "body") ?? undefined,
        this.wardrobe.gunMaterial,
      );
      mesh.castShadow = true;
      this.group.add(mesh);
      this.grenades.push(mesh);
    }
    this.grenades.forEach((mesh, i) => {
      const grenade = sim.grenades[i];
      mesh.visible = Boolean(grenade);
      if (!grenade) return;
      mesh.position.set(grenade.x, grenade.y, grenade.z);
      mesh.quaternion.setFromEuler(
        euler.set(grenade.spin, grenade.spin * 0.6, 0),
      );
    });

    if (sim.helicopter) {
      const { body, main, tail } = this.ensureHelicopter();
      const heli = sim.helicopter;
      body.visible = true;
      const moving = heli.state === "landed" ? 0 : 1;
      body.position.set(heli.x, heli.y, heli.z);
      const pitch = moving * (heli.state === "inbound" ? -0.05 : 0.14);
      body.quaternion.slerp(
        turn.setFromEuler(
          euler.set(
            pitch,
            heli.yaw,
            Math.sin(this.time * 0.8) * 0.02 * moving,
            "YXZ",
          ),
        ),
        Math.min(1, dt * 3),
      );
      main.rotation.y += dt * 27;
      tail.rotation.x += dt * 60;
    } else if (this.helicopter) this.helicopter.body.visible = false;
  }

  dispose() {
    this.group.traverse((child) => {
      if (child instanceof Mesh) child.geometry.dispose();
    });
    for (const texture of this.textures) texture.dispose();
  }
}
