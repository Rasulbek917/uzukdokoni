import type { Engraving } from '@/lib/ring-look';
import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace } from 'three';

/*
 * Naqsh va yozuv 2D canvas'da balandlik xaritasi sifatida chiziladi (oq = bo'rtgan joy), so'ng
 * normal va rang xaritasiga aylantiriladi. Halqa shakli o'zgarmaydi, yorug'lik esa relyefni ko'rsatadi.
 */
export interface Relief {
  normal: CanvasTexture;
  color: CanvasTexture;
  /** Uzunlik : en nisbati */
  aspect: number;
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2D canvas ishlamayapti');
  return { canvas, context };
}

/**
 * Uch marta o'rtacha olish: qirralar yumshaydi. `wrap` — eni bo'yicha takrorlanadigan naqsh.
 * Yig'indi surilib boradi, shuning uchun vaqt radiusga bog'liq emas.
 */
function blur(source: Float32Array, width: number, height: number, radius: number, wrap: boolean) {
  const size = radius * 2 + 1;
  const line = (
    from: Float32Array,
    to: Float32Array,
    start: number,
    step: number,
    count: number,
    loop: boolean,
  ) => {
    const at = (i: number) => {
      const k = loop ? (i + count) % count : i < 0 ? 0 : i >= count ? count - 1 : i;
      return from[start + k * step]!;
    };
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += at(k);
    for (let i = 0; i < count; i++) {
      to[start + i * step] = sum / size;
      sum += at(i + radius + 1) - at(i - radius);
    }
  };
  const from = Float32Array.from(source);
  const to = new Float32Array(source.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < height; y++) line(from, to, y * width, 1, width, wrap);
    for (let x = 0; x < width; x++) line(to, from, x, width, height, false);
  }
  return from;
}

function reliefOf(
  context: CanvasRenderingContext2D,
  options: { wrap: boolean; strength: number; shade: number; ground?: number; invert?: boolean },
): Relief {
  const { width, height } = context.canvas;
  // `ground` — bo'rtmadan uzoqdagi tekis fon qanchalik to'q
  const { wrap, strength, shade, ground = 0.35, invert = false } = options;
  const pixels = context.getImageData(0, 0, width, height).data;
  const raw = new Float32Array(width * height);
  for (let i = 0; i < raw.length; i++) raw[i] = pixels[i * 4]! / 255;
  const relief = blur(raw, width, height, 1, wrap);
  const soft = blur(raw, width, height, 4, wrap);

  const normal = canvasOf(width, height);
  const color = canvasOf(width, height);
  const normals = normal.context.createImageData(width, height);
  const colors = color.context.createImageData(width, height);
  const at = (x: number, y: number) =>
    relief[
      Math.min(height - 1, Math.max(0, y)) * width +
        (wrap ? (x + width) % width : Math.min(width - 1, Math.max(0, x)))
    ]!;
  const direction = invert ? -1 : 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength * direction;
      const ny = (at(x, y + 1) - at(x, y - 1)) * strength * direction;
      const length = Math.sqrt(nx * nx + ny * ny + 1);
      normals.data[i * 4] = (nx / length) * 127.5 + 127.5;
      normals.data[i * 4 + 1] = (ny / length) * 127.5 + 127.5;
      normals.data[i * 4 + 2] = (1 / length) * 127.5 + 127.5;
      normals.data[i * 4 + 3] = 255;
      // O'yilgan joy to'qroq: zargarlar qoraytirgan chuqurlikdek.
      const depth = invert ? relief[i]! : (1 - relief[i]!) * Math.min(1, ground + soft[i]! * 2.2);
      const tone = 255 * (1 - shade * depth);
      colors.data[i * 4] = colors.data[i * 4 + 1] = colors.data[i * 4 + 2] = tone;
      colors.data[i * 4 + 3] = 255;
    }
  }
  normal.context.putImageData(normals, 0, 0);
  color.context.putImageData(colors, 0, 0);
  const texture = (canvas: HTMLCanvasElement) => {
    const result = new CanvasTexture(canvas);
    result.wrapS = wrap ? RepeatWrapping : ClampToEdgeWrapping;
    result.anisotropy = 8;
    return result;
  };
  const colorTexture = texture(color.canvas);
  colorTexture.colorSpace = SRGBColorSpace;
  return { normal: texture(normal.canvas), color: colorTexture, aspect: width / height };
}

/** Ikki chetdagi silliq hoshiya va ingichka ariqcha. */
function frame(context: CanvasRenderingContext2D, margin: number) {
  const { width, height } = context.canvas;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, margin);
  context.fillRect(0, height - margin, width, margin);
}

/** Sakkiz qirrali yulduz va xoch: o'zaro o'ralgan tasmalar. */
function drawGirih(): Relief {
  const { context } = canvasOf(512, 512);
  const margin = 46;
  context.fillStyle = '#000';
  context.fillRect(0, 0, 512, 512);
  context.strokeStyle = '#fff';
  context.lineJoin = 'miter';
  const star = (cx: number, cy: number, radius: number, inner: number, turn: number) => {
    context.beginPath();
    for (let i = 0; i < 16; i++) {
      const angle = turn + (i * Math.PI) / 8;
      const r = i % 2 === 0 ? radius : radius * inner;
      context.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    }
    context.closePath();
    context.stroke();
  };
  for (const cx of [-128, 128, 384, 640]) {
    for (const cy of [128, 384]) {
      context.lineWidth = 15;
      star(cx, cy, 128, 0.765, 0);
      context.lineWidth = 11;
      star(cx, cy, 58, 0.6, Math.PI / 8);
      // Yulduzlar orasidagi xoch
      context.lineWidth = 15;
      for (const side of [-128, 128]) star(cx + 128, cy + side, 53, 0.765, 0);
    }
  }
  frame(context, margin);
  return reliefOf(context, { wrap: true, strength: 2.6, shade: 0.78 });
}

/** To'lqinli novda, jingalaklar, barglar va gul. */
function drawIslimi(): Relief {
  const { context } = canvasOf(768, 384);
  context.fillStyle = '#000';
  context.fillRect(0, 0, 768, 384);
  context.strokeStyle = context.fillStyle = '#fff';
  context.lineCap = 'round';
  const leaf = (x: number, y: number, angle: number, length: number) => {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(length * 0.45, -length * 0.42, length, 0);
    context.quadraticCurveTo(length * 0.45, length * 0.2, 0, 0);
    context.fill();
    context.restore();
  };
  const vine = (x: number) => 192 + Math.sin((x / 768) * Math.PI * 2) * 74;
  for (const shift of [-768, 0, 768]) {
    context.lineWidth = 17;
    context.beginPath();
    for (let x = -20; x <= 790; x += 8) context.lineTo(x + shift, vine(x));
    context.stroke();
    for (const [side, x] of [
      [1, 192],
      [-1, 576],
    ] as const) {
      // Novdaning egilgan ichida jingalak va gul
      const cx = x + shift;
      const cy = 192 - side * 34;
      context.lineWidth = 13;
      context.beginPath();
      for (let t = 0; t <= 1; t += 0.04) {
        const angle = side * (Math.PI * (0.2 + t * 1.55));
        const radius = 108 - t * 52;
        context.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * 0.72);
      }
      context.stroke();
      for (let k = 0; k < 6; k++) {
        const angle = (k / 6) * Math.PI * 2;
        context.beginPath();
        context.ellipse(
          cx + Math.cos(angle) * 20,
          cy + Math.sin(angle) * 20,
          16,
          10,
          angle,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
      for (const [dx, dy, angle, length] of [
        [-150, 70, 2.5, 74],
        [-96, 108, 0.5, 62],
        [128, 92, 0.75, 70],
        [176, 34, -0.35, 66],
      ] as const) {
        leaf(cx + dx, 192 + side * dy, side * angle, length);
      }
    }
  }
  frame(context, 26);
  return reliefOf(context, { wrap: true, strength: 2.4, shade: 0.75 });
}

const patterns = new Map<string, Relief>();
const DRAW: Record<string, () => Relief> = { girih: drawGirih, islimi: drawIslimi };

/** Chizilgan naqsh bir marta tayyorlanadi va sahifa yopilguncha qoladi. */
export function patternRelief(slug: string): Relief | null {
  const draw = DRAW[slug];
  if (!draw) return null;
  const known = patterns.get(slug) ?? draw();
  patterns.set(slug, known);
  return known;
}

const FONT_VARIABLES = {
  SERIF: ['--font-cormorant'],
  SANS: ['--font-manrope'],
  SCRIPT: ['--font-marck'],
} as const;

/** Lotin shriftida yo'q harf (masalan, kirill) ro'yxatdagi keyingisidan olinadi. */
export function engravingFont(font: Engraving['font']): string {
  const styles = getComputedStyle(document.documentElement);
  const names = FONT_VARIABLES[font].map((name) => styles.getPropertyValue(name).trim());
  return [...names.filter(Boolean), font === 'SANS' ? 'sans-serif' : 'serif'].join(', ');
}

const FONT_SIZE = 100;

/** Canvas'ga chizishdan oldin shrift yuklangan bo'lishi kerak. */
export async function loadEngravingFont({ font, text }: Engraving): Promise<void> {
  await document.fonts.load(`${FONT_SIZE}px ${engravingFont(font)}`, text).catch(() => []);
}

const engravings = new Map<string, Relief>();
const KEEP = 4;

/** Oxirgi yozuvlar saqlanadi: o'lcham yoki naqsh almashganda yozuv qayta chizilmaydi. */
export function engravingRelief(engraving: Engraving): Relief {
  const { text, font } = engraving;
  const loaded = document.fonts.check(`${FONT_SIZE}px ${engravingFont(font)}`, text);
  const key = [font, loaded, text].join();
  const known = engravings.get(key) ?? drawEngraving(engraving);
  engravings.delete(key);
  engravings.set(key, known);
  for (const [old, relief] of engravings) {
    if (engravings.size <= KEEP) break;
    engravings.delete(old);
    relief.normal.dispose();
    relief.color.dispose();
  }
  return known;
}

/** Yozuv tasmasi: halqaning ichki tomonida o'yilgan. */
function drawEngraving({ text, font }: Engraving): Relief {
  const style = `${FONT_SIZE}px ${engravingFont(font)}`;
  const probe = canvasOf(8, 8).context;
  probe.font = style;
  const padding = 40;
  const width = Math.min(1600, Math.ceil(probe.measureText(text).width) + padding * 2);
  const { context } = canvasOf(width, 147);
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, 147);
  context.fillStyle = context.strokeStyle = '#fff';
  context.font = style;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  // Ingichka harflar metallda yo'qolib qolmasligi uchun biroz qalinlashtiriladi.
  context.lineWidth = font === 'SANS' ? 2 : 4;
  context.lineJoin = 'round';
  context.strokeText(text, width / 2, 105, width - padding);
  context.fillText(text, width / 2, 105, width - padding);
  const relief = reliefOf(context, {
    wrap: false,
    strength: 2.1,
    shade: 0.86,
    ground: 0,
    invert: true,
  });
  return relief;
}
