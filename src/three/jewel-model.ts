import {
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GemCode, MetalCode, Pattern, RingLook, StoneShape } from '@/lib/ring-look';
import { createGemMaterial } from './gem-material';
import { gemGeometry, gemMesh, loop, OPTICS, outline, PRONGS, stoneSize, type Stone } from './gems';
import { patternRelief, type Relief } from './ornament';
import { facetPlanes } from './ring-geometry';
import { collar, createRingModel, halo, prongs } from './ring-model';
import { STAGE_FOV } from './ring-stage';
import { METAL_COLORS } from './studio';

/*
 * Bilaguzuk va marjonlar: suratlar uchun model (scripts/render-images.mjs). Uzuklar bilan bir xil oltin, tosh va studiya.
 * O'lchamlar millimetrda. Buyum stol ustida (XZ tekisligida) yotadi, tomoshabin +Z tomonda.
 */

/** CABLE — ankor, CURB — panser, FIGARO — uchta qisqa va bitta uzun halqa, ROPE — arqon, SNAKE — ilon, CLIP — cho'zinchoq halqa, BALL — donador */
export type ChainStyle = 'CABLE' | 'CURB' | 'FIGARO' | 'ROPE' | 'SNAKE' | 'CLIP' | 'BALL';
type Gem = { type: GemCode; shape: StoneShape; carat: number };

export type Pendant =
  | { shape: 'SOLITAIRE' | 'HALO' | 'BEZEL'; stone: Gem }
  | { shape: 'MEDAL'; radius: number; pattern: Pattern; stone?: Gem }
  | { shape: 'HEART' | 'CRESCENT' | 'STAR'; radius: number; stone?: Gem };

export interface JewelLook {
  kind: 'BRACELET' | 'NECKLACE';
  /** Zanjir yoki halqa eni, mm */
  width: number;
  chain?: ChainStyle;
  /** Uzluksiz tosh qatori; `carat` — bitta tosh vazni */
  tennis?: Gem;
  /** Zanjir oralig'idagi gardishli toshlar */
  stations?: Gem & { count: number };
  pendant?: Pendant;
  /** Yaxlit bilaguzuk: uzuk modelining 1,5 barobar kattasi */
  bangle?: Omit<RingLook, 'metal' | 'accent' | 'size'>;
  /** Ochiq bilaguzuk; uchlarida tosh yoki shar */
  cuff?: { stone?: Gem };
  stone?: Gem | null;
}

export type JewelView = 'side' | 'stone' | 'band';
export interface JewelModel {
  group: Group;
  /** Studiyani og'dirish: yuqoridan qaralganda oltin faqat oq shiftni emas, to'q devorni ham aks ettiradi */
  tilt: number;
  view: (view: JewelView) => { position: Vector3; target: Vector3 };
  dispose: () => void;
}

const UP = new Vector3(0, 1, 0);
const BANGLE = 1.5;

/** Cho'zinchoq halqa, XZ tekisligida. `round` — uchlarining yumaloqligi, `flat` — simning yassiligi. */
function link(length: number, width: number, wire: number, flat = 1) {
  const r = width / 2 - wire;
  const straight = Math.max(0, length / 2 - width / 2);
  const points: Vector3[] = [];
  for (const end of [1, -1])
    for (let i = 0; i <= 8; i++) {
      const angle = end * (Math.PI / 2) - (i / 8) * Math.PI;
      points.push(new Vector3(end * straight + Math.cos(angle) * r, 0, Math.sin(angle) * r));
    }
  const clean = points.filter((p, i) => p.distanceTo(points[(i + 1) % points.length]!) > 1e-3);
  return new TubeGeometry(new CatmullRomCurve3(clean, true, 'centripetal'), 56, wire, 12, true).scale(1, flat, 1);
}

interface Track {
  length: number;
  at: (s: number) => { p: Vector3; t: Vector3; face: Vector3 };
}

/** Egri chiziq bo'ylab teng yuradigan yo'l. Bilaguzukda yuz tomoni tashqariga, marjonda yuqoriga qaraydi. */
function track(curve: CatmullRomCurve3, outward: boolean): Track {
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength();
  return {
    length,
    at(s) {
      const u = (((s / length) % 1) + 1) % 1;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u);
      return { p, t, face: outward ? new Vector3().crossVectors(t, UP).normalize() : UP.clone() };
    },
  };
}

const basis = ({ p, t, face }: ReturnType<Track['at']>) =>
  new Matrix4().makeBasis(t, face, new Vector3().crossVectors(t, face)).setPosition(p);

/** To'rdan ikki tomonlama bo'rtiq sirt: `at` yuza nuqtasini, `rise` balandligini beradi. */
function dome(rows: number, cols: number, at: (u: number, v: number) => [x: number, z: number, y: number]) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const side of [1, -1]) {
    const start = positions.length / 3;
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const [x, z, y] = at(i / rows, j / cols);
        positions.push(x, y * side, z);
        if (i === rows || j === cols) continue;
        const q = start + i * (cols + 1) + j;
        const [m, n, o] = [q + cols + 1, q + 1, q + cols + 2];
        if (side > 0) indices.push(q, n, m, n, o, m);
        else indices.push(q, m, n, n, m, o);
      }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry.toNonIndexed();
}

/** Bo'rtiq yurak: uchi +Z tomonda. */
const heart = (r: number, high: number) =>
  dome(48, 160, (u, v) => {
    const a = v * Math.PI * 2;
    const x = Math.sin(a) ** 3 * r;
    const z = (-(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * r) / 16;
    const k = Math.sin((u * Math.PI) / 2);
    return [x * k, z * k, high * Math.cos((u * Math.PI) / 2) ** 0.8];
  });

/** Yarim oy: `u` — uchidan uchigacha, `v` — eni bo'ylab. */
function crescent(r: number, high: number) {
  const inner = r * 0.8;
  const shift = r * 0.36;
  const x = (r * r - inner * inner + shift * shift) / (2 * shift);
  const [outer, near] = [Math.acos(x / r), Math.acos((x - shift) / inner)];
  const edge = (u: number) => {
    const a = outer + u * (Math.PI - outer) * 2;
    const b = near + u * (Math.PI - near) * 2;
    return [new Vector2(Math.cos(a) * r, Math.sin(a) * r), new Vector2(shift + Math.cos(b) * inner, Math.sin(b) * inner)] as const;
  };
  const widest = edge(0.5)[0].distanceTo(edge(0.5)[1]);
  const at = (u: number, v: number): [number, number, number] => {
    const [p, q] = edge(u);
    const wide = p.distanceTo(q) / widest;
    const spot = p.clone().lerp(q, (1 - Math.cos(v * Math.PI)) / 2);
    return [spot.x, spot.y, high * Math.sqrt(wide) * Math.sin(v * Math.PI) ** 0.85];
  };
  return { geometry: dome(140, 24, at), at, wide: (u: number) => edge(u)[0].distanceTo(edge(u)[1]) };
}

/** Sakkiz qirrali yulduz: ikkita ustma-ust kvadrat. */
function starShape(r: number) {
  return new Shape(
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const d = i % 2 ? r * 0.765 : r;
      return new Vector2(Math.cos(a) * d, Math.sin(a) * d);
    }),
  );
}

export function createJewelModel(look: JewelLook, metal: MetalCode): JewelModel {
  const group = new Group();
  const owned: { dispose: () => void }[] = [];
  const own = <T extends { dispose: () => void }>(item: T): T => {
    owned.push(item);
    return item;
  };
  const gold = (relief?: Relief) =>
    own(new MeshStandardMaterial({ color: METAL_COLORS[metal], metalness: 1, roughness: 0.15, ...(relief && { map: relief.color, normalMap: relief.normal }) }));
  const polished = gold();
  const solid: BufferGeometry[] = [];
  const beads: { at: Vector3; radius: number }[] = [];
  const materials = new Map<string, ReturnType<typeof createGemMaterial>>();
  const addStone = (stone: Stone, code: GemCode, bounces: number, matrix: Matrix4) => {
    gemGeometry(stone).forEach((geometry, part) => {
      const key = [stone.shape, stone.a, code, part].join();
      const material = materials.get(key) ?? own(createGemMaterial(facetPlanes(geometry), bounces, OPTICS[code]));
      materials.set(key, material);
      const mesh = gemMesh(geometry, material, code);
      mesh.applyMatrix4(matrix);
      group.add(mesh);
    });
  };
  const instances = (geometry: BufferGeometry, matrices: Matrix4[]) => {
    if (!matrices.length) return;
    const mesh = own(new InstancedMesh(own(geometry), polished, matrices.length));
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    group.add(mesh);
  };
  const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

  /** Gardishli tosh; markazi `matrix` boshida, yuzi +Y tomonda. */
  const bezel = (gem: Gem, matrix: Matrix4) => {
    const stone = stoneSize(gem.shape, gem.carat);
    const s = stone.mean / 3;
    const wall = 0.26 + 0.12 * s;
    solid.push(
      collar(stone, [
        { grow: 0.01, scale: 0.97, y: 0.02 },
        { grow: 0.02, scale: 0.955, y: 0.2 * s + 0.05 },
        { grow: wall * 0.45, y: 0.2 * s + 0.1 },
        { grow: wall, y: 0.1 * s },
        { grow: wall, y: -0.4 * s },
        { grow: wall * 0.7, scale: 0.94, y: -stone.mean * 0.6 },
        { grow: 0, scale: 0.3, y: -stone.mean * 0.72 },
      ]).applyMatrix4(matrix),
    );
    addStone(stone, gem.type, 5, matrix);
    return stone;
  };

  const { width } = look;
  let path: Track | null = null;

  if (look.bangle) {
    const ring = own(createRingModel({ ...look.bangle, size: 60 / BANGLE, metal }));
    ring.group.rotation.x = Math.PI / 2;
    ring.group.scale.setScalar(BANGLE);
    ring.group.position.y = (look.bangle.width * BANGLE) / 2;
    const holder = new Group();
    holder.add(ring.group);
    group.add(holder);
  } else if (look.cuff) {
    // Ochiq bilaguzuk: oldida oraliq, uchlari bir oz yo'g'onroq
    const gap = 0.2;
    const r = width / 2;
    const tip = look.cuff.stone ? stoneSize(look.cuff.stone.shape, look.cuff.stone.carat) : null;
    const points = Array.from({ length: 80 }, (_, i) => {
      const a = gap + (i / 79) * (Math.PI * 2 - gap * 2);
      return new Vector3(Math.sin(a) * 31, r + 0.6, Math.cos(a) * 26);
    });
    const tube = new TubeGeometry(new CatmullRomCurve3(points), 320, r, 28);
    solid.push(tube);
    for (const end of [0, 79]) {
      const at = points[end]!;
      const way = at.clone().sub(points[end ? 78 : 1]!).normalize();
      if (tip && look.cuff.stone) {
        const side = new Vector3().crossVectors(way, UP).normalize();
        const seat = new Matrix4().makeBasis(side, way, new Vector3().crossVectors(side, way));
        solid.push(new CylinderGeometry(tip.mean * 0.9, r, 2.4, 32).applyMatrix4(seat.clone().setPosition(at.clone().addScaledVector(way, 0.9))));
        bezel(look.cuff.stone, seat.clone().setPosition(at.clone().addScaledVector(way, 2 + tip.mean * 0.5)));
      } else beads.push({ at: at.clone().addScaledVector(way, r * 0.9), radius: r * 1.75 });
    }
  } else {
    const bracelet = look.kind === 'BRACELET';
    const height = look.tennis ? stoneSize(look.tennis.shape, look.tennis.carat).b + 0.3 : width / 2;
    const points = bracelet
      ? // Yumshoq bilaguzuk stolda bir oz noto'g'ri oval bo'lib turadi
        Array.from({ length: 28 }, (_, i) => {
          const a = (i / 28) * Math.PI * 2;
          return new Vector3(Math.sin(a) * (31 + 0.9 * Math.sin(2 * a + 0.6)), height, Math.cos(a) * (25 + 0.7 * Math.cos(3 * a)));
        })
      : (look.pendant
          ? [[0, 0], [9, -10], [25, -30], [46, -62], [58, -95], [49, -127], [24, -146]]
          : [[0, 0], [22, -3.4], [43, -17], [58, -42], [63, -74], [54, -108], [30, -134]]
        )
          .flatMap(([x, z], i, all) => [new Vector3(x, height, z), ...(i === all.length - 1 ? [new Vector3(0, height, z! - 8)] : [])])
          .reduce<Vector3[]>((all, p, i, half) => [...all, p, ...(i === half.length - 1 ? half.slice(1, -1).reverse().map((q) => new Vector3(-q.x, q.y, q.z)) : [])], []);
    path = track(new CatmullRomCurve3(points, true, 'centripetal'), bracelet);
    const { length, at } = path;
    const stations: number[] = [];
    let gap = 0;
    if (look.stations) {
      const { count, ...gem } = look.stations;
      const stone = stoneSize(gem.shape, gem.carat);
      gap = stone.a + 0.55;
      for (let i = 0; i < count; i++) {
        // Qulfga to'g'ri kelmasligi uchun orqa tomonda tosh yo'q
        const s = ((i - (count - 1) / 2) / count) * length * 0.94;
        stations.push(s);
        const frame = at(s);
        bezel(gem, basis(frame).multiply(move(0, width * 0.2, 0)));
        for (const side of [-1, 1]) solid.push(new TorusGeometry(0.62, 0.2, 10, 24).rotateX(Math.PI / 2).applyMatrix4(basis(at(s + side * (stone.a + 0.75)))));
      }
    }
    const free = (s: number, half: number) => stations.every((x) => Math.abs(((s - x + length * 1.5) % length) - length / 2) > gap + half * 0.4);

    if (look.tennis) {
      const stone = stoneSize(look.tennis.shape, look.tennis.carat);
      const pitch = stone.a * 2 + 0.34;
      const count = Math.round(length / pitch);
      const base: Matrix4[] = [];
      const joint: Matrix4[] = [];
      for (let i = 0; i < count; i++) {
        const frame = basis(at((i / count) * length));
        addStone(stone, look.tennis.type, 4, frame);
        base.push(frame);
        joint.push(basis(at(((i + 0.5) / count) * length)).multiply(move(0, -stone.mean * 0.5, 0)));
        for (const x of [-1, 1])
          for (const z of [-1, 1])
            beads.push({ at: new Vector3(x * stone.a * 0.86, stone.mean * 0.12, z * stone.b * 0.8).applyMatrix4(frame), radius: 0.2 + stone.mean * 0.07 });
      }
      const cup = collar(stone, [
        { grow: 0.02, scale: 0.97, y: -0.12 * stone.mean },
        { grow: 0.2, scale: 1, y: -0.12 * stone.mean },
        { grow: 0.2, scale: 1, y: -0.5 * stone.mean },
        { grow: 0.1, scale: 0.8, y: -0.82 * stone.mean },
        { grow: 0, scale: 0.2, y: -0.86 * stone.mean },
      ]);
      instances(cup, base);
      instances(new CylinderGeometry(0.42, 0.42, stone.b * 1.1, 12).rotateX(Math.PI / 2), joint);
    } else {
      const style = look.chain ?? 'CABLE';
      const all = (pitch: number) => {
        const count = Math.round(length / pitch / 2) * 2;
        return Array.from({ length: count }, (_, i) => (i / count) * length).map((s, i) => ({ s, i })).filter(({ s }) => free(s, pitch));
      };
      if (style === 'CABLE' || style === 'CLIP') {
        const long = width * (style === 'CLIP' ? 3.4 : 1.45);
        const wire = width * (style === 'CLIP' ? 0.15 : 0.15);
        const spot = new Matrix4();
        instances(link(long, width, wire), all(long - wire * 4.1).map(({ s, i }) => basis(at(s)).multiply(spot.clone().makeRotationX(style === 'CLIP' ? (i % 2 ? 1.35 : 0.12) : i % 2 ? 0.85 : -0.72))));
      } else if (style === 'CURB' || style === 'FIGARO') {
        const wire = width * 0.2;
        const short = width * 1.3;
        const pitch = short - wire * 3.3;
        const turn = new Matrix4().makeRotationY(0.42).multiply(new Matrix4().makeRotationZ(0.3)).multiply(new Matrix4().makeRotationX(0.22));
        if (style === 'CURB') instances(link(short, width, wire, 0.9), all(pitch).map(({ s }) => basis(at(s)).multiply(turn)));
        else {
          const long = width * 2.35;
          const step = long - wire * 3.3;
          const group4 = pitch * 3 + step;
          const count = Math.round(length / group4);
          const unit = length / count / group4;
          const small: Matrix4[] = [];
          const big: Matrix4[] = [];
          const lay = new Matrix4().makeRotationY(0.12).multiply(new Matrix4().makeRotationZ(0.12)).multiply(new Matrix4().makeRotationX(0.22));
          for (let i = 0; i < count; i++) {
            const start = (i * length) / count;
            for (let k = 0; k < 3; k++) small.push(basis(at(start + (k + 0.5) * pitch * unit)).multiply(turn));
            big.push(basis(at(start + (pitch * 3 + step / 2) * unit)).multiply(lay));
          }
          instances(link(short, width, wire, 0.9), small);
          instances(link(long, width, wire, 0.9), big);
        }
      } else if (style === 'ROPE') {
        const twist = width * 2.5;
        const turns = Math.round(length / twist);
        const steps = turns * 18;
        for (let k = 0; k < 4; k++) {
          const strand = Array.from({ length: steps }, (_, i) => {
            const { p, t, face } = at((i / steps) * length);
            const a = (i / steps) * turns * Math.PI * 2 + (k * Math.PI) / 2;
            return p.addScaledVector(face, Math.cos(a) * width * 0.27).addScaledVector(new Vector3().crossVectors(t, face), Math.sin(a) * width * 0.27);
          });
          solid.push(new TubeGeometry(new CatmullRomCurve3(strand, true), steps * 2, width * 0.235, 9, true));
        }
      } else if (style === 'SNAKE') {
        const ring = new SphereGeometry(width / 2, 24, 12).scale(0.6, 1, 1);
        instances(ring, all(width * 0.3).map(({ s }) => basis(at(s)).multiply(new Matrix4().makeRotationY(0.3))));
      } else {
        for (const { s } of all(width * 1.1)) beads.push({ at: at(s).p, radius: width / 2 });
        solid.push(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 160 }, (_, i) => at((i / 160) * length).p), true), 500, width * 0.16, 8, true));
      }
    }

    // Qulf orqa tomonda
    const back = basis(at(length / 2));
    const lock = Math.max(1.5, Math.min(width, 4) * 0.8);
    const closed = look.tennis || look.chain === 'ROPE' || look.chain === 'SNAKE';
    solid.push(
      closed
        ? new CapsuleGeometry(height * 1.12, Math.max(7, width * 2), 16, 32).rotateZ(Math.PI / 2).applyMatrix4(back)
        : link(lock * 4.4, lock * 1.9, lock * 0.34, 1.25).applyMatrix4(back.clone().multiply(move(0, lock * 0.25, 0))),
    );
  }

  // Kulon: yuqori tomoni −Z (zanjir), pasti +Z
  let drop = 0;
  if (look.pendant) {
    const { pendant } = look;
    const eye = Math.max(1.15, width * 0.85);
    const top = eye * 1.9; // kulon boshlanadigan joy
    solid.push(link(eye * 4, eye * 2.1, eye * 0.34, 1).rotateZ(Math.PI / 2).rotateX(0.34).translate(0, width / 2, eye * 0.75));
    if (!('radius' in pendant)) {
      const stone = stoneSize(pendant.stone.shape, pendant.stone.carat);
      const { mean } = stone;
      const s = mean / 3;
      const rim = pendant.shape === 'HALO' ? 1.75 : 0.35;
      const center = top + stone.b + rim;
      const level = mean * 0.95;
      const put = move(0, level, center);
      if (pendant.shape === 'BEZEL') bezel(pendant.stone, put);
      else {
        const parts: BufferGeometry[] = [];
        const dots: typeof beads = [];
        const places = pendant.shape === 'HALO' && stone.shape === 'ROUND' ? PRONGS.OVAL : PRONGS[stone.shape];
        prongs(parts, stone, places, 0, s, 1, -2.4);
        parts.push(loop(outline(stone, 0, 48).map(({ x, z }) => new Vector3(x * 0.65, -1.55 * s, z * 0.65)), 0.24 * s));
        if (pendant.shape === 'HALO') halo(stone, -0.12, parts, dots, (accent, x, y, z) => addStone(accent, 'DIAMOND', 3, put.clone().multiply(move(x, y, z))));
        for (const part of parts) solid.push(part.applyMatrix4(put));
        for (const dot of dots) beads.push({ ...dot, at: dot.at.applyMatrix4(put) });
        addStone(stone, pendant.stone.type, 5, put);
      }
      solid.push(new TorusGeometry(0.85, 0.24, 12, 32).rotateX(Math.PI / 2).translate(0, level * 0.7, center - stone.b - rim - 0.35));
      drop = center + stone.b + rim;
    } else {
      const r = pendant.radius;
      const center = top + r + 0.5 - (pendant.shape === 'HEART' ? r * 0.36 : 0);
      if (pendant.shape === 'MEDAL') {
        const relief = patternRelief(pendant.pattern)!;
        const face = new CylinderGeometry(r, r, 1.1, 128, 1);
        const position = face.getAttribute('position');
        const uv = face.getAttribute('uv');
        const tile = (r - 0.9) * 2;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / (tile * relief.aspect) + 0.5, -position.getZ(i) / tile + 0.5);
        const disc = new Mesh(own(face), gold(relief));
        disc.position.set(0, 0.9, center);
        group.add(disc);
        solid.push(new TorusGeometry(r, 0.62, 20, 160).rotateX(Math.PI / 2).translate(0, 1.15, center));
        const count = Math.round((Math.PI * 2 * (r - 0.95)) / 0.56);
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          beads.push({ at: new Vector3(Math.sin(a) * (r - 0.95), 1.5, center + Math.cos(a) * (r - 0.95)), radius: 0.27 });
        }
        if (pendant.stone) bezel(pendant.stone, move(0, 1.9, center));
      } else {
        if (pendant.shape === 'HEART') solid.push(smooth(heart(r, r * 0.34).translate(0, r * 0.34, center)));
        else if (pendant.shape === 'CRESCENT') {
          const high = r * 0.19;
          const moon = crescent(r, high);
          solid.push(smooth(moon.geometry.translate(0, high, center)));
          for (let i = -4; pendant.stone && i <= 4; i++) {
            const u = 0.5 + i * 0.07;
            const unit = stoneSize('ROUND', 1);
            const small = stoneSize('ROUND', ((moon.wide(u) * 0.25) / unit.a) ** 3);
            const [x, z, y] = moon.at(u, 0.47);
            const spot = new Vector3(x, high + y + small.mean * 0.08, center + z);
            addStone(small, pendant.stone.type, 3, new Matrix4().makeTranslation(spot));
            for (let k = 0; k < 4; k++) {
              const b = (k * Math.PI) / 2 + Math.atan2(z, x) + Math.PI / 4;
              beads.push({ at: spot.clone().add(new Vector3(Math.cos(b) * small.a * 1.06, 0, Math.sin(b) * small.a * 1.06)), radius: 0.1 + small.a * 0.09 });
            }
          }
        } else {
          const shape = starShape(r);
          shape.holes.push(new Path(starShape(r * 0.66).getPoints().reverse()));
          const body = new ExtrudeGeometry(shape, { depth: 0.2, bevelThickness: 0.75, bevelSize: 0.5, bevelOffset: -0.5, bevelSegments: 14 });
          solid.push(smooth(body.rotateX(-Math.PI / 2).translate(0, 0.85, center)));
          const inner = new ExtrudeGeometry(starShape(r * 0.46), { depth: 0.2, bevelThickness: 0.6, bevelSize: 0.4, bevelOffset: -0.4, bevelSegments: 8 });
          solid.push(smooth(inner.rotateX(-Math.PI / 2).translate(0, 0.75, center)));
          for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            solid.push(new CylinderGeometry(0.4, 0.4, r * 0.3, 12).rotateX(Math.PI / 2).rotateY(a).translate(Math.sin(a) * r * 0.56, 0.7, center + Math.cos(a) * r * 0.56));
          }
          if (pendant.stone) bezel(pendant.stone, move(0, 2.2, center));
        }
      }
      const inset = pendant.shape === 'HEART' ? r * 0.42 : 0;
      solid.push(new TorusGeometry(0.95, 0.27, 12, 32).rotateX(Math.PI / 2).translate(0, 1, center - r - 0.5 + inset));
      drop = center + r;
    }
  }

  if (solid.length) {
    const merged = mergeGeometries(
      solid.map((part) => {
        const flat = part.index ? part.toNonIndexed() : part;
        flat.deleteAttribute('uv');
        return flat;
      }),
    );
    group.add(new Mesh(own(merged), polished));
  }
  if (beads.length) {
    const mesh = own(new InstancedMesh(own(new IcosahedronGeometry(1, beads.length > 400 ? 3 : 5)), polished, beads.length));
    const matrix = new Matrix4();
    beads.forEach(({ at, radius }, i) => mesh.setMatrixAt(i, matrix.makeScale(radius, radius, radius).setPosition(at)));
    group.add(mesh);
  }

  return {
    group,
    tilt: look.kind === 'NECKLACE' ? 0.95 : 0.35,
    view(view) {
      const aim = (target: [number, number, number], frame: number, azimuth: number, elevation: number) => {
        const distance = frame / 2 / Math.tan(((STAGE_FOV / 2) * Math.PI) / 180);
        const look = new Vector3(...target);
        return {
          target: look,
          position: new Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(distance).add(look),
        };
      };
      if (look.kind === 'BRACELET') {
        if (view === 'side') return aim([0, 0, 1.5], 74, 0.32, 0.72);
        if (view === 'stone') return aim([2, width * 0.4, 26], Math.max(27, width * 4.2), 0.42, 0.42);
        return aim([0, 0, 0], 77, -0.5, 1.15);
      }
      if (look.pendant) {
        if (view === 'side') return aim([0, 0, drop * 0.3], Math.max(31, drop * 2.15), 0, 1.16);
        if (view === 'stone') return aim([0, 0, drop * 0.58], drop * 1.3 + 3, 0.5, 0.92);
        return aim([0, 0, -66], 186, 0, 1.3);
      }
      if (view === 'side') return aim([0, 0, -62], 162, 0.12, 1.12);
      if (view === 'stone') return aim([6, 0, -2], Math.max(26, width * 7), 0.5, 0.78);
      return aim([12, 0, -14], 62, 0.4, 0.95);
    },
    dispose() {
      for (const item of owned) item.dispose();
    },
  };
}

/** Yassi yuzni bir oz bo'rtiq qiladi va normallarni silliqlaydi. */
function smooth(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position');
  const groups = new Map<string, Vector3>();
  const key = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((n) => n.toFixed(3)).join();
  geometry.computeVertexNormals();
  const normal = geometry.getAttribute('normal');
  const read = (i: number) => new Vector3().fromBufferAttribute(normal, i);
  for (let i = 0; i < position.count; i++) {
    const sum = groups.get(key(i)) ?? new Vector3();
    groups.set(key(i), sum.add(read(i)));
  }
  const values: number[] = [];
  for (let i = 0; i < position.count; i++) values.push(...groups.get(key(i))!.clone().normalize().toArray());
  geometry.setAttribute('normal', new Float32BufferAttribute(values, 3));
  return geometry;
}
