// Bilaguzuk va zanjir bo'limlarining muqovasi: tayyor suratlar iliq mato foniga qo'yiladi.
// Ishga tushirish: node scripts/category-covers.mjs (avval render-images.mjs)
import sharp from 'sharp';

const [W, H] = [974, 1218];
const ring = (slug, view) => `public/media/rings/${slug}-${view}.webp`;
const silk = (base, light, dark) => Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="a" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="0.55" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
    <filter id="f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="46"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#a)"/>
  <g filter="url(#f)" fill="none">
    <path d="M-80 260C260 170 520 420 1080 210" stroke="${light}" stroke-width="120"/>
    <path d="M-80 420C300 350 560 600 1080 400" stroke="${dark}" stroke-width="46" opacity="0.5"/>
    <path d="M-80 960C280 1080 620 820 1080 980" stroke="${light}" stroke-width="130"/>
    <path d="M-80 1120C300 1230 640 1000 1080 1130" stroke="${dark}" stroke-width="50" opacity="0.45"/>
  </g>
</svg>`);

/** Surat eni, chap va yuqori chekkasi; ramkadan chiqqan qismi qirqiladi. */
async function place(file, width, left, top) {
  const image = await sharp(file).resize(width).png().toBuffer();
  const x = Math.max(0, -left);
  const y = Math.max(0, -top);
  const size = { width: Math.min(width - x, W - Math.max(0, left)), height: Math.min(width - y, H - Math.max(0, top)) };
  return { input: await sharp(image).extract({ left: x, top: y, ...size }).toBuffer(), left: Math.max(0, left), top: Math.max(0, top) };
}

const covers = {
  bilaguzuklar: [silk('#EBDCC4', '#F7EEDF', '#D9C4A3'), [ring('riviera-tennis-bilaguzuk/yellow', 'side'), 1000, -60, -110], [ring('imperial-girih-bilaguzuk/yellow', 'side'), 1010, 10, 300]],
  'zanjir-kulon': [silk('#E9DFD2', '#F8F2E9', '#D5C5AF'), [ring('majestic-zumrad-kulon/yellow', 'side'), 1250, -138, 0]],
};
for (const [name, [background, ...items]] of Object.entries(covers))
  await sharp(background).composite(await Promise.all(items.map((item) => place(...item)))).webp({ quality: 84 }).toFile(`public/media/editorial/${name}.webp`);
