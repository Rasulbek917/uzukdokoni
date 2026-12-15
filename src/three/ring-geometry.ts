import {
  BufferGeometry,
  CatmullRomCurve3,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  Vector4,
} from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

/** createBrilliant toshining radiusi, mm */
const GIRDLE_RADIUS = 3;

/** Uchlari yumaloq sim: changak va ko'prik qismlari uchun. `radius` uzunlik bo'ylab o'zgaradi. */
export function wire(points: Vector3[], radius: (t: number) => number): BufferGeometry[] {
  const curve = new CatmullRomCurve3(points);
  const steps = 28;
  const sides = 14;
  const tube = new TubeGeometry(curve, steps, 1, sides);
  const position = tube.getAttribute('position');
  const normal = tube.getAttribute('normal');
  for (let i = 0; i <= steps; i++) {
    const scale = radius(i / steps);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      position.setXYZ(
        k,
        position.getX(k) + normal.getX(k) * (scale - 1),
        position.getY(k) + normal.getY(k) * (scale - 1),
        position.getZ(k) + normal.getZ(k) * (scale - 1),
      );
    }
  }
  const caps = [0, 1].map((end) => {
    const cap = new SphereGeometry(radius(end), sides, 10);
    const center = curve.getPointAt(end);
    return cap.translate(center.x, center.y, center.z);
  });
  return [tube, ...caps];
}

/** 57 qirrali yumaloq brilliant: standart nisbatlar (jadval 56 %, toj 15 %, pavilon 43 %). */
export function createBrilliant(): BufferGeometry {
  const R = GIRDLE_RADIUS;
  const crown = R * 0.31;
  const pavilion = R * 0.87;
  const table = R * 0.56;
  const girdle = R * 0.025;
  const points: Vector3[] = [new Vector3(0, -pavilion, 0)];
  const add = (radius: number, step: number, y: number) => {
    const angle = (step * Math.PI) / 8;
    points.push(new Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  };
  // Oraliq nuqtalar asosiy qirralar tekisligida yotadi, shuning uchun qirralar tekis chiqadi.
  const middle = R * 0.77;
  const middleX = middle * Math.cos(Math.PI / 8);
  const middleY = girdle + (crown - girdle) * (1 - (middleX - table) / (R - table));
  const lower = R * 0.24;
  const lowerY = -pavilion + (pavilion - girdle) * ((lower * Math.cos(Math.PI / 8)) / R);
  for (let k = 0; k < 16; k++) {
    add(R, k, girdle);
    add(R, k, -girdle);
    if (k % 2 === 0) add(table, k, crown);
    else {
      add(middle, k, middleY);
      add(lower, k, lowerY);
    }
  }
  return new ConvexGeometry(points);
}

/** Qavariq toshning qirra tekisliklari (xyz = normal, w = masofa). Shader nurni shular orasida yuritadi. */
export function facetPlanes(geometry: BufferGeometry): Vector4[] {
  const position = geometry.getAttribute('position');
  const planes: Vector4[] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const normal = b.cross(c);
    if (normal.lengthSq() < 1e-10) continue;
    normal.normalize();
    const distance = normal.dot(a);
    const known = planes.some(
      (p) =>
        p.x * normal.x + p.y * normal.y + p.z * normal.z > 0.9999 &&
        Math.abs(p.w - distance) < 1e-3,
    );
    if (!known) planes.push(new Vector4(normal.x, normal.y, normal.z, distance));
  }
  return planes;
}
