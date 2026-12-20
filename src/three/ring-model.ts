import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Engraving, GemCode, MetalCode, RingLook } from '@/lib/ring-look';
import { bandGeometry, hammerDents, surface, type Band } from './band';
import { createGemMaterial } from './gem-material';
import { gemGeometry, gemMesh, loop, OPTICS, outline, outlineAt, PRONGS, stoneSize, type Stone } from './gems';
import { engravingRelief, patternRelief, type Relief } from './ornament';
import { facetPlanes, wire } from './ring-geometry';
import { METAL_COLORS } from './studio';

/*
 * Dasturiy uzuk modeli: katalog suratlari, 360° kadrlar, GLB fayllar va konstruktor uchun yagona manba.
 * O'lchamlar millimetrda. Uzuk XY tekisligida turadi, tosh +Y tomonda, barmoq o'qi Z.
 * Mahsulotga haqiqiy GLB yuklansa, saytda shu model o'rniga GLB ko'rsatiladi.
 */
export interface RingModel {
  group: Group;
  top: number;
  bottom: number;
  /** Eng katta gorizontal kenglik, mm (juftlikda ikkala uzuk) */
  span: number;
  setMetal: (metal: MetalCode, accent?: MetalCode | null) => void;
  dispose: () => void;
}

/** Ikki rangli halqada hoshiya boshlanadigan joy (en bo'yicha ulush) */
const EDGE = 0.58;

/** Halqaning ichki sirtidagi gravyura tasmasi (pastki qismida). */
function engravingStrip(band: Band, { text }: Engraving, relief: Relief) {
  const half = band.half(Math.PI);
  const radius = band.radius;
  const height = Math.min(half * 1.5, 3.4, (radius * 2.3) / relief.aspect);
  const length = height * relief.aspect;
  const along = Math.max(24, text.length * 8);
  const across = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= along; i++) {
    const angle = Math.PI - ((i / along - 0.5) * length) / radius;
    for (let j = 0; j <= across; j++) {
      const r = radius - 0.012;
      positions.push(Math.sin(angle) * r, Math.cos(angle) * r, -(j / across - 0.5) * height);
      uvs.push(i / along, j / across);
      if (i < along && j < across) {
        const a = i * (across + 1) + j;
        const b = a + across + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Tosh konturi bo'ylab devor: har qatlam — siljish, masshtab va balandlik. */
export function collar(stone: Stone, layers: { grow: number; scale?: number; y: number }[]): BufferGeometry {
  const count = 96;
  const positions: number[] = [];
  const indices: number[] = [];
  layers.forEach(({ grow, scale = 1, y }, row) => {
    outline(stone, grow, count).forEach((p, i) => {
      positions.push(p.x * scale, y, p.z * scale);
      if (row === 0) return;
      const a = (row - 1) * count + i;
      const b = (row - 1) * count + ((i + 1) % count);
      indices.push(a, b, a + count, b, b + count, a + count);
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Tosh atrofidagi changaklar. `foot` — pastki uchi, tosh masshtabida. */
export function prongs(
  out: BufferGeometry[],
  stone: Stone,
  degrees: number[],
  girdle: number,
  s: number,
  reach: number,
  foot = -3.6,
) {
  for (const angle of degrees) {
    const edge = outlineAt(stone, angle);
    const at = (factor: number, y: number) =>
      new Vector3(edge.x * reach * factor, girdle + y * s, edge.z * reach * factor);
    out.push(
      ...wire(
        [at(0.17, foot), at(0.42, foot * 0.72), at(0.78, -1.15), at(1.04, -0.15), at(1.03, 0.45), at(0.9, 0.74)],
        (t) => (0.36 - 0.06 * Math.sin(t * Math.PI)) * Math.max(s, 0.6),
      ),
    );
  }
}

/** Markaziy tosh atrofidagi mayda brilliantlar va ularning o'rindig'i. */
export function halo(
  stone: Stone,
  level: number,
  solid: BufferGeometry[],
  beads: { at: Vector3; radius: number }[],
  add: (accent: Stone, x: number, y: number, z: number) => void,
) {
  const accent = stoneSize('ROUND', 0.0062); // radiusi ~0,6 mm
  const ring = outline(stone, 0.86, 360);
  const length = ring.reduce((sum, p, i) => sum + p.distanceTo(ring[(i + 1) % 360]!), 0);
  const count = Math.round(length / (accent.a * 2.16));
  const places = outline(stone, 0.86, count);
  places.forEach(({ x, z }, i) => {
    add(accent, x, level, z);
    const next = places[(i + 1) % count]!;
    const middle = new Vector3((x + next.x) / 2, 0, (z + next.z) / 2);
    const outward = new Vector3(next.z - z, 0, x - next.x).normalize();
    for (const shift of [-0.42, 0.42])
      beads.push({ at: middle.clone().addScaledVector(outward, shift).setY(level + 0.1), radius: 0.14 });
  });
  const seat = (grow: number, y: number, thick: number, flat: number) => {
    const tube = loop(outline(stone, grow, 96), thick).scale(1, flat, 1);
    solid.push(tube.translate(0, y, 0));
  };
  seat(0.86, level - 0.52, 0.5, 0.55);
  seat(0.86 + accent.a + 0.04, level - 0.16, 0.15, 1.6);
  seat(0.86 - accent.a - 0.04, level - 0.16, 0.13, 1.4);
}

export function createRingModel(look: RingLook): RingModel {
  const main = createSingle(look);
  if (!look.pair) return main;

  const { pair, ...base } = look;
  const second = createSingle({ ...base, ...pair });
  const group = new Group();
  const bottom = Math.min(main.bottom, second.bottom);
  // Juft uzuklar yonma-yon, biri sal orqada va burilgan holda turadi.
  const shift = (main.span + second.span) / 4;
  main.group.position.set(shift * 0.86, bottom - main.bottom, 3.4);
  main.group.rotation.y = -0.16;
  second.group.position.set(-shift * 0.86, bottom - second.bottom, -3.4);
  second.group.rotation.y = 0.3;
  group.add(main.group, second.group);
  return {
    group,
    bottom,
    top: Math.max(main.top + bottom - main.bottom, second.top + bottom - second.bottom),
    span: main.span / 2 + second.span / 2 + shift * 1.72,
    setMetal(metal, accent) {
      main.setMetal(metal, accent);
      second.setMetal(pair.metal ?? metal, accent);
    },
    dispose() {
      main.dispose();
      second.dispose();
    },
  };
}

function createSingle(look: RingLook): RingModel {
  const { shape, size, width, stone: gemLook } = look;
  const radius = size / 2;
  const group = new Group();
  const owned: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(item: T): T => {
    owned.push(item);
    return item;
  };
  const tones: Record<'main' | 'accent', MeshStandardMaterial[]> = { main: [], accent: [] };
  const metalMaterial = (tone: 'main' | 'accent', relief?: Relief | null) => {
    const code = tone === 'accent' && look.accent ? look.accent : look.metal;
    const material = own(
      new MeshStandardMaterial({
        color: METAL_COLORS[code],
        metalness: 1,
        roughness: 0.15,
        ...(relief && { map: relief.color, normalMap: relief.normal }),
      }),
    );
    tones[tone].push(material);
    return material;
  };
  const polished = metalMaterial('main');
  const accented = metalMaterial('accent');
  const solid: BufferGeometry[] = []; // tosh o'rnatilgan metall qismlar (ikkinchi rangda bo'lishi mumkin)
  const beads: { at: Vector3; radius: number }[] = [];

  const gemMaterials = new Map<string, ReturnType<typeof createGemMaterial>>();
  const addStone = (stone: Stone, code: GemCode, bounces: number, place: (mesh: Mesh) => void) => {
    gemGeometry(stone).forEach((geometry, part) => {
      const key = [stone.shape, stone.a, code, part].join();
      const material =
        gemMaterials.get(key) ?? own(createGemMaterial(facetPlanes(geometry), bounces, OPTICS[code]));
      gemMaterials.set(key, material);
      const mesh = gemMesh(geometry, material, code);
      place(mesh);
      group.add(mesh);
    });
  };

  const towardsTop = (angle: number) => Math.max(0, Math.cos(angle)) ** 3;
  let band: Band;
  let top: number;

  if (shape === 'ETERNITY' && gemLook) {
    const unit = stoneSize(gemLook.shape, 1);
    const circle = Math.PI * 2 * (radius + 1.1);
    const count = Math.round((circle / (unit.a * 2.08 * Math.cbrt(gemLook.carat))) ** 1.5);
    const small = stoneSize(gemLook.shape, gemLook.carat / count);
    const { a, b, mean } = small;
    const half = Math.max(b + 0.36, width / 2);
    band = { radius, height: () => 0.5 + a * 0.45, half: () => half, side: 0.45, rise: 0.45 };
    const girdle = radius + 0.45 + mean * 0.87;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      addStone(small, gemLook.type, 3, (mesh) => {
        mesh.position.set(Math.sin(angle) * girdle, Math.cos(angle) * girdle, 0);
        mesh.rotation.z = -angle;
      });
      const between = angle + Math.PI / count;
      for (const z of [-0.62, 0.62])
        beads.push({
          at: new Vector3(
            Math.sin(between) * (girdle + mean * 0.1),
            Math.cos(between) * (girdle + mean * 0.1),
            z * b,
          ),
          radius: 0.13 + a * 0.06,
        });
    }
    for (const z of [-1, 1]) {
      const rail = Array.from({ length: 64 }, (_, i) => {
        const angle = (i / 64) * Math.PI * 2;
        return new Vector3(Math.sin(angle) * (girdle - 0.08), Math.cos(angle) * (girdle - 0.08), z * (b + 0.16));
      });
      solid.push(new TubeGeometry(new CatmullRomCurve3(rail, true), 200, 0.2, 10, true));
    }
    top = girdle + mean * 0.31;
  } else if (shape === 'PLAIN' || !gemLook) {
    const half = width / 2;
    band = { radius, height: () => 1.55, half: () => half, side: 0.62, rise: 0.62 };
    if (look.accent)
      band.dent = (_, z) => 0.16 * Math.exp(-(((Math.abs(z) / half - EDGE) / 0.045) ** 2));
    top = radius + 1.55;
  } else {
    const taper = 0.2 + (width - 2) * 0.07;
    band = {
      radius,
      height: (angle) => 1.65 - 0.2 * towardsTop(angle),
      half: (angle) => (width / 2) * (1 - taper * towardsTop(angle)),
      side: 0.76,
      rise: 0.9,
    };
    const stone = stoneSize(gemLook.shape, gemLook.carat);
    const { mean } = stone;
    const s = mean / 3;
    let girdle: number;

    if (shape === 'BEZEL') {
      // Tosh past o'rnatiladi va uni yaxlit gardish o'rab turadi.
      girdle = radius + 1.3 + mean * 0.62;
      const wall = 0.3 + 0.12 * s;
      solid.push(
        collar(stone, [
          { grow: 0.01, scale: 0.97, y: girdle + 0.02 },
          { grow: 0.02, scale: 0.955, y: girdle + 0.2 * s + 0.05 },
          { grow: wall * 0.45, y: girdle + 0.2 * s + 0.1 },
          { grow: wall, y: girdle + 0.1 * s },
          { grow: wall, y: girdle - 0.4 * s },
          { grow: wall * 0.7, scale: 0.94, y: girdle - mean * 0.55 },
          { grow: wall * 0.4, scale: 0.82, y: radius + 0.9 },
        ]),
      );
    } else {
      const base = radius + 1.45;
      girdle = base + 3.55 * s;
      const places = shape === 'HALO' && stone.shape === 'ROUND' ? PRONGS.OVAL : PRONGS[stone.shape];
      prongs(solid, stone, places, girdle, s, 1);
      for (const side of [-1, 1])
        solid.push(
          ...wire(
            [
              new Vector3(side * Math.sin(0.95) * (radius + 0.7), Math.cos(0.95) * (radius + 0.7), 0),
              new Vector3(side * Math.sin(0.72) * (radius + 1), Math.cos(0.72) * (radius + 1), 0),
              new Vector3(side * 3.9 * Math.min(s, 1.15), base + 0.05, 0),
              new Vector3(side * 2.5 * s, base + 1.3 * s, 0),
              new Vector3(side * 1.72 * s, base + 2.15 * s, 0),
            ],
            (t) => 0.62 - 0.28 * t,
          ),
        );
      const rail = outline(stone, 0, 48).map(({ x, z }) => new Vector3(x * 0.65, girdle - 1.55 * s, z * 0.65));
      solid.push(loop(rail, 0.24 * s));
    }
    addStone(stone, gemLook.type, 5, (mesh) => mesh.position.setY(girdle));

    if (shape === 'HALO') {
      halo(stone, girdle - 0.12, solid, beads, (accent, x, y, z) =>
        addStone(accent, 'DIAMOND', 3, (mesh) => mesh.position.set(x, y, z)),
      );
    }

    if (look.sides) {
      const side = stoneSize('ROUND', Math.max(0.06, gemLook.carat * 0.3));
      const gap = shape === 'HALO' ? 1.7 : 0.25;
      const x = stone.a + side.a + gap;
      const ss = side.mean / 3;
      const floor = Math.sqrt(Math.max(0, (radius + 1.2) ** 2 - x * x));
      const y = Math.max(floor + side.mean * 0.95, girdle - 1.1 * s - 0.5);
      for (const way of [-1, 1]) {
        addStone(side, look.sides, 4, (mesh) => {
          mesh.position.set(way * x, y, 0);
          mesh.rotation.z = -way * 0.22;
        });
        const parts: BufferGeometry[] = [];
        prongs(parts, side, PRONGS.CUSHION, 0, ss, 1, (floor - y) / ss);
        parts.push(loop(outline(side, 0, 40).map((p) => new Vector3(p.x * 0.7, -1.3 * ss, p.z * 0.7)), 0.24 * ss));
        for (const part of parts) solid.push(part.rotateZ(-way * 0.22).translate(way * x, y, 0));
      }
    }
    top = girdle + mean * 0.31 + (shape === 'BEZEL' ? 0.05 : 0.3);
  }

  if (look.pattern === 'hammered') {
    const groove = band.dent;
    const hammered = hammerDents(radius + 1.6, width / 2);
    band.dent = groove ? (angle, z) => Math.max(groove(angle, z), hammered(angle, z)) : hammered;
  }

  // Yelkalardagi mayda brilliantlar
  if (look.pave && shape !== 'ETERNITY') {
    const small = stoneSize('ROUND', 0.007 + Math.min(width, 4) * 0.0035);
    const step = (small.a * 2.1) / (radius + 1.5);
    const from =
      shape === 'PLAIN' ? -step * 5 : 0.36 + (gemLook?.carat ?? 0) * 0.12 + (look.sides ? 0.22 : 0);
    const places =
      shape === 'PLAIN'
        ? Array.from({ length: 11 }, (_, i) => from + i * step)
        : [-1, 1].flatMap((side) => Array.from({ length: 7 }, (_, i) => side * (from + i * step)));
    for (const angle of places) {
      const r = surface(band, angle, 0) - small.mean * 0.02;
      addStone(small, 'DIAMOND', 3, (mesh) => {
        mesh.position.set(Math.sin(angle) * r, Math.cos(angle) * r, 0);
        mesh.rotation.z = -angle;
      });
      for (const dz of [-1, 1])
        for (const turn of [-0.5, 0.5]) {
          const beside = angle + turn * step;
          const z = dz * small.a * 0.74;
          const at = surface(band, beside, z / band.half(beside)) + 0.07;
          beads.push({ at: new Vector3(Math.sin(beside) * at, Math.cos(beside) * at, z), radius: 0.15 });
        }
    }
  }

  // Mijoz o'zi joylagan toshlar: halqa sirtiga o'tiradi, to'rtta donador changak bilan
  look.extras?.forEach(({ type, carat, angle, offset }, index) => {
    const small = stoneSize('ROUND', carat);
    const v = Math.max(-0.9, Math.min(0.9, offset));
    const r = surface(band, angle, v) - small.mean * 0.02;
    const z = v * band.half(angle);
    const tilt = Math.asin(Math.max(-0.6, Math.min(0.6, v * 0.6)));
    addStone(small, type, 3, (mesh) => {
      mesh.position.set(Math.sin(angle) * r, Math.cos(angle) * r, z);
      mesh.rotation.set(tilt, 0, -angle, 'ZXY');
      mesh.userData.extra = index;
    });
    const step = small.a / (radius + 1.5);
    for (const [da, dz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const at = angle + da * step * 0.78;
      const bz = z + dz * small.a * 0.74;
      const br = surface(band, at, Math.max(-1, Math.min(1, bz / band.half(at)))) + 0.05;
      beads.push({ at: new Vector3(Math.sin(at) * br, Math.cos(at) * br, bz), radius: 0.12 + small.a * 0.05 });
    }
  });

  // Naqsh va hoshiya
  const outerRadius = surface(band, Math.PI, 0);
  const relief = look.pattern && shape !== 'ETERNITY' ? patternRelief(look.pattern) : null;
  const repeat = relief
    ? Math.round((Math.PI * 2 * outerRadius) / (band.half(Math.PI) * 2 * relief.aspect))
    : 1;
  if (look.milgrain) {
    const v = shape === 'ETERNITY' ? 1 : 0.86;
    const bead = shape === 'PLAIN' ? 0.22 : 0.16;
    const count = Math.round((Math.PI * 2 * outerRadius) / (bead * 2.05));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const r = surface(band, angle, v * 0.98);
      for (const side of [-1, 1])
        beads.push({
          at: new Vector3(Math.sin(angle) * r, Math.cos(angle) * r, side * v * band.half(angle)),
          radius: bead,
        });
    }
  }
  const twoTone = !!look.accent && shape === 'PLAIN';
  group.add(
    new Mesh(
      own(bandGeometry(band, repeat, look.pattern === 'hammered' || twoTone, twoTone ? EDGE : 2)),
      [relief ? metalMaterial('main', relief) : polished, polished, accented] as Material[],
    ),
  );

  if (look.engraving?.text) {
    const texture = engravingRelief(look.engraving);
    group.add(new Mesh(own(engravingStrip(band, look.engraving, texture)), metalMaterial('main', texture)));
  }
  if (solid.length > 0) {
    const merged = mergeGeometries(
      solid.map((part) => {
        part.deleteAttribute('uv');
        return part;
      }),
    );
    for (const part of solid) part.dispose();
    group.add(new Mesh(own(merged), accented));
  }
  if (beads.length > 0) {
    const round = own(beads.length > 150 ? new IcosahedronGeometry(1, 2) : new SphereGeometry(1, 14, 10));
    const mesh = own(new InstancedMesh(round, accented, beads.length));
    const matrix = new Matrix4();
    beads.forEach(({ at, radius: r }, i) => {
      mesh.setMatrixAt(i, matrix.makeScale(r, r, r).setPosition(at));
    });
    group.add(mesh);
  }

  return {
    group,
    top,
    bottom: -outerRadius,
    span: outerRadius * 2,
    setMetal(metal, accent = look.accent) {
      for (const material of tones.main) material.color = METAL_COLORS[metal];
      for (const material of tones.accent) material.color = METAL_COLORS[accent ?? metal];
    },
    dispose() {
      for (const item of owned) item.dispose();
    },
  };
}
