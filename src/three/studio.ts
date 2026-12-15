import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type BufferGeometry,
  type WebGLRenderer,
} from 'three';

/** Metallning aks ettirish rangi (chiziqli fazoda). Kalitlar katalogdagi metall va rang bilan bir xil. */
export const METAL_COLORS = {
  YELLOW: new Color(1, 0.75, 0.39),
  WHITE: new Color(0.9, 0.9, 0.89),
  ROSE: new Color(1, 0.67, 0.54),
} as const;

/** Zargarlik studiyasi: xira yoritilgan xonada keng softbox'lar va qora bayroqlar. Oltin aynan shularni aks ettiradi. */
/** `walls` — xona devorining yorug'ligi: och fondagi ko'ruvchida metall ochroq muhitni aks ettiradi. */
export function createStudio(renderer: WebGLRenderer, walls = new Color(0.46, 0.42, 0.37)) {
  const studio = new Scene();
  const room = new Mesh(
    new BoxGeometry(40, 40, 40),
    new MeshBasicMaterial({ color: walls, side: BackSide }),
  );
  studio.add(room);
  const panel = (w: number, h: number, at: [number, number, number], power: number, tint = 1) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({
        color: new Color(power, power * (0.94 * tint), power * (0.84 * tint)),
      }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  panel(16, 9, [-11, 13, 7], 5);
  panel(5, 20, [16, 4, 5], 5.5);
  panel(22, 5, [0, 16, -8], 4);
  panel(3, 16, [-17, -1, -3], 3.4);
  panel(18, 7, [2, -15, 9], 0.9, 0.9);
  panel(7, 3, [5, 3, 18], 1.6);
  // Bayroqlar: metall qirrasida aniq to'q chiziq beradi, aks holda oltin yassi ko'rinadi.
  panel(3, 24, [10, 0, -15], 0.02);
  panel(4, 22, [-13, -3, 12], 0.03);
  panel(24, 3, [3, -6, 17], 0.05);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(studio, 0.012);
  pmrem.dispose();
  studio.traverse((node) => {
    if (node instanceof Mesh) {
      (node.geometry as BufferGeometry).dispose();
      (node.material as MeshBasicMaterial).dispose();
    }
  });
  return target;
}
