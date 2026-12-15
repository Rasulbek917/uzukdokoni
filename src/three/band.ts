import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

export interface Band {
  radius: number;
  /** Tashqi sirt balandligi va yarim eni, burchakka qarab (0 = tepa) */
  height: (angle: number) => number;
  half: (angle: number) => number;
  /** Kesim ko'rinishi: kichikroq qiymat — tekisroq usti va to'liqroq qirralar */
  side: number;
  rise: number;
  dent?: (angle: number, z: number) => number;
}

/** Tashqi sirtning markazdan masofasi; `v` — en bo'yicha −1…1. */
export function surface(band: Band, angle: number, v: number): number {
  const sine = Math.min(1, Math.abs(v)) ** (1 / band.side);
  const rise = Math.sqrt(1 - sine * sine) ** band.rise;
  const dent = band.dent?.(angle, v * band.half(angle)) ?? 0;
  return band.radius + 0.35 + rise * (band.height(angle) - 0.35 - dent);
}

/** Guruh 0 — tashqi sirt (naqsh shu yerda), 1 — ichki sirt, 2 — `edge` dan chetdagi hoshiya (ikki rangli oltin). */
export function bandGeometry(band: Band, repeat: number, detailed: boolean, edge = 2): BufferGeometry {
  const around = detailed ? 420 : 200;
  const outer = detailed ? 40 : 24;
  const inner = 10;
  const profile = outer + inner;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i <= around; i++) {
    const angle = (i / around) * Math.PI * 2;
    const half = band.half(angle);
    for (let j = 0; j < profile; j++) {
      const turn = -Math.PI / 2 + (j <= outer ? j / outer : 1 + (j - outer) / inner) * Math.PI;
      const v = Math.sign(Math.sin(turn)) * Math.abs(Math.sin(turn)) ** band.side;
      const radius =
        j <= outer
          ? surface(band, angle, v)
          : // Ichki tomon deyarli tekis, chetlari yumaloq
            band.radius + 0.35 * (1 - Math.abs(Math.cos(turn)) ** 0.5);
      positions.push(Math.sin(angle) * radius, Math.cos(angle) * radius, v * half);
      uvs.push((i / around) * repeat, (v + 1) / 2);
    }
  }
  const outside: number[] = [];
  const inside: number[] = [];
  const border: number[] = [];
  const isBorder = (j: number) => {
    const turn = -Math.PI / 2 + ((j + 0.5) / outer) * Math.PI;
    return Math.abs(Math.sin(turn)) ** band.side > edge;
  };
  for (let i = 0; i < around; i++) {
    for (let j = 0; j < profile; j++) {
      const a = i * profile + j;
      const b = i * profile + ((j + 1) % profile);
      (j >= outer ? inside : isBorder(j) ? border : outside).push(a, b, a + profile, b, b + profile, a + profile);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex([...outside, ...inside, ...border]);
  geometry.addGroup(0, outside.length, 0);
  geometry.addGroup(outside.length, inside.length, 1);
  if (border.length) geometry.addGroup(outside.length + inside.length, border.length, 2);
  geometry.computeVertexNormals();
  // Boshi va oxiri ustma-ust: choki ko'rinmasligi uchun normallar tenglashtiriladi.
  const normal = geometry.getAttribute('normal');
  const last = around * profile;
  const [a, b] = [new Vector3(), new Vector3()];
  for (let j = 0; j < profile; j++) {
    a.fromBufferAttribute(normal, j)
      .add(b.fromBufferAttribute(normal, last + j))
      .normalize();
    normal.setXYZ(j, a.x, a.y, a.z);
    normal.setXYZ(last + j, a.x, a.y, a.z);
  }
  return geometry;
}

/** Bolg'a izlari: har nuqta eng yaqin zarba markazigacha bo'lgan masofaga qarab botadi. */
export function hammerDents(radius: number, half: number) {
  const step = 2.1;
  const columns = Math.round((Math.PI * 2 * radius) / step);
  const rows = Math.max(2, Math.round((half * 2) / step) + 1);
  const random = (n: number) => {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  const centers = Array.from({ length: columns * rows }, (_, i) => {
    const row = i % rows;
    return {
      arc: (Math.floor(i / rows) + (row % 2) / 2 + (random(i + 1) - 0.5) * 0.55) * step,
      z: ((row + (random(i + 500) - 0.5) * 0.5) / (rows - 1) - 0.5) * half * 2,
    };
  });
  const length = columns * step;
  return (angle: number, z: number) => {
    const arc = (angle / (Math.PI * 2)) * length;
    // Izlar ustun-ustun joylashgan: eng yaqini faqat qo'shni ustunlardan qidiriladi.
    const column = Math.floor(arc / step);
    let nearest = Infinity;
    for (let i = column - 2; i <= column + 2; i++) {
      const first = ((i + columns) % columns) * rows;
      for (let k = first; k < first + rows; k++) {
        const center = centers[k]!;
        let along = Math.abs(center.arc - arc) % length;
        along = Math.min(along, length - along);
        nearest = Math.min(nearest, along * along + (center.z - z) ** 2);
      }
    }
    return 0.2 - Math.min(0.2, nearest * 0.17);
  };
}

