import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  LineSegments,
  Matrix4,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
  type Scene,
  type Texture,
} from "three";

type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  growth: number;
  gravity: number;
  alpha: number;
};

/** Fixed-size particle pool: no allocation while racing. */
export class ParticlePool {
  readonly points: Points;
  private readonly particles: Particle[];
  private readonly positions: BufferAttribute;
  private readonly colors: BufferAttribute;
  private readonly looks: BufferAttribute;
  private next = 0;

  constructor(size: number, glow: Texture, additive: boolean) {
    this.particles = Array.from({ length: size }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 1,
      life: 1,
      size: 0,
      growth: 0,
      gravity: 0,
      alpha: 0,
    }));
    const geometry = new BufferGeometry();
    this.positions = new BufferAttribute(new Float32Array(size * 3), 3);
    this.colors = new BufferAttribute(new Float32Array(size * 3), 3);
    // x: size in metres, y: opacity
    this.looks = new BufferAttribute(new Float32Array(size * 2), 2);
    for (const attribute of [this.positions, this.colors, this.looks])
      attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute("position", this.positions);
    geometry.setAttribute("color", this.colors);
    geometry.setAttribute("look", this.looks);
    this.points = new Points(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: additive ? AdditiveBlending : NormalBlending,
        uniforms: { map: { value: glow }, viewportHeight: { value: 720 } },
        vertexShader: `
          attribute vec3 color; attribute vec2 look;
          uniform float viewportHeight;
          varying vec3 vColor; varying float vAlpha;
          void main() {
            vColor = color; vAlpha = look.y;
            vec4 view = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * view;
            gl_PointSize = min(look.x * viewportHeight / max(-view.z, 0.5), 420.0);
          }`,
        fragmentShader: `
          uniform sampler2D map; varying vec3 vColor; varying float vAlpha;
          void main() {
            if (vAlpha <= 0.0) discard;
            gl_FragColor = vec4(vColor, texture2D(map, gl_PointCoord).a * vAlpha);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.points.frustumCulled = false;
  }

  setViewportHeight(height: number) {
    (this.points.material as ShaderMaterial).uniforms.viewportHeight.value =
      height;
  }

  emit(options: Omit<Particle, "age"> & { color: Color }) {
    const index = this.next;
    this.next = (this.next + 1) % this.particles.length;
    Object.assign(this.particles[index], options, { age: 0 });
    options.color.toArray(this.colors.array, index * 3);
    this.colors.needsUpdate = true;
  }

  update(dt: number) {
    this.particles.forEach((particle, index) => {
      if (particle.age >= particle.life) {
        this.looks.setXY(index, 0, 0);
        return;
      }
      particle.age += dt;
      particle.vy -= particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      const t = Math.min(1, particle.age / particle.life);
      this.positions.setXYZ(index, particle.x, particle.y, particle.z);
      this.looks.setXY(
        index,
        particle.size + particle.growth * particle.age,
        particle.alpha * (1 - t),
      );
    });
    this.positions.needsUpdate = true;
    this.looks.needsUpdate = true;
  }

  clear() {
    this.particles.forEach((particle) => {
      particle.age = particle.life;
    });
    this.update(0);
  }
}

/** Dark tyre marks in a ring buffer; the oldest marks are reused. */
export class SkidMarks {
  readonly mesh: InstancedMesh;
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly rotation = new Quaternion();
  private readonly euler = new Euler(0, 0, 0, "YXZ");
  private readonly position = new Vector3();
  private readonly scale = new Vector3();

  constructor(private readonly size: number) {
    const geometry = new PlaneGeometry(1, 1);
    geometry.rotateX(-Math.PI / 2);
    this.mesh = new InstancedMesh(
      geometry,
      new MeshBasicMaterial({
        color: 0x050506,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
      size,
    );
    this.mesh.frustumCulled = false;
    this.clear();
  }

  add(
    x: number,
    y: number,
    z: number,
    heading: number,
    pitch: number,
    length: number,
  ) {
    this.position.set(x, y + 0.05, z);
    this.euler.set(-pitch, heading, 0);
    this.rotation.setFromEuler(this.euler);
    this.scale.set(0.27, 1, length);
    this.matrix.compose(this.position, this.rotation, this.scale);
    this.mesh.setMatrixAt(this.next, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.next = (this.next + 1) % this.size;
  }

  clear() {
    this.matrix.makeScale(0, 0, 0);
    for (let i = 0; i < this.size; i += 1)
      this.mesh.setMatrixAt(i, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Rain streaks or snowflakes that wrap around the camera on the GPU. */
export function createWeather(kind: "rain" | "snow", scene: Scene) {
  const rain = kind === "rain";
  const count = rain ? 1500 : 1300;
  const range = rain ? 36 : 44;
  const perItem = rain ? 2 : 1;
  const positions = new Float32Array(count * perItem * 3);
  const ends = new Float32Array(count * perItem);
  for (let i = 0; i < count; i += 1) {
    const x = Math.random() * range;
    const y = Math.random() * range;
    const z = Math.random() * range;
    for (let v = 0; v < perItem; v += 1) {
      positions.set([x, y, z], (i * perItem + v) * 3);
      ends[i * perItem + v] = v;
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("end", new BufferAttribute(ends, 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      centre: { value: new Vector3() },
      velocity: { value: new Vector3() },
      range: { value: range },
    },
    vertexShader: `
      attribute float end;
      uniform float time; uniform vec3 centre; uniform vec3 velocity; uniform float range;
      varying float vFade;
      void main() {
        vec3 fall = ${rain ? "vec3(1.5, -34.0, 0.0)" : "vec3(sin(time + position.y) * 0.5, -3.2, cos(time * 0.8 + position.x) * 0.5)"};
        vec3 local = mod(position + ${rain ? "fall * time" : "vec3(fall.x, -3.2 * time, fall.z)"} - centre, range) - range * 0.5;
        ${rain ? "local += end * (velocity * 0.012 - fall * 0.022);" : ""}
        vFade = (1.0 - smoothstep(range * 0.3, range * 0.5, length(local))) * smoothstep(1.5, 4.0, length(local));
        vec4 view = viewMatrix * vec4(centre + local, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(90.0 / -view.z, 1.5, 9.0);
      }`,
    fragmentShader: `
      varying float vFade;
      void main() {
        ${
          rain
            ? "gl_FragColor = vec4(0.72, 0.86, 1.0, vFade * 0.34);"
            : "float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 1.0, vFade * (1.0 - d * 1.6) * 0.95);"
        }
      }`,
  });
  const mesh = rain
    ? new LineSegments(geometry, material)
    : new Points(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (time: number, camera: PerspectiveCamera, vx: number, vz: number) => {
    material.uniforms.time.value = time % 1000;
    material.uniforms.centre.value.copy(camera.position);
    material.uniforms.velocity.value.set(-vx, 0, -vz);
  };
}
