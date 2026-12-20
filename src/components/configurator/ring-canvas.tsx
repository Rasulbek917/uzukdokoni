'use client';
/* eslint-disable react-hooks/immutability -- three.js obyektlari React holati emas, joyida o'zgartiriladi */
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { NeutralToneMapping, PerspectiveCamera, Raycaster, Vector2, type Object3D } from 'three';
import { OrbitRig, type RigHandle, type StageHandle } from '@/components/viewer/orbit-rig';
import { ENGRAVING_FONTS, type RingLook } from '@/lib/ring-look';
import { loadRingGlb } from '@/three/load-glb';
import { engravingFont, loadEngravingFont } from '@/three/ornament';
import { createRingModel, type RingModel } from '@/three/ring-model';
import { createBrightStudio, createStageProps, STAGE_FOV, viewOf, type RingView } from '@/three/ring-stage';

export interface RingCanvasHandle extends StageHandle {
  /** Uzukning doimiy rakursdagi kvadrat surati (data URL): saqlash va buyurtma uchun */
  snapshot: () => string | null;
}
interface Props {
  look: RingLook;
  /** Admin yuklagan model bo'lsa, dasturiy uzuk o'rniga shu chiziladi */
  glb: string | null;
  view: RingView;
  spin: boolean;
  handle: Ref<RingCanvasHandle>;
  onReady: () => void;
  onFail: () => void;
  onGrab: () => void;
  /** Tosh qo'yish rejimi: halqaga bosilgan joy (burchak va en bo'yicha ulush) qaytadi */
  placing?: boolean;
  onPlace?: (angle: number, offset: number) => void;
  /** Qo'yilgan toshga bosilganda uning tartib raqami */
  onPick?: (index: number) => void;
}

export default function RingCanvas(props: Props) {
  return (
    <Canvas frameloop="demand" dpr={[1, 1.6]} camera={{ fov: STAGE_FOV, near: 1, far: 400 }} gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping }}>
      <Scene {...props} />
    </Canvas>
  );
}

const PREVIEW = 720;

function Scene({ look, glb, view, spin, handle, onReady, onFail, onGrab, placing, onPlace, onPick }: Props) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const rig = useRef<RigHandle>(null);
  const model = useRef<RingModel>(null);
  const stage = useRef<ReturnType<typeof createStageProps>>(null);
  const [revision, setRevision] = useState(0);

  useLayoutEffect(() => {
    const studio = createBrightStudio(gl);
    const props = createStageProps();
    scene.environment = studio.texture;
    scene.add(props.group);
    stage.current = props;
    return () => {
      scene.environment = null;
      scene.remove(props.group);
      props.dispose();
      studio.dispose();
    };
  }, [gl, scene]);

  // Metall rangi alohida: uni almashtirish uchun model qayta yasalmaydi
  const { metal, ...form } = look;
  const key = glb ?? JSON.stringify(form);
  const metalNow = useRef(metal);
  useLayoutEffect(() => {
    metalNow.current = metal;
    model.current?.setMetal(metal);
    invalidate();
  }, [metal, invalidate]);

  useLayoutEffect(() => {
    let cancelled = false;
    let own: RingModel | null = null;
    const show = (next: RingModel) => {
      own = next;
      scene.add(next.group);
      stage.current?.fit(next);
      model.current = next;
      invalidate();
    };
    if (glb) {
      loadRingGlb(glb).then(
        (next) => {
          if (cancelled) return next.dispose();
          next.setMetal(metalNow.current);
          show(next);
          setRevision((count) => count + 1);
        },
        () => !cancelled && onFail(),
      );
    } else {
      const spec = { ...(JSON.parse(key) as Omit<RingLook, 'metal'>), metal: metalNow.current };
      show(createRingModel(spec));
      const { engraving } = spec;
      if (engraving && !document.fonts.check(`20px ${engravingFont(engraving.font)}`, engraving.text))
        void loadEngravingFont(engraving).then(() => !cancelled && setRevision((count) => count + 1));
    }
    return () => {
      cancelled = true;
      own?.group.removeFromParent();
      // Yangi uzuk chizilgach o'chiriladi: shunda ikkalasiga umumiy shader qayta yig'ilmaydi
      if (own) setTimeout(own.dispose, 400);
      model.current = null;
    };
    // GLB yuklangach `revision` faqat kamerani joylaydi, modelni qayta yuklamaydi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, glb, glb ? 0 : revision, scene, invalidate, onFail]);

  // Bosish (sudrash emas): qo'yilgan toshni tanlaydi yoki tosh qo'yish rejimida halqaga yangi tosh qo'yadi
  const pick = useRef({ placing, onPlace, onPick, look });
  useEffect(() => {
    pick.current = { placing, onPlace, onPick, look };
  });
  useEffect(() => {
    const element = gl.domElement;
    let down: { x: number; y: number; at: number } | null = null;
    const start = (event: PointerEvent) => { down = { x: event.clientX, y: event.clientY, at: performance.now() }; };
    const end = (event: PointerEvent) => {
      const from = down;
      down = null;
      const current = model.current;
      if (!from || !current || glb || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 6 || performance.now() - from.at > 600) return;
      const rect = element.getBoundingClientRect();
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), camera);
      const hits = ray.intersectObject(current.group, true);
      const { placing: active, onPlace: place, onPick: choose, look: now } = pick.current;
      const owner = (object: Object3D | null): number | null => (object ? (typeof object.userData.extra === 'number' ? object.userData.extra : owner(object.parent)) : null);
      const stone = hits.map((hit) => owner(hit.object)).find((index) => index !== null);
      if (stone !== undefined && stone !== null) return choose?.(stone);
      if (!active || !place) return;
      const hit = hits.find((h) => !h.object.name.startsWith('gem-'));
      if (!hit) return;
      const point = current.group.worldToLocal(hit.point.clone());
      const radius = now.size / 2;
      // Ichki sirtga qo'yilmaydi (tashqi sirt va yon qirra bo'ladi); markaziy tosh boshchasiga ham qo'yilmaydi
      if (Math.hypot(point.x, point.y) < radius + 0.2) return;
      const angle = Math.atan2(point.x, point.y);
      if (now.stone && now.shape !== 'PLAIN' && now.shape !== 'ETERNITY' && Math.abs(angle) < 0.42) return;
      place(angle, Math.max(-0.85, Math.min(0.85, point.z / (now.width / 2))));
    };
    element.addEventListener('pointerdown', start);
    element.addEventListener('pointerup', end);
    return () => {
      element.removeEventListener('pointerdown', start);
      element.removeEventListener('pointerup', end);
    };
  }, [gl, camera, glb]);

  // Yozuv paydo bo'lishi bilan uchala shrift yuklanadi: shrift almashganda kutish bo'lmaydi
  const words = look.engraving?.text;
  useEffect(() => {
    if (words) for (const font of ENGRAVING_FONTS) void loadEngravingFont({ text: words, font });
  }, [words]);

  // Kamera faqat rakurs, shakl yoki kadr nisbati o'zgarganda yoki uzuk kadrga sig'may qolganda ko'chadi
  const framed = useRef({ place: '', fit: 0 });
  useEffect(() => {
    if (!model.current) return;
    const next = viewOf(model.current, view, aspect);
    const place = [view, look.shape, glb, aspect].join();
    if (place === framed.current.place && next.fit <= framed.current.fit * (view === 'size' ? 1.2 : 1.04)) return;
    framed.current = { place, fit: next.fit };
    rig.current?.frame(next);
  }, [view, look.shape, glb, key, aspect, revision]);

  useImperativeHandle(handle, () => ({
    zoom: (factor) => rig.current?.zoom(factor),
    rotate: (azimuth, elevation) => rig.current?.rotate(azimuth, elevation),
    reset: () => rig.current?.reset(),
    snapshot() {
      if (!model.current) return null;
      const source = gl.domElement;
      const camera = new PerspectiveCamera(STAGE_FOV, source.width / source.height, 1, 400);
      // Kadrning o'rtadagi kvadrati olinadi, shuning uchun nisbat 1 bo'yicha hisoblanadi
      const { position, target } = viewOf(model.current, 'side', 1);
      camera.position.copy(position);
      camera.lookAt(target);
      if (source.width < source.height) camera.zoom = source.width / source.height;
      camera.updateProjectionMatrix();
      gl.render(scene, camera);
      const side = Math.min(source.width, source.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = PREVIEW;
      const context = canvas.getContext('2d')!;
      context.fillStyle = '#faf8f5';
      context.fillRect(0, 0, PREVIEW, PREVIEW);
      context.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, PREVIEW, PREVIEW);
      invalidate();
      return canvas.toDataURL('image/jpeg', 0.9);
    },
  }), [gl, scene, invalidate]);

  return <OrbitRig handle={rig} spin={spin} inPage onGrab={onGrab} onReady={onReady} onFail={onFail} />;
}
