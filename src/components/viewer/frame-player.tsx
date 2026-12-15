'use client';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { StageHandle } from './orbit-rig';

interface Props {
  frames: string[];
  spin: boolean;
  handle: Ref<StageHandle>;
  onProgress: (share: number) => void;
  onReady: () => void;
  onFail: () => void;
  onGrab: () => void;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const MAX_ZOOM = 3;

/**
 * Haqiqiy kadrlar ketma-ketligi (36/72 ta surat). Surilganda kadr almashadi, qo'yib yuborilganda inersiya bilan sekinlashadi,
 * ikki barmoq yoki g'ildirak kattalashtiradi, kattalashganda surish rasmni siljitadi.
 */
export default function FramePlayer({ frames, spin, handle, onProgress, onReady, onFail, onGrab }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ position: 0, speed: 0, zoom: 1, wantZoom: 1, x: 0, y: 0, spin, kick: () => {} });

  useEffect(() => {
    state.current.spin = spin;
    state.current.kick();
  }, [spin]);

  useImperativeHandle(handle, () => {
    const s = state.current;
    return {
      zoom(factor) {
        s.wantZoom = clamp(s.wantZoom / factor, 1, MAX_ZOOM);
        s.kick();
      },
      rotate(azimuth) {
        s.position += (azimuth / (Math.PI * 2)) * frames.length;
        s.kick();
      },
      reset() {
        Object.assign(s, { position: 0, speed: 0, wantZoom: 1 });
        s.kick();
      },
    };
  }, [frames]);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext('2d')!;
    const s = state.current;
    const count = frames.length;
    const images: (HTMLImageElement | undefined)[] = new Array(count);
    let gone = false;
    let loop = 0;
    let last = 0;

    const draw = () => {
      const index = ((Math.round(s.position) % count) + count) % count;
      // Kadr hali kelmagan bo'lsa, eng yaqin yuklangani ko'rsatiladi
      let image = images[index];
      for (let i = 1; !image && i <= count / 2; i++) image = images[(index + i) % count] ?? images[(index - i + count) % count];
      if (!image) return;
      const { width, height } = element;
      const side = Math.min(width, height) * s.zoom;
      const limitX = Math.max(0, (side - width) / 2);
      const limitY = Math.max(0, (side - height) / 2);
      s.x = clamp(s.x, -limitX, limitX);
      s.y = clamp(s.y, -limitY, limitY);
      context.imageSmoothingQuality = 'high';
      context.fillStyle = '#faf8f5';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, (width - side) / 2 + s.x, (height - side) / 2 + s.y, side, side);
    };
    const tick = (time: number) => {
      const delta = Math.min(50, time - last);
      last = time;
      if (s.spin && !pointers.size) s.speed = count / 9000;
      s.position += s.speed * delta;
      s.speed *= Math.exp(-delta / 320);
      s.zoom += (s.wantZoom - s.zoom) * (1 - Math.exp(-delta / 90));
      draw();
      const moving = s.spin || Math.abs(s.speed) > 0.0004 || Math.abs(s.wantZoom - s.zoom) > 0.002 || pointers.size > 0;
      loop = moving && !gone ? requestAnimationFrame(tick) : 0;
    };
    s.kick = () => {
      if (loop || gone) return;
      last = performance.now();
      loop = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio, 2);
      element.width = Math.round(element.clientWidth * ratio);
      element.height = Math.round(element.clientHeight * ratio);
      draw();
    });
    resize.observe(element);

    const load = (index: number) =>
      new Promise<void>((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
          images[index] = image;
          resolve();
        };
        image.onerror = () => reject(new Error(frames[index]));
        image.src = frames[index]!;
      });
    // Avval har to'rtinchi kadr: aylantirish tez boshlanadi, oraliqlari keyin to'ladi
    const order = [0, 2, 1, 3].flatMap((shift) => frames.flatMap((_, i) => (i % 4 === shift ? i : [])));
    let done = 0;
    let failed = 0;
    const worker = async () => {
      for (let index = order.shift(); index !== undefined && !gone; index = order.shift()) {
        await load(index).catch(() => failed++);
        if (gone) return;
        done++;
        onProgress(done / count);
        if (done === 1) draw();
        if (failed > count / 3) return onFail();
      }
    };
    void Promise.all([worker(), worker(), worker(), worker()]).then(() => {
      if (gone || failed > count / 3) return;
      onReady();
      s.kick();
    });

    const pointers = new Map<number, { x: number; y: number }>();
    let spread = 0;
    const gap = () => {
      const [a, b] = [...pointers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const down = (event: PointerEvent) => {
      element.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      spread = gap();
      s.speed = 0;
      onGrab();
      s.kick();
    };
    const move = (event: PointerEvent) => {
      const from = pointers.get(event.pointerId);
      if (!from) return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size > 1) {
        const next = gap();
        if (spread) s.wantZoom = s.zoom = clamp((s.zoom * next) / spread, 1, MAX_ZOOM);
        spread = next;
        return;
      }
      if (s.zoom > 1.15) {
        const ratio = element.width / element.clientWidth;
        s.x += dx * ratio;
        s.y += dy * ratio;
        return;
      }
      const step = (-dx / element.clientWidth) * count * 0.9;
      s.position += step;
      s.speed = s.speed * 0.6 + (step / 16) * 0.4;
    };
    const up = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      spread = gap();
    };
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      s.wantZoom = clamp(s.wantZoom * Math.exp(-event.deltaY / 600), 1, MAX_ZOOM);
      s.kick();
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    element.addEventListener('wheel', wheel, { passive: false });
    return () => {
      gone = true;
      cancelAnimationFrame(loop);
      resize.disconnect();
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
      element.removeEventListener('wheel', wheel);
    };
  }, [frames, onProgress, onReady, onFail, onGrab]);

  return <canvas ref={canvas} className="h-full w-full cursor-grab touch-none active:cursor-grabbing" />;
}
