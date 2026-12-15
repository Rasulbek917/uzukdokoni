import { BufferGeometry, CatmullRomCurve3, Color, Mesh, TubeGeometry, Vector3, type ShaderMaterial } from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import type { GemCode, StoneShape } from '@/lib/ring-look';
import { aimGem, type GemOptics } from './gem-material';
import { createBrilliant } from './ring-geometry';

/** Sinish ko'rsatkichi mineralogiya jadvallaridan, rang taxminiy. */
export const OPTICS: Record<GemCode, GemOptics> = {
  DIAMOND: { ior: 2.417, tint: new Color(0.99, 0.995, 1) },
  ZIRCONIA: { ior: 2.16, tint: new Color(1, 1, 1) },
  SAPPHIRE: { ior: 1.77, tint: new Color(0.05, 0.16, 0.9) },
  RUBY: { ior: 1.77, tint: new Color(0.95, 0.03, 0.1) },
  EMERALD: { ior: 1.58, tint: new Color(0.015, 0.5, 0.2) },
};

export interface Stone {
  /** Yarim o'lchamlar: a — halqa bo'ylab (X), b — barmoq bo'ylab (Z) */
  a: number;
  b: number;
  mean: number;
  shape: StoneShape;
}

/** 1 karatli toshning yarim o'lchamlari, mm. Hajm kubik ildiz bo'yicha o'sadi. */
const CARAT_HALF: Record<StoneShape, [number, number]> = {
  ROUND: [3.25, 3.25],
  OVAL: [2.95, 3.95],
  PRINCESS: [2.75, 2.75],
  EMERALD: [2.5, 3.5],
  HEART: [3.3, 3.2],
  PEAR: [2.75, 4.1],
  CUSHION: [2.95, 3.05],
};

export function stoneSize(shape: StoneShape, carat: number): Stone {
  const scale = Math.cbrt(carat);
  const [a, b] = CARAT_HALF[shape];
  return { a: a * scale, b: b * scale, mean: ((a + b) / 2) * scale, shape };
}

/** Toshning birlik konturi: |x| ≤ 1, |z| ≤ 1. `t` — 0…1 aylana bo'ylab. */
function unitPoint(shape: StoneShape, t: number): [number, number] {
  const angle = t * Math.PI * 2;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  if (shape === 'HEART') {
    // Uchi +Z (kameraga), chuqurchasi −Z tomonda
    const y = 13 * c - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
    return [s ** 3, -(y + 2.55) / 14.45];
  }
  if (shape === 'PEAR') {
    const x = s * Math.abs(Math.sin(angle / 2)) ** 0.75;
    return [x / 0.826, -c];
  }
  if (shape === 'EMERALD') {
    const cut = 0.34;
    const k = 1 / Math.max(Math.abs(c), Math.abs(s), (Math.abs(c) + Math.abs(s)) / (2 - cut));
    return [c * k, s * k];
  }
  const power = shape === 'PRINCESS' ? 5 : shape === 'CUSHION' ? 3.1 : 2;
  const k = (Math.abs(c) ** power + Math.abs(s) ** power) ** (-1 / power);
  return [c * k, s * k];
}

/** Tosh atrofidagi yopiq chiziq; `grow` — tashqariga siljish. Teng oraliqli `count` nuqta. */
export function outline({ a, b, shape }: Stone, grow: number, count: number): Vector3[] {
  const steps = 360;
  const base = Array.from({ length: steps }, (_, i) => {
    const [x, z] = unitPoint(shape, i / steps);
    return new Vector3(x * a, 0, z * b);
  });
  const area = base.reduce((sum, p, i) => {
    const q = base[(i + 1) % steps]!;
    return sum + p.x * q.z - q.x * p.z;
  }, 0);
  const way = Math.sign(area);
  const moved =
    grow === 0
      ? base
      : base
          .map((p, i) => {
            const tangent = base[(i + 2) % steps]!.clone().sub(base[(i + steps - 2) % steps]!);
            if (tangent.lengthSq() < 1e-12) return null;
            return new Vector3(tangent.z, 0, -tangent.x).normalize().multiplyScalar(way * grow).add(p);
          })
          // Botiq joyda (yurak) siljigan chiziq o'zini kesib o'tmasligi kerak
          .filter((p): p is Vector3 => !!p && base.every((q) => p.distanceTo(q) > grow * 0.97));
  const unique = moved.filter((p, i) => i === 0 || p.distanceTo(moved[i - 1]!) > 1e-3);
  return new CatmullRomCurve3(unique, true).getSpacedPoints(count).slice(0, count);
}

/** Konturning berilgan yo'nalishdagi nuqtasi (daraja: 0 = +X, 90 = +Z). */
export function outlineAt(stone: Stone, degrees: number): Vector3 {
  const angle = (degrees / 180) * Math.PI;
  const way = new Vector3(Math.cos(angle), 0, Math.sin(angle));
  const facing = (p: Vector3) => p.dot(way) / p.length();
  return outline(stone, 0, 240).reduce((best, p) => (facing(p) > facing(best) ? p : best));
}

export const loop = (points: Vector3[], radius: number) =>
  new TubeGeometry(new CatmullRomCurve3(points, true), 120, radius, 10, true);

/** Changaklar o'rni, daraja. */
export const PRONGS: Record<StoneShape, number[]> = {
  ROUND: [30, 90, 150, 210, 270, 330],
  OVAL: [52, 128, 232, 308],
  PRINCESS: [45, 135, 225, 315],
  EMERALD: [52, 128, 232, 308],
  HEART: [90, 18, 162, 236, 304],
  PEAR: [270, 20, 160, 62, 118],
  CUSHION: [45, 135, 225, 315],
};

// Quyidagi geometriyalar birlik o'lchamda (yarim en = 1), so'ng masshtablanadi.

function princess(): BufferGeometry {
  const points: Vector3[] = [new Vector3(0, -0.86, 0)];
  const square = (half: number, y: number, cut: number) => {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        points.push(new Vector3(x * half, y, z * (half - cut)));
        points.push(new Vector3(x * (half - cut), y, z * half));
      }
  };
  square(0.68, 0.27, 0.06);
  square(0.88, 0.16, 0.07);
  square(1, 0.025, 0.05);
  square(1, -0.025, 0.05);
  square(0.66, -0.4, 0.2);
  square(0.3, -0.68, 0.14);
  return new ConvexGeometry(points);
}

/** Zinali kesim: burchaklari kesilgan to'rtburchak, parallel pog'onalar. */
function emeraldCut(): BufferGeometry {
  const points: Vector3[] = [];
  const step = (x: number, z: number, y: number, cut: number) => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        points.push(new Vector3(sx * x, y, sz * (z - cut)));
        points.push(new Vector3(sx * (x - cut), y, sz * z));
      }
  };
  step(0.6, 0.7, 0.29, 0.2);
  step(0.82, 0.87, 0.19, 0.27);
  step(1, 1, 0.03, 0.34);
  step(1, 1, -0.03, 0.34);
  step(0.78, 0.83, -0.34, 0.26);
  step(0.46, 0.6, -0.62, 0.15);
  for (const z of [-0.32, 0.32]) points.push(new Vector3(0, -0.84, z));
  return new ConvexGeometry(points);
}

/** Ixtiyoriy konturli brilliant kesim: jadval, yulduz va pavilon qirralari kontur bo'yicha siljiydi. */
function brilliantOf(points: [number, number][], center: [number, number]): BufferGeometry {
  const out: Vector3[] = [new Vector3(center[0], -0.86, center[1])];
  points.forEach(([x, z], i) => {
    const at = (k: number, y: number) =>
      out.push(new Vector3(center[0] + (x - center[0]) * k, y, center[1] + (z - center[1]) * k));
    at(1, 0.025);
    at(1, -0.025);
    if (i % 2 === 0) at(0.57, 0.3);
    else {
      at(0.8, 0.185);
      at(0.3, -0.62);
    }
  });
  return new ConvexGeometry(out);
}

const ring16 = (shape: StoneShape, offset = 0) =>
  Array.from({ length: 16 }, (_, i) => unitPoint(shape, (i + offset) / 16));

const cache = new Map<string, BufferGeometry[]>();

/** Tosh geometriyasi. Yurak qavariq emas, shuning uchun ikki qavariq bo'lakdan iborat. */
export function gemGeometry({ a, b, mean, shape }: Stone): BufferGeometry[] {
  const key = [shape, a.toFixed(3), b.toFixed(3)].join();
  const known = cache.get(key);
  if (known) return known;
  let parts: BufferGeometry[];
  if (shape === 'PRINCESS') parts = [princess().scale(a, mean, b)];
  else if (shape === 'EMERALD') parts = [emeraldCut().scale(a, mean, b)];
  else if (shape === 'PEAR') parts = [brilliantOf(ring16('PEAR'), [0, 0.18]).scale(a, mean, b)];
  else if (shape === 'CUSHION') parts = [brilliantOf(ring16('CUSHION', 0.5), [0, 0]).scale(a, mean, b)];
  else if (shape === 'HEART') {
    const half = Array.from({ length: 13 }, (_, i) => unitPoint('HEART', i / 24));
    parts = [1, -1].map((side) =>
      brilliantOf(
        half.map(([x, z]): [number, number] => [Math.abs(x) * side, z]),
        [0, 0.05],
      ).scale(a, mean, b),
    );
  } else parts = [createBrilliant().scale(a / 3, mean / 3, b / 3)];
  cache.set(key, parts);
  return parts;
}

/** Tosh materiali bir nechta meshga umumiy: har chizishdan oldin shu meshga moslanadi. */
export function gemMesh(geometry: BufferGeometry, material: ShaderMaterial, code: GemCode): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = `gem-${code}`;
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    aimGem(material, mesh.matrixWorld, camera.position, 1, 0);
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}
