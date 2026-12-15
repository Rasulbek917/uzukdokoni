import { Matrix3, Matrix4, ShaderMaterial, Vector3, type Color, type Vector4 } from 'three';

/** Sinish ko'rsatkichi va tosh rangi. Berilmasa — rangsiz olmos. */
export interface GemOptics {
  ior: number;
  tint: Color;
}

/**
 * Brilliant materiali. Nur tosh ichida qirralardan haqiqatda qaytariladi (qavariq ko'pyoq), chiqishda
 * qizil va ko'k biroz boshqacha sinadi. `transmission` dan arzon: qo'shimcha render o'tishi yo'q.
 */
export function createGemMaterial(
  planes: Vector4[],
  bounces: number,
  optics?: GemOptics,
): ShaderMaterial {
  return new ShaderMaterial({
    defines: {
      PLANES: planes.length,
      BOUNCES: bounces,
      IOR: optics ? 'uIor' : '2.417',
      TINT: optics ? 'uTint' : 'vec3(0.99, 0.995, 1.0)',
    },
    uniforms: {
      uPlanes: { value: planes },
      uEye: { value: new Vector3() }, // kamera, tosh fazosida
      uToStudio: { value: new Matrix3() },
      uDay: { value: 1 },
      uGlow: { value: 0 },
      ...(optics && { uIor: { value: optics.ior }, uTint: { value: optics.tint } }),
    },
    vertexShader: /* glsl */ `
      varying vec3 vPoint;
      void main() {
        vPoint = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec4 uPlanes[PLANES];
      uniform vec3 uEye;
      uniform mat3 uToStudio;
      uniform float uDay;
      uniform float uGlow;
      uniform float uIor;
      uniform vec3 uTint;
      varying vec3 vPoint;

      float box(vec3 d, vec3 axis, float from, float to) {
        return smoothstep(from, to, dot(d, axis));
      }
      // Studiya yorug'ligi: bir nechta softbox va qora bayroqlar.
      vec3 studio(vec3 d) {
        d = normalize(uToStudio * d);
        vec3 dark = vec3(0.012, 0.009, 0.007);
        dark += vec3(1.0, 0.36, 0.07) * uGlow * smoothstep(0.25, -0.9, d.y) * 1.3;
        vec3 day = mix(vec3(0.30, 0.27, 0.24), vec3(0.86, 0.84, 0.80), smoothstep(-0.5, 0.75, d.y));
        day *= 1.0 - 0.82 * box(d, vec3(0.0, 0.10, 0.995), 0.80, 0.95); // kamera orqasidagi qorong'ilik
        day *= 1.0 - 0.70 * box(d, normalize(vec3(-0.75, 0.45, -0.5)), 0.86, 0.93);
        day *= 1.0 - 0.70 * box(d, normalize(vec3(0.82, 0.2, -0.45)), 0.88, 0.94);
        vec3 light = mix(dark, day, uDay);
        float lamps = box(d, normalize(vec3(-0.55, 0.75, 0.45)), 0.93, 0.97) * 3.2
                    + box(d, normalize(vec3(0.75, 0.55, 0.35)), 0.965, 0.985) * 3.8
                    + box(d, normalize(vec3(0.1, 0.95, -0.4)), 0.95, 0.98) * 2.6
                    + box(d, normalize(vec3(-0.9, 0.05, 0.3)), 0.975, 0.99) * 2.0;
        return light + vec3(1.0, 0.97, 0.92) * lamps * mix(0.5, 1.0, uDay);
      }

      void main() {
        vec3 view = normalize(vPoint - uEye);
        vec3 normal = normalize(cross(dFdx(vPoint), dFdy(vPoint)));
        if (dot(normal, view) > 0.0) normal = -normal;
        float cosine = clamp(-dot(view, normal), 0.0, 1.0);
        float fresnel = 0.17 + 0.83 * pow(1.0 - cosine, 5.0);
        vec3 color = studio(reflect(view, normal)) * fresnel;

        vec3 ray = refract(view, normal, 1.0 / IOR);
        vec3 point = vPoint;
        vec3 inside = vec3(0.0);
        float energy = 1.0 - fresnel;
        for (int i = 0; i < BOUNCES; i++) {
          float nearest = 1e5;
          vec3 face = vec3(0.0, 1.0, 0.0);
          for (int j = 0; j < PLANES; j++) {
            float facing = dot(uPlanes[j].xyz, ray);
            if (facing > 1e-4) {
              float distance = (uPlanes[j].w - dot(uPlanes[j].xyz, point)) / facing;
              if (distance < nearest && distance > -0.01) { nearest = distance; face = uPlanes[j].xyz; }
            }
          }
          point += ray * max(nearest, 0.0);
          vec3 red = refract(ray, -face, IOR - 0.012);
          vec3 green = refract(ray, -face, IOR);
          vec3 blue = refract(ray, -face, IOR + 0.033);
          float exits = step(0.001, dot(green, green));
          float share = i == BOUNCES - 1 ? 1.0 : 0.86 * exits;
          if (exits > 0.5) {
            vec3 b = dot(blue, blue) > 0.001 ? blue : green;
            inside += energy * share * vec3(studio(red).r, studio(green).g, studio(b).b);
          } else if (i == BOUNCES - 1) {
            inside += energy * studio(ray) * 0.6;
          }
          energy *= 1.0 - share;
          ray = reflect(ray, face);
        }
        color += inside * TINT;
        color = color / (1.0 + max(color - 0.8, 0.0) * 0.55); // yorqin joylarni yumshatish
        gl_FragColor = linearToOutputTexel(vec4(color, 1.0));
      }`,
  });
}

const inverse = new Matrix4();

/** Har kadrda: kamerani tosh fazosiga o'tkazadi. */
export function aimGem(
  material: ShaderMaterial,
  world: Matrix4,
  camera: Vector3,
  day: number,
  glow: number,
) {
  const { uniforms } = material;
  (uniforms.uEye!.value as Vector3).copy(camera).applyMatrix4(inverse.copy(world).invert());
  (uniforms.uToStudio!.value as Matrix3).setFromMatrix4(world);
  uniforms.uDay!.value = day;
  uniforms.uGlow!.value = glow;
}
