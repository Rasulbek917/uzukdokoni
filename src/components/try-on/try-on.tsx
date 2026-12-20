'use client';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { Camera, RefreshCw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CylinderGeometry, Matrix4, Mesh, MeshBasicMaterial, NeutralToneMapping, OrthographicCamera, Quaternion, Scene, Vector3, WebGLRenderer, type Group,
} from 'three';
import type { RingLook } from '@/lib/ring-look';
import { createRingModel } from '@/three/ring-model';
import { createBrightStudio } from '@/three/ring-stage';

/*
 * Kamerada kiyib ko'rish: MediaPipe qo'lning 21 nuqtasini topadi, uzuk nomsiz barmoqning
 * birinchi bo'g'imiga (13 → 14 nuqtalar oralig'i) qo'yiladi. Barmoq ortidagi yarmi
 * ko'rinmas silindr bilan yopiladi, shunda uzuk barmoqqa kiyilgandek ko'rinadi.
 * Video hech qayerga yuborilmaydi: hammasi brauzerning o'zida hisoblanadi.
 */

const VERSION = '0.10.17';
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

type Status = 'loading' | 'searching' | 'tracking' | 'denied' | 'failed';

export default function TryOn({ look, onClose }: { look: RingLook; onClose: () => void }) {
  const t = useTranslations('tryOn');
  const video = useRef<HTMLVideoElement>(null);
  const layer = useRef<HTMLCanvasElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('environment');
  const [status, setStatus] = useState<Status>('loading');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  useEffect(() => {
    let stopped = false;
    let frame = 0;
    let stream: MediaStream | null = null;
    let landmarker: HandLandmarker | null = null;
    const element = video.current!;
    const canvas = layer.current!;

    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.toneMapping = NeutralToneMapping;
    const scene = new Scene();
    const studio = createBrightStudio(renderer);
    scene.environment = studio.texture;
    const camera = new OrthographicCamera(-1, 1, 1, -1, -2000, 2000);
    const ring = createRingModel(look);
    const holder = ring.group as Group;
    holder.matrixAutoUpdate = false;
    holder.visible = false;
    scene.add(holder);
    // Barmoq: faqat chuqurlik yozadi, rang emas. Uzukning barmoq ortidagi qismini yashiradi.
    const finger = new Mesh(new CylinderGeometry(look.size / 2, look.size / 2, look.width * 6, 32), new MeshBasicMaterial({ colorWrite: false }));
    finger.rotation.x = Math.PI / 2;
    finger.renderOrder = -1;
    holder.add(finger);

    const size = { width: 1, height: 1 };
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      size.width = width;
      size.height = height;
      renderer.setSize(width, height, false);
      Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    // Silliqlash: titrash kamayadi, lekin qo'l harakatiga ergashadi
    const smooth = { position: new Vector3(), rotation: new Quaternion(), scale: 0, ready: false };
    const basis = new Matrix4();
    const target = new Quaternion();

    const place = (points: { x: number; y: number; z: number }[], world: { x: number; y: number; z: number }[]) => {
      const { videoWidth: vw, videoHeight: vh } = element;
      // Video ekranni «cover» bilan to'ldiradi: nuqtalar ekran piksellariga o'tkaziladi
      const cover = Math.max(size.width / vw, size.height / vh);
      const screen = (p: { x: number; y: number; z: number }) =>
        new Vector3((p.x - 0.5) * vw * cover, -(p.y - 0.5) * vh * cover, -p.z * vw * cover);
      const knuckle = screen(points[13]!);
      const joint = screen(points[14]!);
      const center = knuckle.clone().lerp(joint, 0.4);
      // Yo'nalish dunyo koordinatalaridan (metr): haqiqiy 3D burilish
      const axis = (a: number, b: number) => new Vector3(world[b]!.x - world[a]!.x, -(world[b]!.y - world[a]!.y), -(world[b]!.z - world[a]!.z)).normalize();
      const along = axis(13, 14);
      // Tosh kameraga qaragan tomonda bo'ladi
      const up = new Vector3(0, 0, 1).addScaledVector(along, -along.z).normalize();
      const side = new Vector3().crossVectors(up, along).normalize();
      basis.makeBasis(side, up, along);
      target.setFromRotationMatrix(basis);
      // Barmoq eni: o'rta va nomsiz barmoq bo'g'imlari orasidagi masofaning ~80 %i
      const knuckles = screen(points[9]!).sub(knuckle);
      const width = Math.hypot(knuckles.x, knuckles.y) * 0.82;
      const scale = width / look.size;
      if (!smooth.ready) {
        smooth.position.copy(center);
        smooth.rotation.copy(target);
        smooth.scale = scale;
        smooth.ready = true;
      } else {
        smooth.position.lerp(center, 0.55);
        smooth.rotation.slerp(target, 0.45);
        smooth.scale += (scale - smooth.scale) * 0.4;
      }
      holder.matrix.compose(smooth.position, smooth.rotation, new Vector3(smooth.scale, smooth.scale, smooth.scale));
      holder.matrixWorldNeedsUpdate = true;
      holder.visible = true;
    };

    let last = -1;
    const loop = () => {
      if (stopped) return;
      frame = requestAnimationFrame(loop);
      if (!landmarker || element.readyState < 2 || element.currentTime === last) return;
      last = element.currentTime;
      const result = landmarker.detectForVideo(element, performance.now());
      const points = result.landmarks[0];
      const world = result.worldLandmarks[0];
      if (points && world) {
        place(points, world);
        setStatus('tracking');
      } else {
        holder.visible = false;
        smooth.ready = false;
        setStatus('searching');
      }
      renderer.render(scene, camera);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch {
        if (!stopped) setStatus('denied');
        return;
      }
      if (stopped) return stream.getTracks().forEach((track) => track.stop());
      element.srcObject = stream;
      await element.play().catch(() => {});
      try {
        const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
        const files = await FilesetResolver.forVisionTasks(WASM);
        landmarker = await HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 1,
        });
      } catch {
        if (!stopped) setStatus('failed');
        return;
      }
      if (stopped) return landmarker.close();
      setStatus('searching');
      loop();
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      stream?.getTracks().forEach((track) => track.stop());
      landmarker?.close();
      ring.dispose();
      finger.geometry.dispose();
      finger.material.dispose();
      studio.dispose();
      renderer.dispose();
    };
  }, [look, facing]);

  /** Kadr va uzukni bitta rasmga yig'ib, yuklab olish. */
  const capture = () => {
    const element = video.current!;
    const canvas = layer.current!;
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const context = out.getContext('2d')!;
    const cover = Math.max(out.width / element.videoWidth, out.height / element.videoHeight);
    const [w, h] = [element.videoWidth * cover, element.videoHeight * cover];
    if (facing === 'user') {
      context.translate(out.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(element, (out.width - w) / 2, (out.height - h) / 2, w, h);
    context.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.download = 'royal-luxury-uzuk.jpg';
    link.href = out.toDataURL('image/jpeg', 0.92);
    link.click();
  };

  const mirror = facing === 'user' ? '-scale-x-100' : '';
  return createPortal(
    <div role="dialog" aria-modal aria-label={t('title')} className="fixed inset-0 z-[60] bg-coal text-white">
      <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${mirror}`} />
      <canvas ref={layer} className={`absolute inset-0 h-full w-full ${mirror}`} />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-coal/70 to-transparent p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="text-sm font-semibold">{t('title')}</p>
        <button type="button" onClick={onClose} aria-label={t('close')} className="grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur"><X size={22} aria-hidden /></button>
      </div>
      <p role="status" className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-white/90 [text-shadow:0_1px_6px_rgb(0_0_0/0.6)]">
        {status === 'tracking' ? '' : t(status)}
      </p>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 bg-gradient-to-t from-coal/70 to-transparent p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label={t('switch')} className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur"><RefreshCw size={20} aria-hidden /></button>
        <button type="button" onClick={capture} disabled={status !== 'tracking'} aria-label={t('capture')} className="grid h-16 w-16 place-items-center rounded-full border-4 border-white/70 bg-white text-ink disabled:opacity-50"><Camera size={24} aria-hidden /></button>
        <span className="h-12 w-12" aria-hidden />
      </div>
    </div>,
    document.body,
  );
}
