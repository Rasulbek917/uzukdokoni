import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GEM_CODES, type GemCode } from '@/lib/ring-look';
import { createGemMaterial } from './gem-material';
import { gemMesh, OPTICS } from './gems';
import { facetPlanes } from './ring-geometry';
import type { RingModel } from './ring-model';
import { METAL_COLORS } from './studio';

const SIZE = 24;

/** Ichki nomdagi toshlarga (`gem-DIAMOND`) nur sindiradigan material qo'yiladi; begona fayllar o'z materiali bilan qoladi. */
function dressGems(root: Object3D) {
  const gems: Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh && GEM_CODES.some((code) => node.name.startsWith(`gem-${code}`))) gems.push(node);
  });
  for (const gem of gems) {
    const code = GEM_CODES.find((c) => gem.name.startsWith(`gem-${c}`)) as GemCode;
    const geometry = gem.geometry as BufferGeometry;
    const next = gemMesh(geometry, createGemMaterial(facetPlanes(geometry), 4, OPTICS[code]), code);
    next.position.copy(gem.position);
    next.quaternion.copy(gem.quaternion);
    next.scale.copy(gem.scale);
    (gem.material as Material).dispose();
    gem.parent?.add(next);
    gem.removeFromParent();
  }
}

function disposeTree(root: Object3D) {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    for (const material of [node.material].flat() as Material[]) {
      for (const value of Object.values(material)) if (value && typeof value === 'object' && 'isTexture' in value) (value as { dispose?: () => void }).dispose?.();
      material.dispose();
    }
  });
}

/** GLB uzukni sahna o'lchamiga keltirib, dasturiy modeldagi bilan bir xil interfeysda qaytaradi. */
export async function loadRingGlb(url: string, onProgress?: (share: number) => void): Promise<RingModel> {
  const { scene: model } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(url, (event) => onProgress?.(event.total ? event.loaded / event.total : 0.5));
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const scale = SIZE / Math.max(size.x, size.y, size.z, 0.0001);
  model.scale.multiplyScalar(scale);
  model.position.sub(box.getCenter(new Vector3())).multiplyScalar(scale);
  dressGems(model);
  const group = new Group();
  group.add(model);
  return {
    group, top: (size.y * scale) / 2, bottom: (-size.y * scale) / 2, span: Math.max(size.x, size.z) * scale,
    setMetal(metal) {
      group.traverse((node) => {
        if (node instanceof Mesh && node.material instanceof MeshStandardMaterial && node.material.metalness > 0.5) node.material.color.copy(METAL_COLORS[metal]);
      });
    },
    dispose: () => disposeTree(group),
  };
}
