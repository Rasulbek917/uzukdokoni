import { Color, NeutralToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { loadRingGlb } from '@/three/load-glb';
import { createBrightStudio, createStageProps, STAGE_FOV, viewOf } from '@/three/ring-stage';

/*
 * Admin chatidagi video: brauzerning o'zida canvas'ga chiziladi va MediaRecorder bilan yoziladi.
 * Server, ffmpeg yoki pullik xizmat kerak emas. MP4 (H.264) qo'llab-quvvatlansa MP4, aks holda WebM.
 */

export interface VideoJob {
  mode: 'spin' | 'slides' | 'model';
  sources: string[];
  seconds: number;
}

const SIZE = 720;
const BACKGROUND = '#f5f0e6';
/** Vercel so'rov chegarasidan (4,5 MB) kichik bo'lishi uchun umumiy bit hajmi */
const BUDGET_BITS = 3.6 * 1024 * 1024 * 8;

const TYPES = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const videoType = () => (typeof MediaRecorder === 'undefined' ? null : (TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null));

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(url));
    image.src = url;
  });
}

/** Rasmni kvadrat kadr ichiga markazlab (contain) chizadi; zoom — sekin yaqinlashish. */
function drawContained(context: CanvasRenderingContext2D, image: HTMLImageElement, zoom = 1, alpha = 1) {
  const scale = Math.min(SIZE / image.naturalWidth, SIZE / image.naturalHeight) * zoom;
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.globalAlpha = alpha;
  context.drawImage(image, (SIZE - width) / 2, (SIZE - height) / 2, width, height);
  context.globalAlpha = 1;
}

const ease = (t: number) => t * t * (3 - 2 * t);

/** Har kadrda chaqiriladigan chizuvchi: t — 0…1 vaqt ulushi. */
type Painter = { draw: (t: number) => void; dispose: () => void };

async function imagePainter(canvas: HTMLCanvasElement, job: VideoJob, onProgress: (text: string) => void): Promise<Painter> {
  const context = canvas.getContext('2d')!;
  const images: HTMLImageElement[] = [];
  for (const [index, url] of job.sources.entries()) {
    onProgress(`Rasmlar yuklanmoqda ${index + 1}/${job.sources.length}`);
    images.push(await loadImage(url));
  }
  const clear = () => {
    context.fillStyle = BACKGROUND;
    context.fillRect(0, 0, SIZE, SIZE);
  };
  if (job.mode === 'spin') {
    // Bir aylanish taxminan 4 soniya
    const turns = Math.max(1, Math.round(job.seconds / 4));
    return {
      draw(t) {
        clear();
        drawContained(context, images[Math.floor(t * turns * images.length) % images.length]!);
      },
      dispose() {},
    };
  }
  const fade = 0.6 / job.seconds;
  const slot = 1 / images.length;
  return {
    draw(t) {
      clear();
      const index = Math.min(images.length - 1, Math.floor(t / slot));
      const local = (t - index * slot) / slot;
      drawContained(context, images[index]!, 1 + 0.07 * local);
      // Keyingi rasmga yumshoq o'tish
      const into = (t - (index + 1) * slot + fade) / fade;
      if (index + 1 < images.length && into > 0) drawContained(context, images[index + 1]!, 1, ease(Math.min(1, into)));
    },
    dispose() {},
  };
}

async function modelPainter(canvas: HTMLCanvasElement, job: VideoJob, onProgress: (text: string) => void): Promise<Painter> {
  onProgress('3D model yuklanmoqda');
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  const scene = new Scene();
  scene.background = new Color(BACKGROUND);
  const studio = createBrightStudio(renderer);
  scene.environment = studio.texture;
  const props = createStageProps();
  scene.add(props.group);
  const model = await loadRingGlb(job.sources[0]!);
  props.fit(model);
  scene.add(model.group);
  const camera = new PerspectiveCamera(STAGE_FOV, 1, 1, 600);
  const { position, target } = viewOf(model, 'side');
  camera.position.copy(position);
  camera.lookAt(target);
  const turns = Math.max(1, Math.round(job.seconds / 6));
  return {
    draw(t) {
      const turn = ease(t) * Math.PI * 2 * turns;
      model.group.rotation.y = turn;
      props.shadow.rotation.z = turn;
      renderer.render(scene, camera);
    },
    dispose() {
      model.dispose();
      studio.dispose();
      renderer.dispose();
    },
  };
}

/** Videoni yozadi. canvas — sahifada ko'rinib turadigan (jarayon jonli ko'rinadi). */
export async function recordVideo(canvas: HTMLCanvasElement, job: VideoJob, onProgress: (text: string) => void): Promise<Blob> {
  const type = videoType();
  if (!type || !('captureStream' in canvas)) throw new Error('unsupported');
  canvas.width = canvas.height = SIZE;
  const painter = await (job.mode === 'model' ? modelPainter : imagePainter)(canvas, job, onProgress);
  try {
    painter.draw(0);
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: Math.min(4_000_000, Math.floor(BUDGET_BITS / job.seconds)) });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    const done = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
    recorder.start(500);
    const duration = job.seconds * 1000;
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / duration);
        painter.draw(t);
        onProgress(`Video yozilmoqda ${Math.round(t * 100)}%`);
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    recorder.stop();
    await done;
    stream.getTracks().forEach((track) => track.stop());
    return new Blob(chunks, { type: type.split(';')[0] });
  } finally {
    painter.dispose();
  }
}
