import { MeshStandardMaterial } from "three";
import { dress, type SharedUniforms } from "./looks";

/** Metal and polymer with fine scratches, for weapons and small gear. */
export function gunMaterial(shared: SharedUniforms) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    envMapIntensity: 1.15,
  });
  return dress(material, shared, {
    surf: true,
    key: "gun",
    vertexPars: "varying vec3 vOwn;",
    vertex: "vOwn = position;",
    pars: `varying vec3 vOwn;
float hashG(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noiseG(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hashG(i), hashG(i + vec3(1,0,0)), f.x), mix(hashG(i + vec3(0,1,0)), hashG(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hashG(i + vec3(0,0,1)), hashG(i + vec3(1,0,1)), f.x), mix(hashG(i + vec3(0,1,1)), hashG(i + vec3(1,1,1)), f.x), f.y), f.z); }
float wearG;`,
    color: `{
  float wide = noiseG(vOwn * vec3(60.0, 60.0, 34.0));
  float fine = noiseG(vOwn * vec3(700.0, 700.0, 190.0));
  wearG = smoothstep(0.62, 0.9, wide * 0.6 + fine * 0.45);
  float grain = vSurf.y < 0.02 && vColor.r > vColor.b * 1.6 ? noiseG(vOwn * vec3(260.0, 160.0, 14.0)) : 0.5;
  diffuseColor.rgb *= 0.82 + 0.36 * wide;
  diffuseColor.rgb *= 0.55 + 0.9 * grain;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.2, 0.195), wearG * 0.4 * smoothstep(0.3, 0.7, vSurf.y));
}`,
    rough:
      "roughnessFactor = clamp(roughnessFactor + (wearG - 0.2) * 0.16, 0.12, 1.0);",
  });
}
