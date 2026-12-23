import {
  BackSide,
  Color,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Vector3,
  type WebGLRenderer,
} from "three";
import type { Environment } from "../state";

const VERTEX = /* glsl */ `
varying vec3 vRay;
void main() {
  vRay = position;
  vec4 place = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = place.xyww;
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vRay;
uniform vec3 top;
uniform vec3 horizon;
uniform vec3 ground;
uniform vec3 cloud;
uniform vec3 sunColor;
uniform vec3 sunDirection;
uniform vec3 fogTint;
uniform vec3 fogSun;
uniform float cover;
uniform float stars;
uniform float power;
uniform float haze;
uniform float time;
uniform float flash;
uniform float forLight;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0;
  float size = 0.5;
  for (int i = 0; i < 6; i++) {
    sum += noise(p) * size;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    size *= 0.5;
  }
  return sum;
}
void main() {
  vec3 ray = normalize(vRay);
  float up = ray.y;
  float toSun = max(0.0, dot(ray, sunDirection));
  vec3 color = mix(horizon, top, pow(clamp(up, 0.0, 1.0), 0.48));
  // The sky turns warm on the side of a low sun.
  float low = 1.0 - smoothstep(0.0, 0.6, sunDirection.y);
  color = mix(color, sunColor * 0.8, low * pow(toSun, 3.0) * 0.5 * exp(-max(0.0, up) * 3.2) * min(1.0, power));
  color += sunColor * (pow(toSun, 60.0) * 0.35 + pow(toSun, 700.0) * 1.6) * min(1.0, power * 0.4);
  if (forLight < 0.5) color += sunColor * smoothstep(0.99965, 0.9998, toSun) * 14.0 * min(1.0, power * 0.4);
  if (stars > 0.0 && up > 0.0) {
    vec2 cell = ray.xz / (up + 0.35) * 110.0;
    float star = hash(floor(cell));
    float spot = smoothstep(0.34, 0.0, length(fract(cell) - 0.5));
    color += vec3(0.85, 0.92, 1.0) * step(0.985, star) * spot * stars * smoothstep(0.0, 0.25, up) * (0.4 + 0.6 * hash(floor(cell) + 9.0));
  }
  if (up > 0.005) {
    vec2 at = ray.xz / (up + 0.12);
    vec2 drift = vec2(time * 0.0035, time * 0.0012);
    float body = fbm(at * 0.85 + drift);
    float wisps = fbm(at * vec2(2.6, 1.1) + drift * 1.7 + 11.0);
    float mass = body * 0.78 + wisps * 0.27;
    float edge = 0.86 - cover * 0.62;
    float amount = smoothstep(edge, edge + 0.27, mass) * smoothstep(0.0, 0.16, up);
    float deep = smoothstep(edge + 0.06, edge + 0.42, mass);
    float lit = fbm((at + sunDirection.xz * 0.16) * 0.85 + drift);
    float rimLight = clamp((body - lit) * 3.2 + 0.5, 0.0, 1.0);
    vec3 shade = mix(cloud, mix(horizon, top, 0.6) * 0.62, deep * 0.72);
    shade += sunColor * rimLight * (0.12 + 0.55 * pow(toSun, 4.0)) * min(1.0, power * 0.35) * (1.0 - deep * 0.6);
    color = mix(color, shade, amount * 0.93);
  }
  vec3 mist = mix(fogTint, fogSun, pow(toSun, 7.0) * 0.85);
  color = mix(color, mist, haze * exp(-max(0.0, up) * 7.5));
  if (up < 0.0) color = mix(mist, forLight > 0.5 ? ground : mist, smoothstep(0.0, -0.25, up));
  color += vec3(0.75, 0.85, 1.0) * flash * (0.35 + 0.65 * smoothstep(-0.1, 0.6, up));
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  private environmentTarget: ReturnType<PMREMGenerator["fromScene"]> | null =
    null;

  constructor(env: Environment, sun: Vector3, fogTint: Color, fogSun: Color) {
    this.material = new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new Color(env.sky.top) },
        horizon: { value: new Color(env.sky.horizon) },
        ground: { value: new Color(env.sky.ground) },
        cloud: { value: new Color(env.sky.cloud) },
        sunColor: { value: new Color(env.sun.color) },
        sunDirection: { value: sun },
        fogTint: { value: fogTint },
        fogSun: { value: fogSun },
        cover: { value: env.sky.cover },
        stars: { value: env.sky.stars },
        power: { value: env.sun.power },
        haze: { value: Math.min(1, env.fog.density * 150) },
        time: { value: 0 },
        flash: { value: 0 },
        forLight: { value: 0 },
      },
    });
    this.mesh = new Mesh(new SphereGeometry(1, 48, 24), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  /** Blurred copies of the sky that light every surface. */
  createEnvironment(renderer: WebGLRenderer) {
    const generator = new PMREMGenerator(renderer);
    const scene = new Scene();
    const dome = this.mesh.clone();
    dome.scale.setScalar(10);
    scene.add(dome);
    this.material.uniforms.forLight.value = 1;
    const toneMapping = renderer.toneMapping;
    this.environmentTarget = generator.fromScene(scene, 0.02, 0.1, 100);
    renderer.toneMapping = toneMapping;
    this.material.uniforms.forLight.value = 0;
    generator.dispose();
    return this.environmentTarget.texture;
  }

  dispose() {
    this.environmentTarget?.dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
