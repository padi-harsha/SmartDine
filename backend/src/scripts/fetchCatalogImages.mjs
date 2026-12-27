import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../../../frontend/public/images/dishes');
const DOC_PATH = path.resolve(__dirname, '../../../docs/IMAGE_ASSETS.md');

// 56 new dishes across the 9 categories (26 already prepared in dishes/ as WebP)
const NEW_DISH_QUERIES = [
  // Veg Starters (existing: paneer-tikka, crispy-corn)
  { slug: 'hara-bhara-kabab', dish: 'Hara Bhara Kabab', queries: ['Hara Bhara Kabab', 'Hara bhara kebab'] },
  { slug: 'dahi-ke-kabab', dish: 'Dahi Ke Kabab', queries: ['Dahi kabab', 'Dahi ke kebab'] },
  { slug: 'tandoori-mushroom', dish: 'Tandoori Mushroom', queries: ['Tandoori mushroom', 'Mushroom tikka'] },
  { slug: 'tandoori-soya-chaap', dish: 'Tandoori Soya Chaap', queries: ['Soya chaap', 'Tandoori chaap'] },
  { slug: 'aloo-nazakat', dish: 'Aloo Nazakat', queries: ['Tandoori aloo', 'Stuffed potato tikka'] },
  { slug: 'achari-paneer-tikka', dish: 'Achari Paneer Tikka', exactTitle: 'File:Achari paneer.JPG', queries: ['Achari paneer'] },
  { slug: 'veg-seekh-kabab', dish: 'Veg Seekh Kabab', queries: ['Veg seekh kabab', 'Vegetable seekh kebab'] },

  // Non-Veg Starters (existing: chicken-65, tandoori-chicken)
  { slug: 'chicken-tikka', dish: 'Chicken Tikka', exactTitle: 'File:Chicken Tikka.jpg', queries: ['Chicken tikka'] },
  { slug: 'mutton-seekh-kabab', dish: 'Mutton Seekh Kabab', queries: ['Seekh kebab', 'Mutton seekh kabab'] },
  { slug: 'chicken-malai-tikka', dish: 'Chicken Malai Tikka', queries: ['Malai tikka', 'Chicken malai kabab'] },
  { slug: 'amritsari-fish-fry', dish: 'Amritsari Fish Fry', queries: ['Amritsari fish', 'Indian fried fish'] },
  { slug: 'pepper-chicken', dish: 'Pepper Chicken', exactTitle: 'File:Pepper chicken.jpg', queries: ['Pepper chicken'] },
  { slug: 'prawn-koliwada', dish: 'Prawn Koliwada', queries: ['Prawn fry Indian', 'Fried prawns masala'] },
  { slug: 'reshmi-kabab', dish: 'Reshmi Kabab', queries: ['Reshmi kabab', 'Reshmi kebab'] },

  // Veg Main Course (existing: paneer-butter-masala, dal-makhani, mixed-vegetable-curry)
  { slug: 'kadai-paneer', dish: 'Kadai Paneer', queries: ['Kadai paneer', 'Karahi paneer'] },
  { slug: 'palak-paneer', dish: 'Palak Paneer', queries: ['Palak paneer'] },
  { slug: 'shahi-paneer', dish: 'Shahi Paneer', queries: ['Shahi paneer'] },
  { slug: 'malai-kofta', dish: 'Malai Kofta', queries: ['Malai kofta'] },
  { slug: 'chana-masala', dish: 'Chana Masala', queries: ['Chana masala', 'Chole masala'] },
  { slug: 'aloo-gobi', dish: 'Aloo Gobi', queries: ['Aloo gobi'] },
  { slug: 'dal-tadka', dish: 'Dal Tadka', queries: ['Dal tadka', 'Dal fry'] },

  // Non-Veg Main Course (existing: butter-chicken, kadai-chicken)
  { slug: 'rogan-josh', dish: 'Rogan Josh', queries: ['Rogan josh'] },
  { slug: 'chicken-tikka-masala', dish: 'Chicken Tikka Masala', queries: ['Chicken tikka masala'] },
  { slug: 'mutton-korma', dish: 'Mutton Korma', queries: ['Mutton korma', 'Lamb korma'] },
  { slug: 'chicken-chettinad', dish: 'Chicken Chettinad', queries: ['Chicken Chettinad'] },
  { slug: 'goan-fish-curry', dish: 'Goan Fish Curry', queries: ['Goan fish curry', 'Indian fish curry'] },
  { slug: 'keema-matar', dish: 'Keema Matar', queries: ['Keema matar', 'Keema'] },
  { slug: 'saag-chicken', dish: 'Saag Chicken', queries: ['Palak chicken', 'Saag chicken'] },

  // Biryani and Rice (existing: hyderabadi-chicken-biryani, mutton-biryani, paneer-biryani, veg-biryani)
  { slug: 'egg-biryani', dish: 'Egg Biryani', exactTitle: 'File:Egg biryani.JPG', queries: ['Egg biryani'] },
  { slug: 'lucknowi-chicken-biryani', dish: 'Lucknowi Chicken Biryani', queries: ['Lucknowi biryani', 'Awadhi biryani'] },
  { slug: 'jeera-rice', dish: 'Jeera Rice', queries: ['Jeera rice'] },
  { slug: 'kashmiri-pulao', dish: 'Kashmiri Pulao', queries: ['Kashmiri pulao'] },
  { slug: 'curd-rice', dish: 'Curd Rice', queries: ['Curd rice'] },

  // Indian Breads (existing: butter-naan, garlic-naan, tandoori-roti)
  { slug: 'lachha-paratha', dish: 'Lachha Paratha', queries: ['Lachha paratha', 'Laccha paratha'] },
  { slug: 'aloo-paratha', dish: 'Aloo Paratha', queries: ['Aloo paratha'] },
  { slug: 'cheese-naan', dish: 'Cheese Naan', queries: ['Cheese naan'] },
  { slug: 'missi-roti', dish: 'Missi Roti', queries: ['Missi roti'] },
  { slug: 'roomali-roti', dish: 'Roomali Roti', queries: ['Rumali roti', 'Roomali roti'] },
  { slug: 'amritsari-kulcha', dish: 'Amritsari Kulcha', queries: ['Amritsari kulcha', 'Kulcha'] },

  // Chinese and Indo-Chinese (existing: veg-manchurian, chilli-chicken, fried-rice)
  { slug: 'gobi-manchurian', dish: 'Gobi Manchurian', queries: ['Gobi manchurian'] },
  { slug: 'hakka-noodles', dish: 'Hakka Noodles', queries: ['Hakka noodles', 'Veg noodles'] },
  { slug: 'schezwan-fried-rice', dish: 'Schezwan Fried Rice', queries: ['Schezwan fried rice'] },
  { slug: 'chilli-paneer', dish: 'Chilli Paneer', queries: ['Chilli paneer'] },
  { slug: 'veg-spring-rolls', dish: 'Veg Spring Rolls', queries: ['Vegetable spring rolls', 'Spring rolls'] },
  { slug: 'sweet-corn-soup', dish: 'Sweet Corn Soup', queries: ['Sweet corn soup'] },

  // Desserts (existing: gulab-jamun, rasmalai, brownie-with-ice-cream)
  { slug: 'gajar-ka-halwa', dish: 'Gajar Ka Halwa', queries: ['Gajar ka halwa', 'Gajar halwa'] },
  { slug: 'rice-kheer', dish: 'Rice Kheer', queries: ['Kheer', 'Rice kheer'] },
  { slug: 'malai-kulfi', dish: 'Malai Kulfi', queries: ['Kulfi'] },
  { slug: 'kesar-jalebi', dish: 'Kesar Jalebi', queries: ['Jalebi'] },
  { slug: 'moong-dal-halwa', dish: 'Moong Dal Halwa', queries: ['Moong dal halwa'] },
  { slug: 'shahi-tukda', dish: 'Shahi Tukda', queries: ['Shahi tukda', 'Shahi tukra'] },

  // Beverages (existing: mango-lassi, fresh-lime-soda, cold-coffee)
  { slug: 'masala-chai', dish: 'Masala Chai', queries: ['Masala chai'] },
  { slug: 'sweet-lassi', dish: 'Sweet Lassi', queries: ['Sweet lassi', 'Punjabi lassi'] },
  { slug: 'masala-chaas', dish: 'Masala Chaas', queries: ['Chaas', 'Masala buttermilk'] },
  { slug: 'badam-milk', dish: 'Badam Milk', queries: ['Badam milk', 'Almond milk saffron Indian'] },
  { slug: 'filter-coffee', dish: 'South Indian Filter Coffee', queries: ['Indian filter coffee', 'Madras filter coffee'] },
  { slug: 'rose-falooda', dish: 'Rose Falooda', queries: ['Falooda', 'Rose falooda'] },
];

function stripHtml(val = '') {
  return val.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

async function fetchExactWikimediaTitle(title) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    title
  )}&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=1000&format=json&origin=*`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'SmartDineCatalogBuilder/2.0 (https://smartdine.local)' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const page = Object.values(data.query?.pages || {})[0];
  const info = page?.imageinfo?.[0];
  if (!info) return null;
  const meta = info.extmetadata || {};
  return {
    title: page.title,
    downloadUrl: info.thumburl || info.url,
    descriptionUrl: info.descriptionurl,
    license: stripHtml(meta.LicenseShortName?.value || meta.License?.value || 'Wikimedia Commons'),
    artist: stripHtml(meta.Artist?.value || 'Wikimedia Contributor'),
  };
}

async function searchWikimediaImage(query) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    `${query} filetype:bitmap`
  )}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime|size|extmetadata&iiurlwidth=1000&format=json&origin=*`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'SmartDineCatalogBuilder/2.0 (https://smartdine.local)' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const pages = Object.values(data.query?.pages || {});

  for (const page of pages) {
    const info = page?.imageinfo?.[0];
    if (!info) continue;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(info.mime)) continue;
    if ((info.width || 0) < 400 || (info.height || 0) < 300) continue;
    const titleLower = (page.title || '').toLowerCase();
    if (/logo|icon|map|flag|poster|menu|sign|diagram|wiki|pizza/.test(titleLower)) continue;
    const meta = info.extmetadata || {};
    const license = stripHtml(meta.LicenseShortName?.value || meta.License?.value || 'Wikimedia Commons');
    const artist = stripHtml(meta.Artist?.value || 'Wikimedia Contributor');
    return {
      title: page.title,
      downloadUrl: info.thumburl || info.url,
      descriptionUrl: info.descriptionurl,
      license,
      artist,
    };
  }
  return null;
}

async function processItem(item) {
  const outPath = path.join(OUT_DIR, `${item.slug}.webp`);
  try {
    await fs.access(outPath);
    return { ...item, skipped: true };
  } catch {
    // Missing, proceed to fetch
  }

  let chosen = null;
  if (item.exactTitle) {
    chosen = await fetchExactWikimediaTitle(item.exactTitle);
  }
  if (!chosen) {
    for (const q of item.queries) {
      chosen = await searchWikimediaImage(q);
      if (chosen) break;
    }
  }

  if (!chosen) {
    console.warn(`MISSING image for ${item.dish} (${item.slug})`);
    return { ...item, missing: true };
  }

  const imgRes = await fetch(chosen.downloadUrl, {
    headers: { 'User-Agent': 'SmartDineCatalogBuilder/2.0 (https://smartdine.local)' },
  });
  if (!imgRes.ok) {
    console.warn(`DOWNLOAD FAILED (${imgRes.status}) for ${item.slug}`);
    return { ...item, missing: true };
  }

  const buf = Buffer.from(await imgRes.arrayBuffer());
  await sharp(buf)
    .resize({ width: 960, height: 720, fit: 'cover', position: 'centre' })
    .webp({ quality: 80 })
    .toFile(outPath);

  const stat = await fs.stat(outPath);
  console.log(`OK ${item.slug}.webp (${Math.round(stat.size / 1024)} KB) [${chosen.license}] <- ${chosen.title}`);
  return {
    ...item,
    source: chosen.descriptionUrl,
    license: chosen.license,
    artist: chosen.artist,
    kb: Math.round(stat.size / 1024),
  };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const results = [];
  const missing = [];

  for (let i = 0; i < NEW_DISH_QUERIES.length; i += 4) {
    const batch = NEW_DISH_QUERIES.slice(i, i + 4);
    const out = await Promise.all(batch.map((item) => processItem(item)));
    for (const r of out) {
      if (r.missing) missing.push(r.slug);
      else results.push(r);
    }
  }

  // Append newly fetched items to IMAGE_ASSETS.md
  let existingDoc = '';
  try {
    existingDoc = await fs.readFile(DOC_PATH, 'utf8');
  } catch {
    existingDoc = '# SmartDine Food Photography & Asset Manifest\n\n';
  }

  const additions = results
    .filter((r) => !r.skipped)
    .map(
      (m) =>
        `| ${m.dish} | \`/images/dishes/${m.slug}.webp\` | ${m.kb} | ${m.source} | ${m.artist.replace(/\|/g, '/')} | ${m.license} |`
    );

  if (additions.length > 0) {
    await fs.writeFile(DOC_PATH, `${existingDoc.trimEnd()}\n${additions.join('\n')}\n`, 'utf8');
  }

  console.log(`\nCompleted! Added ${additions.length} new WebP images. Missing: ${missing.length}`, missing);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
