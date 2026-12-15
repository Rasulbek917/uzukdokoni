// Katalog suratlari, 360° kadrlar va GLB fayllarni saytdagi 3D modelning o'zidan yasaydi.
// Ishga tushirish: node scripts/render-images.mjs [stills,frames,glb,config] [slug,slug…]
// O'rnatilgan Google Chrome kerak. Natija public/media ichiga yoziladi va omborga qo'shilgan.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const jobs = (process.argv[2] ?? 'stills,frames,glb,config').split(',');
const only = process.argv[3]?.split(',');
const force = process.argv.includes('--force');

const entry = `
import { DirectionalLight, NeutralToneMapping, PlaneGeometry, ShadowMaterial, PerspectiveCamera, Scene, WebGLRenderer, Mesh, InstancedMesh, MeshPhysicalMaterial, Matrix4, Group } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRingModel } from './src/three/ring-model';
import { createJewelModel } from './src/three/jewel-model';
import { OPTICS } from './src/three/gems';
import { createBrightStudio, createStageProps, STAGE_FOV, viewOf } from './src/three/ring-stage';
import { products, metalKey } from './prisma/data/products';
window.products = products.map((p) => ({ slug: p.slug, frames: !!p.frames, glb: !!p.glb, metals: p.metals.map((m) => ({ ...m, key: metalKey(m) })) }));
const canvas = document.createElement('canvas');
document.body.append(canvas);
const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = NeutralToneMapping;
const scene = new Scene();
scene.environment = createBrightStudio(renderer).texture;
const props = createStageProps();
scene.add(props.group);
const camera = new PerspectiveCamera(STAGE_FOV, 1, 1, 600);
// Bilaguzuk va marjon stolda yotadi: soya haqiqiy shaklidan tushadi. Yumshoq chegara uchun
// lampa bir oz suriladi va o'nlab soyaning o'rtachasi olinadi.
const ground = new Mesh(new PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new ShadowMaterial({ color: 0x3a2612, opacity: 0.5 }));
ground.receiveShadow = true;
const lamp = new DirectionalLight(0xffffff, 1);
lamp.castShadow = true;
lamp.shadow.mapSize.set(2048, 2048);
lamp.shadow.bias = -0.001;
const sheet = document.createElement('canvas').getContext('2d');
const photo = document.createElement('canvas').getContext('2d');
const SOFT = 40;
const drawJewel = (model, view, size, turn = 0, quality = 0.86) => {
  renderer.setSize(size, size, false);
  for (const { canvas: c } of [sheet, photo]) c.width = c.height = size;
  const { position, target } = model.view(view);
  camera.position.copy(position);
  camera.lookAt(target);
  model.group.rotation.y = turn;
  const distance = position.distanceTo(target);
  const half = distance * 0.34;
  const materials = new Set();
  model.group.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    for (const material of [node.material].flat()) materials.add(material);
  });
  const hide = (hidden) => materials.forEach((material) => { material.colorWrite = !hidden; material.depthWrite = !hidden; });

  // 1. Faqat soya
  scene.remove(props.group);
  scene.add(ground, lamp, lamp.target, model.group);
  renderer.shadowMap.enabled = true;
  hide(true);
  Object.assign(lamp.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 500 });
  lamp.shadow.camera.updateProjectionMatrix();
  lamp.target.position.copy(target);
  for (let i = 0; i < SOFT; i++) {
    const r = Math.sqrt((i + 0.5) / SOFT) * 62;
    const a = i * 2.39996;
    lamp.position.copy(target).add({ x: -34 + Math.cos(a) * r, y: 150, z: -22 + Math.sin(a) * r });
    renderer.render(scene, camera);
    sheet.globalAlpha = 1 / (i + 1);
    sheet.globalCompositeOperation = 'source-over';
    if (i) {
      // Yangi o'rtacha = eski · i/(i+1) + yangi / (i+1)
      sheet.globalCompositeOperation = 'destination-in';
      sheet.globalAlpha = i / (i + 1);
      sheet.fillRect(0, 0, size, size);
      sheet.globalCompositeOperation = 'lighter';
      sheet.globalAlpha = 1 / (i + 1);
    }
    sheet.drawImage(canvas, 0, 0);
  }
  hide(false);
  renderer.shadowMap.enabled = false;

  // 2. Buyumning o'zi
  scene.remove(ground, lamp, lamp.target);
  scene.add(props.group);
  props.shadow.visible = false;
  scene.environmentRotation.set(model.tilt, 0.5, 0);
  renderer.render(scene, camera);
  photo.filter = 'blur(' + size * 0.004 + 'px)';
  photo.drawImage(sheet.canvas, 0, 0);
  photo.filter = 'none';
  photo.drawImage(canvas, 0, 0);
  scene.environmentRotation.set(0, 0, 0);
  props.shadow.visible = true;
  scene.remove(model.group);
  return photo.canvas.toDataURL('image/webp', quality);
};
const jewelOf = (slug) => products.find((p) => p.slug === slug).jewel;
const lookOf = (slug, metal) => {
  const { look } = products.find((p) => p.slug === slug);
  return { size: 17, ...look, metal: metal.metal, accent: metal.accent ?? null };
};
const draw = (model, view, size, turn = 0, quality = 0.86) => {
  renderer.setSize(size, size, false);
  scene.add(model.group);
  props.fit(model);
  model.group.rotation.y = turn;
  props.shadow.rotation.z = turn;
  const { position, target } = viewOf(model, view);
  camera.position.copy(position);
  camera.lookAt(target);
  renderer.render(scene, camera);
  scene.remove(model.group);
  return canvas.toDataURL('image/webp', quality);
};
window.still = (look, views, size) => {
  const model = createRingModel(look);
  const urls = views.map((view) => draw(model, view, size));
  model.dispose();
  return urls;
};
window.jewel = (look, metal, views, size) => {
  const model = createJewelModel(look, metal);
  const urls = views.map((view) => drawJewel(model, view, size));
  model.dispose();
  return urls;
};
window.product = (slug, metal, views, size) =>
  jewelOf(slug) ? window.jewel(jewelOf(slug), metal.metal, views, size) : window.still(lookOf(slug, metal), views, size);
window.frames = (slug, metal, count, size) => {
  if (jewelOf(slug)) {
    const model = createJewelModel(jewelOf(slug), metal.metal);
    const urls = Array.from({ length: count }, (_, i) => drawJewel(model, 'side', size, (i / count) * Math.PI * 2, 0.8));
    model.dispose();
    return urls;
  }
  const model = createRingModel(lookOf(slug, metal));
  const urls = Array.from({ length: count }, (_, i) => draw(model, 'side', size, (i / count) * Math.PI * 2, 0.8));
  model.dispose();
  return urls;
};
window.glb = async (slug, metal) => {
  const model = createRingModel(lookOf(slug, metal));
  model.group.updateMatrixWorld(true);
  const out = new Group();
  out.name = slug;
  model.group.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    let { geometry, material } = node;
    if (node instanceof InstancedMesh) {
      const matrix = new Matrix4();
      geometry = mergeGeometries(Array.from({ length: node.count }, (_, i) => {
        node.getMatrixAt(i, matrix);
        const part = geometry.clone().applyMatrix4(matrix);
        part.deleteAttribute('uv');
        return part;
      }));
    }
    if (node.name.startsWith('gem-')) {
      const { ior, tint } = OPTICS[node.name.slice(4)];
      material = new MeshPhysicalMaterial({ color: tint, metalness: 0, roughness: 0.02, ior: Math.min(ior, 2.333), specularIntensity: 1, envMapIntensity: 1.6 });
      material.name = node.name;
    }
    const copy = new Mesh(geometry, material);
    copy.name = node.name || 'metal';
    copy.applyMatrix4(node.matrixWorld);
    out.add(copy);
  });
  const buffer = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false });
  let text = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  model.dispose();
  return btoa(text);
};`;

const bundle = await build({
  stdin: { contents: entry, resolveDir: root, loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
  alias: { '@': resolve(root, 'src') },
});
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
page.on('pageerror', (e) => console.error(e));
await page.setContent('<body style="margin:0"></body>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });

const save = (file, data) => {
  const path = resolve(root, 'public/media', file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data.includes(',') ? data.split(',')[1] : data, 'base64');
};
const missing = (file) => force || !existsSync(resolve(root, 'public/media', file));

const VIEWS = ['side', 'stone', 'band'];
const all = await page.evaluate(() => window.products);
for (const { slug, metals, frames, glb } of all.filter((p) => !only || only.includes(p.slug))) {
  if (jobs.includes('stills'))
    for (const metal of metals) {
      if (!missing(`rings/${slug}/${metal.key}-band.webp`)) continue;
      const urls = await page.evaluate((a) => window.product(...a), [slug, metal, VIEWS, 1100]);
      urls.forEach((url, i) => save(`rings/${slug}/${metal.key}-${VIEWS[i]}.webp`, url));
    }
  if (frames && jobs.includes('frames') && missing(`360/${slug}/36.webp`)) {
    const urls = await page.evaluate((a) => window.frames(...a), [slug, metals[0], 36, 760]);
    urls.forEach((url, i) => save(`360/${slug}/${String(i + 1).padStart(2, '0')}.webp`, url));
  }
  if (glb && jobs.includes('glb') && missing(`glb/${slug}.glb`))
    save(`glb/${slug}.glb`, await page.evaluate((a) => window.glb(...a), [slug, metals[0]]));
  // Blender sahnalari uchun (scripts/hero.py): saytga kirmaydi
  if (jobs.includes('blender'))
    for (const metal of metals)
      save(`../../.local/glb/${slug}-${metal.key}.glb`, await page.evaluate((a) => window.glb(...a), [slug, metal]));
  console.log(slug);
}

// Konstruktordagi model va tosh shakli tugmalari uchun kichik suratlar
if (jobs.includes('config')) {
  const diamond = (shape, carat) => ({ type: 'DIAMOND', shape, carat });
  const base = { size: 17, metal: 'YELLOW', width: 2.4, stone: diamond('ROUND', 0.75) };
  const models = {
    classic: { ...base, shape: 'PLAIN', stone: null, width: 4 },
    solitaire: { ...base, shape: 'SOLITAIRE' },
    halo: { ...base, shape: 'HALO' },
    vintage: { ...base, shape: 'SOLITAIRE', stone: diamond('CUSHION', 1), pattern: 'islimi', milgrain: true, width: 3 },
    minimal: { ...base, shape: 'BEZEL', stone: diamond('ROUND', 0.4) },
    wedding: { ...base, shape: 'PLAIN', stone: null, pave: true, width: 3 },
    luxury: { ...base, shape: 'HALO', sides: 'DIAMOND', pave: true, stone: diamond('ROUND', 1) },
  };
  for (const [name, look] of Object.entries(models))
    save(`models/${name}.webp`, (await page.evaluate((a) => window.still(...a), [look, ['side'], 420]))[0]);
}
await browser.close();
