import 'server-only';
import { Group, InstancedMesh, Matrix4, Mesh, MeshPhysicalMaterial, type BufferGeometry, type Material } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GEM_CODES, METAL_CODES, type GemCode, type MetalCode, type RingLook, type RingShape, type StoneShape } from '@/lib/ring-look';
import { ApiError } from '@/lib/api-error';
import { OPTICS } from '@/three/gems';
import { createRingModel } from '@/three/ring-model';
import { db } from './db';

/*
 * Mahsulot parametrlaridan (tosh shakli, karat, halqa eni, metall) haqiqiy 3D uzuk modeli — GLB fayl.
 * Saytdagi konstruktor bilan bir xil dasturiy geometriya ishlatiladi, shuning uchun brauzer yoki
 * pullik xizmat kerak emas. Naqsh va gravyura (canvas teksturalari) serverda chizilmaydi.
 */

/** GLTFExporter binar faylni FileReader orqali yig'adi; Node'da u yo'q, shuning uchun kichik o'rinbosar. */
function ensureFileReader() {
  if ('FileReader' in globalThis) return;
  class NodeFileReader {
    result: ArrayBuffer | string | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) {
      void blob.arrayBuffer().then((buffer) => {
        this.result = buffer;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob: Blob) {
      void blob.arrayBuffer().then((buffer) => {
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buffer).toString('base64')}`;
        this.onloadend?.();
      });
    }
  }
  Object.assign(globalThis, { FileReader: NodeFileReader });
}

export interface LookOverrides {
  shape?: RingShape | undefined;
  stoneShape?: StoneShape | undefined;
  carat?: number | undefined;
  gem?: GemCode | undefined;
  metal?: MetalCode | undefined;
  width?: number | undefined;
  pave?: boolean | undefined;
  milgrain?: boolean | undefined;
  noStone?: boolean | undefined;
}

/** Mahsulot ma'lumotidan uzuk ko'rinishi; AI bergan qiymatlar ustun turadi. */
export async function productLook(productId: string, overrides: LookOverrides): Promise<RingLook> {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      stoneShape: true, stoneMilliCt: true, bandWidthUm: true, gender: true,
      gemstone: { select: { code: true } },
      variants: { where: { active: true }, select: { metal: { select: { code: true } } }, take: 1 },
    },
  });
  if (!product) throw new ApiError('notFound', 404);
  const [base, accent] = (product.variants[0]?.metal.code ?? 'YELLOW').split('-');
  const metalOf = (code: string | undefined) => (METAL_CODES as readonly string[]).includes(code ?? '') ? (code as MetalCode) : null;
  const gemCode = overrides.gem ?? (GEM_CODES as readonly string[]).find((code) => code === product.gemstone?.code) as GemCode | undefined;
  const stoneShape = overrides.stoneShape ?? (product.stoneShape as StoneShape | null) ?? (gemCode ? 'ROUND' : null);
  const hasStone = !overrides.noStone && Boolean(stoneShape) && overrides.shape !== 'PLAIN';
  const carat = overrides.carat ?? (product.stoneMilliCt ? product.stoneMilliCt / 1000 : 0.75);
  const shape: RingShape = overrides.shape ?? (hasStone ? 'SOLITAIRE' : 'PLAIN');
  return {
    shape: hasStone ? shape : 'PLAIN',
    size: product.gender === 'MEN' ? 19.5 : 17,
    width: Math.min(8, Math.max(1.4, overrides.width ?? (product.bandWidthUm ? product.bandWidthUm / 1000 : product.gender === 'MEN' ? 5 : 2.2))),
    metal: overrides.metal ?? metalOf(base) ?? 'YELLOW',
    accent: overrides.metal ? null : metalOf(accent),
    stone: hasStone ? { type: gemCode ?? 'DIAMOND', shape: stoneShape!, carat: Math.min(5, Math.max(0.1, carat)) } : null,
    pave: overrides.pave ?? false,
    milgrain: overrides.milgrain ?? false,
  };
}

/** RingLook → GLB baytlari. Toshlar saytdagi yuklovchi taniydigan `gem-KOD` nomi bilan saqlanadi. */
export async function ringGlb(look: RingLook): Promise<Buffer> {
  ensureFileReader();
  const model = createRingModel(look);
  try {
    model.group.updateMatrixWorld(true);
    const out = new Group();
    out.name = 'ring';
    model.group.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      let geometry = node.geometry as BufferGeometry;
      let material = node.material as Material;
      if (node instanceof InstancedMesh) {
        const matrix = new Matrix4();
        const source = geometry;
        geometry = mergeGeometries(
          Array.from({ length: node.count }, (_, index) => {
            node.getMatrixAt(index, matrix);
            const part = source.clone().applyMatrix4(matrix);
            part.deleteAttribute('uv');
            return part;
          }),
        );
      }
      if (node.name.startsWith('gem-')) {
        const { ior, tint } = OPTICS[node.name.slice(4) as GemCode];
        material = new MeshPhysicalMaterial({ color: tint, metalness: 0, roughness: 0.02, ior: Math.min(ior, 2.333), specularIntensity: 1, envMapIntensity: 1.6 });
        material.name = node.name;
      }
      const copy = new Mesh(geometry, material);
      copy.name = node.name || 'metal';
      copy.applyMatrix4(node.matrixWorld);
      out.add(copy);
    });
    const buffer = (await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false })) as ArrayBuffer;
    return Buffer.from(buffer);
  } finally {
    model.dispose();
  }
}
