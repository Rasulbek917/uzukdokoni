'use client';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { Camera, RefreshCw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AmbientLight, CylinderGeometry, DirectionalLight, Matrix4, Mesh, MeshBasicMaterial, NeutralToneMapping, OrthographicCamera, Quaternion, Scene, Vector3, WebGLRenderer, type Group,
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
    // Kamera kadrida uzuk xira ko'rinmasin: biroz yorqinroq
    renderer.toneMappingExposure = 1.3;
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
    // Metall yaltirashi uchun qo'shimcha yorug'lik (studiya aksidan tashqari)
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(-300, 500, 900);
    scene.add(key, new AmbientLight(0xffffff, 0.6));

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

    // Silliqlash: qo'l sekin qimirlasa titramaydi, tez yursa ortda qolmaydi
    const smooth = { position: new Vector3(), rotation: new Quaternion(), scale: 0, ready: false };
    const basis = new Matrix4();
    const target = new Quaternion();
    type Point = { x: number; y: number; z: number };
    // Kadrda ikki qo'l bo'lsa uzuk ular orasida sakramasin: bitta qo'lga «yopishadi»
    const lock = { hand: '' as string, at: null as Point | null, lost: 0 };

    const place = (points: Point[], world: Point[]) => {
      const { videoWidth: vw, videoHeight: vh } = element;
      // Video ekranni «cover» bilan to'ldiradi: nuqtalar ekran piksellariga o'tkaziladi
      const cover = Math.max(size.width / vw, size.height / vh);
      const screen = (p: Point) => new Vector3((p.x - 0.5) * vw * cover, -(p.y - 0.5) * vh * cover, -p.z * vw * cover);
      const knuckle = screen(points[13]!);
      const joint = screen(points[14]!);
      const center = knuckle.clone().lerp(joint, 0.38);
      // Yo'nalish dunyo koordinatalaridan (metr): haqiqiy 3D burilish
      const vec = (a: number, b: number) => new Vector3(world[b]!.x - world[a]!.x, -(world[b]!.y - world[a]!.y), -(world[b]!.z - world[a]!.z));
      const along = vec(13, 14).normalize();
      // Kaft tekisligining normali: uzuk qo'l burilganda ham barmoqqa to'g'ri o'tiradi
      const normal = new Vector3().crossVectors(vec(0, 5), vec(0, 17)).normalize();
      if (normal.z < 0) normal.negate(); // tosh kameraga qaragan tomonda
      const up = normal.addScaledVector(along, -normal.dot(along)).normalize();
      const side = new Vector3().crossVectors(up, along).normalize();
      basis.makeBasis(side, up, along);
      target.setFromRotationMatrix(basis);
      // Barmoq eni: o'rta va nomsiz barmoq bo'g'imlari orasidagi masofaning ~80 %i
      const knuckles = screen(points[9]!).sub(knuckle);
      const scale = (Math.hypot(knuckles.x, knuckles.y) * 0.8) / look.size;
      if (!smooth.ready) {
        smooth.position.copy(center);
        smooth.rotation.copy(target);
        smooth.scale = scale;
        smooth.ready = true;
      } else {
        const speed = smooth.position.distanceTo(center) / Math.max(1, Math.hypot(knuckles.x, knuckles.y));
        const follow = Math.min(0.85, 0.22 + speed * 1.6);
        smooth.position.lerp(center, follow);
        smooth.rotation.slerp(target, Math.min(0.7, follow * 0.8));
        smooth.scale += (scale - smooth.scale) * 0.18;
      }
      holder.matrix.compose(smooth.position, smooth.rotation, new Vector3(smooth.scale, smooth.scale, smooth.scale));
      holder.matrixWorldNeedsUpdate = true;
      holder.visible = true;
    };

    /** Bir nechta qo'ldan oldingi qo'lni tanlaydi: avval o'sha tomon (chap/o'ng), keyin eng yaqini. */
    const pick = (hands: Point[][], sides: string[]) => {
      if (hands.length === 1) return 0;
      let best = 0;
      let score = Infinity;
      hands.forEach((points, index) => {
        const p = points[13]!;
        const distance = lock.at ? Math.hypot(p.x - lock.at.x, p.y - lock.at.y) : 0;
        // Birinchi marta: kadrda kattaroq ko'ringan (kameraga yaqin) qo'l
        const size = Math.hypot(points[9]!.x - points[0]!.x, points[9]!.y - points[0]!.y);
        const value = lock.at ? distance + (lock.hand && sides[index] !== lock.hand ? 0.5 : 0) : -size;
        if (value < score) [score, best] = [value, index];
      });
      return best;
    };

    let last = -1;
    const loop = () => {
      if (stopped) return;
      frame = requestAnimationFrame(loop);
      if (!landmarker || element.readyState < 2 || element.currentTime === last) return;
      last = element.currentTime;
      const result = landmarker.detectForVideo(element, performance.now());
      const sides = result.handedness.map((side) => side[0]?.categoryName ?? '');
      if (result.landmarks.length) {
        const index = pick(result.landmarks, sides);
        const points = result.landmarks[index]!;
        lock.hand = sides[index] ?? '';
        lock.at = points[13]!;
        lock.lost = 0;
        place(points, result.worldLandmarks[index]!);
        setStatus('tracking');
      } else if (++lock.lost > 8) {
        // Qisqa yo'qolishda (bir-ikki kadr) uzuk miltillamasin: faqat uzoqroq yo'qolsa yashiriladi
        holder.visible = false;
        smooth.ready = false;
        lock.at = null;
        lock.hand = '';
        setStatus('searching');
      }
      renderer.render(scene, camera);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: false });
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
          numHands: 2,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.6,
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
    <div role="dialog" aria-modal aria-label={t('title')} className="fixed inset-0 z-[60] bg-night text-white">
      <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${mirror}`} />
      <canvas ref={layer} className={`absolute inset-0 h-full w-full ${mirror}`} />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-night/70 to-transparent p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <p className="text-sm font-semibold">{t('title')}</p>
        <button type="button" onClick={onClose} aria-label={t('close')} className="grid h-11 w-11 place-items-center rounded-full bg-white/15 backdrop-blur"><X size={22} aria-hidden /></button>
      </div>
      <p role="status" className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center text-sm text-white/90 [text-shadow:0_1px_6px_rgb(0_0_0/0.6)]">
        {status === 'tracking' ? '' : t(status)}
      </p>
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-4 bg-gradient-to-t from-night/70 to-transparent p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button type="button" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')} aria-label={t('switch')} className="grid h-12 w-12 place-items-center rounded-full bg-white/15 backdrop-blur"><RefreshCw size={20} aria-hidden /></button>
        <button type="button" onClick={capture} disabled={status !== 'tracking'} aria-label={t('capture')} className="grid h-16 w-16 place-items-center rounded-full border-4 border-white/70 bg-white text-ink disabled:opacity-50"><Camera size={24} aria-hidden /></button>
        <span className="h-12 w-12" aria-hidden />
      </div>
    </div>,
    document.body,
  );
}
