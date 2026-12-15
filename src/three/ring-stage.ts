import {
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { RingModel } from './ring-model';
import { createStudio } from './studio';

/* Uzuk ko'ruvchi va suratlar (scripts/render-rings.mjs) uchun umumiy sahna: bir xil rakurs va yorug'lik. */

export const STAGE_FOV = 24;
export type RingView = 'side' | 'stone' | 'band' | 'inner' | 'size';

/** Nigoh yo'nalishi: gorizontal va vertikal burchak (radian), masofa ko'paytuvchisi. */
const ANGLES: Record<RingView, [azimuth: number, elevation: number, zoom: number]> = {
  side: [0.6, 0.42, 0.92],
  stone: [0.5, 1.02, 0.78],
  band: [1.02, 0.36, 0.82],
  inner: [0.12, 0.62, 0.6],
  size: [0.6, 0.42, 1.12], // kattalashgan uzuk ham kadrdan chiqmaydi
};

/** Butun uzuk kvadrat kadrga sig'adigan masofa; tor ekranda `aspect` orqali uzoqlashadi. */
export function viewOf(model: Pick<RingModel, 'top' | 'bottom' | 'span'>, view: RingView, aspect = 1) {
  const [azimuth, elevation, usual] = ANGLES[view];
  // Juft uzuklar balandligidan enliroq: kadr eng katta tomonga moslanadi.
  const height = Math.max(model.top - model.bottom, model.span * 0.94);
  const paired = model.span > -model.bottom * 2.2;
  const target = new Vector3(0, (model.top + model.bottom) / 2, 0);
  // Yuqoridan qaraganda markaz tosh tomonga suriladi.
  const hasHead = !paired && model.top > -model.bottom * 1.15;
  if (view === 'stone' && !paired) target.y += height * (hasHead ? 0.17 : 0.06);
  // Pastdagi yozuvga yaqinlashganda nigoh ham pastga tushadi.
  if (view === 'inner') target.y = model.bottom * 0.62;
  const zoom = paired ? usual * 0.86 : view === 'stone' && hasHead ? 0.7 : usual;
  const fit = (height * 0.66) / Math.tan(((STAGE_FOV / 2) * Math.PI) / 180) / Math.min(1, aspect);
  const distance = fit * zoom;
  const position = new Vector3(
    Math.sin(azimuth) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(azimuth) * Math.cos(elevation),
  )
    .multiplyScalar(distance)
    .add(target);
  return { position, target, fit };
}

/** Och devorli studiya: fildishi rang fonda oltin jigarrang emas, yorug' ko'rinadi. */
export const createBrightStudio = (renderer: WebGLRenderer) =>
  createStudio(renderer, new Color(0.68, 0.64, 0.58));

/** Yorug'lik va stol ustidagi yumshoq soya. */
export function createStageProps() {
  const group = new Group();
  const light = new DirectionalLight(0xfff1dc, 1.4);
  light.position.set(-30, 60, 40);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const blob = (radius: number, alpha: number) => {
    const gradient = context.createRadialGradient(128, 128, 0, 128, 128, radius);
    for (let i = 0; i <= 8; i++) {
      gradient.addColorStop(i / 8, `rgba(58, 38, 18, ${alpha * (1 - i / 8) ** 2})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
  };
  blob(128, 0.42);
  blob(40, 0.5);
  const texture = new CanvasTexture(canvas);
  const shadow = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = -1;
  group.add(light, shadow);
  return {
    group,
    shadow,
    fit(model: Pick<RingModel, 'bottom' | 'span'>) {
      shadow.position.y = model.bottom - 0.05;
      shadow.scale.set(model.span * 1.25, -model.bottom * 1.25, 1);
    },
    dispose() {
      texture.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
    },
  };
}
