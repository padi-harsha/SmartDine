import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACT_DIR =
  'C:\\Users\\padih\\.gemini\\antigravity\\brain\\c88c971c-e2cb-469e-9421-5084e204cdf1';
const OUT_DIR = path.resolve(__dirname, '../../../frontend/public/images/dishes');
const DOC_PATH = path.resolve(__dirname, '../../../docs/IMAGE_ASSETS.md');

const GENERATED_FILES = [
  {
    src: 'hero_feast_1796641990204.jpg',
    slug: 'hero-feast',
    dish: 'Hero Indian Dining Spread',
  },
  {
    src: 'paneer_tikka_1796642002452.jpg',
    slug: 'paneer-tikka',
    dish: 'Paneer Tikka',
  },
  {
    src: 'chicken_65_1796642013589.jpg',
    slug: 'chicken-65',
    dish: 'Chicken 65',
  },
  {
    src: 'tandoori_chicken_1796642023999.jpg',
    slug: 'tandoori-chicken',
    dish: 'Tandoori Chicken',
  },
  {
    src: 'butter_chicken_1796642013739.jpg',
    slug: 'butter-chicken',
    dish: 'Butter Chicken',
  },
  {
    src: 'paneer_butter_masala_1796642024689.jpg',
    slug: 'paneer-butter-masala',
    dish: 'Paneer Butter Masala',
  },
  {
    src: 'hyderabadi_chicken_biryani_1796642038336.jpg',
    slug: 'hyderabadi-chicken-biryani',
    dish: 'Hyderabadi Chicken Biryani',
  },
  {
    src: 'mutton_biryani_1796642048854.jpg',
    slug: 'mutton-biryani',
    dish: 'Mutton Biryani',
  },
  {
    src: 'paneer_biryani_1796642005392.jpg',
    slug: 'paneer-biryani',
    dish: 'Paneer Biryani',
  },
  {
    src: 'veg_biryani_1796642016415.jpg',
    slug: 'veg-biryani',
    dish: 'Veg Biryani',
  },
  {
    src: 'fried_rice_1796642025659.jpg',
    slug: 'fried-rice',
    dish: 'Fried Rice',
  },
  {
    src: 'gulab_jamun_1796642011725.jpg',
    slug: 'gulab-jamun',
    dish: 'Gulab Jamun',
  },
  {
    src: 'rasmalai_1796642021698.jpg',
    slug: 'rasmalai',
    dish: 'Rasmalai',
  },
];

const WIKIMEDIA_FILES = [
  {
    slug: 'crispy-corn',
    dish: 'Crispy Corn',
    title:
      'File:Indo-Chinese crispy corn starter garnished with spring onions and carved beetroot on a white platter in India 02.jpg',
  },
  {
    slug: 'veg-manchurian',
    dish: 'Veg Manchurian',
    title: 'File:Manchurian.jpg',
  },
  {
    slug: 'chilli-chicken',
    dish: 'Chilli Chicken',
    title: 'File:Chicken Chilli.JPG',
  },
  {
    slug: 'dal-makhani',
    dish: 'Dal Makhani',
    title: 'File:Dal Makhani.jpg',
  },
  {
    slug: 'kadai-chicken',
    dish: 'Kadai Chicken',
    title: 'File:Kadai Chicken.jpg',
  },
  {
    slug: 'mixed-vegetable-curry',
    dish: 'Mixed Vegetable Curry',
    title: 'File:Mixed Vegetable Curry.JPG',
  },
  {
    slug: 'butter-naan',
    dish: 'Butter Naan',
    title: 'File:Butter Naan.jpg',
  },
  {
    slug: 'garlic-naan',
    dish: 'Garlic Naan',
    title: 'File:Garlic Butter Naan Food by Ms Ujwala Kasambe DSCN1136 (1).jpg',
  },
  {
    slug: 'tandoori-roti',
    dish: 'Tandoori Roti',
    title: 'File:Butter Tandoori Roti.jpg',
  },
  {
    slug: 'brownie-with-ice-cream',
    dish: 'Brownie with Ice Cream',
    title: 'File:Brownie with ice cream.jpg',
  },
  {
    slug: 'mango-lassi',
    dish: 'Mango Lassi',
    title: 'File:Mango Lassi .jpg',
  },
  {
    slug: 'fresh-lime-soda',
    dish: 'Fresh Lime Soda',
    title: 'File:Fresh Lime.JPG',
  },
  {
    slug: 'cold-coffee',
    dish: 'Cold Coffee',
    title: 'File:Chocolate Cold Coffee.jpg',
  },
];

function stripHtml(val = '') {
  return val.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

async function fetchWikimediaInfo(title) {
  const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    title
  )}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1200&format=json&origin=*`;
  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': 'SmartDineAssetPrep/1.0 (https://smartdine.local)' },
  });
  if (!res.ok) throw new Error(`Commons API failed (${res.status}) for ${title}`);
  const data = await res.json();
  const pages = data.query?.pages || {};
  const page = Object.values(pages)[0];
  const info = page?.imageinfo?.[0];
  if (!info) throw new Error(`No imageinfo returned for ${title}`);
  const meta = info.extmetadata || {};
  return {
    downloadUrl: info.thumburl || info.url,
    descriptionUrl: info.descriptionurl,
    license: stripHtml(meta.LicenseShortName?.value || meta.License?.value || 'Wikimedia Commons'),
    artist: stripHtml(meta.Artist?.value || 'Wikimedia Contributor'),
  };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(path.dirname(DOC_PATH), { recursive: true });

  const manifest = [];

  for (const item of GENERATED_FILES) {
    const srcPath = path.join(ARTIFACT_DIR, item.src);
    const outPath = path.join(OUT_DIR, `${item.slug}.webp`);
    const width = item.slug === 'hero-feast' ? 1600 : 1000;
    await sharp(srcPath).resize({ width, withoutEnlargement: true }).webp({ quality: 84 }).toFile(outPath);
    const stat = await fs.stat(outPath);
    manifest.push({
      dish: item.dish,
      file: `/images/dishes/${item.slug}.webp`,
      bytes: stat.size,
      source: 'Original photorealistic food photography generated for SmartDine',
      license: 'Original project asset (SmartDine)',
      author: 'SmartDine Asset Generation',
    });
    console.log(`Optimized generated asset -> ${item.slug}.webp (${Math.round(stat.size / 1024)} KB)`);
  }

  for (const item of WIKIMEDIA_FILES) {
    const info = await fetchWikimediaInfo(item.title);
    const imgRes = await fetch(info.downloadUrl, {
      headers: { 'User-Agent': 'SmartDineAssetPrep/1.0 (https://smartdine.local)' },
    });
    if (!imgRes.ok) {
      throw new Error(`Download failed (${imgRes.status}) for ${item.title}`);
    }
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const outPath = path.join(OUT_DIR, `${item.slug}.webp`);
    await sharp(buf).resize({ width: 1000, withoutEnlargement: true }).webp({ quality: 82 }).toFile(outPath);
    const stat = await fs.stat(outPath);
    manifest.push({
      dish: item.dish,
      file: `/images/dishes/${item.slug}.webp`,
      bytes: stat.size,
      source: info.descriptionUrl,
      license: info.license,
      author: info.artist,
    });
    console.log(`Fetched & optimized Wikimedia -> ${item.slug}.webp (${Math.round(stat.size / 1024)} KB) [${info.license}]`);
  }

  const mdLines = [
    '# SmartDine Food Photography & Asset Manifest',
    '',
    'Every dish image in SmartDine is dish-specific, locally stored in `frontend/public/images/dishes/`, and optimized to WebP.',
    '',
    '| Dish | Local WebP Asset | Size (KB) | Source | Author / Attribution | License |',
    '| :--- | :--- | ---: | :--- | :--- | :--- |',
    ...manifest.map(
      (m) =>
        `| ${m.dish} | \`${m.file}\` | ${Math.round(m.bytes / 1024)} | ${m.source} | ${m.author.replace(/\|/g, '/')} | ${m.license} |`
    ),
    '',
  ];
  await fs.writeFile(DOC_PATH, mdLines.join('\n'), 'utf8');
  console.log(`Wrote asset manifest to ${DOC_PATH}`);
}

main().catch((err) => {
  console.error('Image preparation failed:', err);
  process.exit(1);
});
