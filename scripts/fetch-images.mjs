/**
 * One-off asset builder: fetches lead photography and licence metadata for every
 * seeded destination from the public Wikipedia / Wikimedia Commons APIs.
 *
 * Run: npm run fetch:images
 * Output: backend/src/data/images.js
 *
 * Re-run only when adding destinations. The generated file is committed so the
 * app does not depend on Wikipedia at runtime for imagery. Runtime AI/chat
 * integrations may still query Wikipedia on demand.
 */
import { writeFileSync } from 'node:fs';
import { DESTINATIONS_NORTH } from '../backend/src/data/destinations-north.js';
import { DESTINATIONS_SOUTH } from '../backend/src/data/destinations-south.js';
import { DESTINATIONS_EAST } from '../backend/src/data/destinations-east.js';

const UA = 'TripWeaverIndia/1.0 (educational demo; contact: tripweaver@example.com)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const all = [...DESTINATIONS_NORTH, ...DESTINATIONS_SOUTH, ...DESTINATIONS_EAST];

const cache = new Map();

async function getJson(url) {
  if (cache.has(url)) return cache.get(url);
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const json = await res.json();
  cache.set(url, json);
  await sleep(80);
  return json;
}

function stripHtml(html = '') {
  return String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function upsize(url, width = 1400) {
  if (!url) return null;
  return url.replace(/\/(\d+)px-/, `/${width}px-`).replace(/&utm_[^&]+/g, '');
}

function fileTitleFromUrl(url) {
  try {
    const u = new URL(url);
    const part = decodeURIComponent(u.pathname.split('/').pop());
    const withoutRev = part.replace(/^\d+px-/, '');
    return `File:${withoutRev}`;
  } catch {
    return null;
  }
}

async function getFileInfo(url, width = 1400) {
  const title = fileTitleFromUrl(url);
  if (!title) return null;
  const api = new URL('https://commons.wikimedia.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'query',
    titles: title,
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime',
    iiurlwidth: String(width),
    format: 'json',
    origin: '*'
  }).toString();
  const data = await getJson(api.toString());
  const pages = data?.query?.pages || {};
  const page = Object.values(pages)[0];
  const info = page?.imageinfo?.[0];
  if (!info) return null;
  const meta = info.extmetadata || {};
  return {
    url: info.thumburl || info.url,
    originalUrl: info.url,
    sourceUrl: info.descriptionurl,
    author: stripHtml(meta.Artist?.value || 'Wikimedia contributor'),
    license: stripHtml(meta.LicenseShortName?.value || 'See file page'),
    mime: info.mime
  };
}

async function getGalleryImages(pageTitle, fallbackFileUrls = []) {
  const results = [];
  try {
    const api = new URL('https://en.wikipedia.org/w/api.php');
    api.search = new URLSearchParams({
      action: 'query',
      titles: pageTitle,
      prop: 'images',
      imlimit: '40',
      format: 'json',
      origin: '*'
    }).toString();
    const data = await getJson(api.toString());
    const page = Object.values(data?.query?.pages || {})[0];
    const files = (page?.images || [])
      .map((x) => x.title)
      .filter((t) => /\.(jpe?g|png)$/i.test(t))
      .filter((t) => !/commons-logo|wiktionary|flag_of|coat_of_arms|map_of|locator|wikimedia|question_book|ambox|edit-clear|symbol_support|disambig|folder|padlock/i.test(t))
      .slice(0, 8);
    for (const file of files) {
      if (results.length >= 3) break;
      try {
        const info = await getFileInfo(file);
        if (info && info.url) {
          results.push({
            url: info.url,
            thumbUrl: info.url,
            caption: file.replace(/^File:/, '').replace(/\.[a-z]+$/i, '').replace(/_/g, ' '),
            sourceUrl: info.sourceUrl,
            author: info.author,
            license: info.license,
            origin: 'Wikimedia Commons'
          });
        }
      } catch {
        /* keep others */
      }
    }
  } catch {
    /* fallback below */
  }

  // Fallback: use lead image duplicates / local art
  if (results.length === 0) {
    for (const url of fallbackFileUrls) {
      if (!url) continue;
      const info = await getFileInfo(url).catch(() => null);
      if (info) {
        results.push({
          url: info.url,
          thumbUrl: info.url,
          caption: 'Destination view',
          sourceUrl: info.sourceUrl,
          author: info.author,
          license: info.license,
          origin: 'Wikimedia Commons'
        });
      }
    }
  }
  return results;
}

const OUT = {};

for (const [index, d] of all.entries()) {
  const label = `${String(index + 1).padStart(2, '0')}/${all.length} ${d.name}`;
  try {
    const title = encodeURIComponent((d.wikiTitle || d.name).replace(/ /g, '_'));
    const summary = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`);
    const leadUrl = upsize(summary.thumbnail?.source);
    const leadInfo = leadUrl ? await getFileInfo(leadUrl).catch(() => null) : null;
    const gallery = await getGalleryImages(d.galleryTitle || d.wikiTitle || d.name, [leadUrl]);

    if (leadInfo) {
      gallery.unshift({
        url: leadInfo.url,
        thumbUrl: leadInfo.url,
        caption: summary.description || `${d.name} — lead image`,
        sourceUrl: leadInfo.sourceUrl,
        author: leadInfo.author,
        license: leadInfo.license,
        origin: 'Wikimedia Commons'
      });
    }

    const seen = new Set();
    const images = gallery.filter((img) => {
      if (!img?.url || seen.has(img.url)) return false;
      seen.add(img.url);
      return true;
    }).slice(0, 4);

    OUT[d.id] = {
      wikiTitle: d.wikiTitle,
      wikiUrl: summary.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${title}`,
      description: summary.description || null,
      images,
      fetchedAt: new Date().toISOString().slice(0, 10)
    };
    console.log(`✓ ${label} — ${images.length} image(s)`);
  } catch (error) {
    console.warn(`! ${label} — ${error.message}`);
    OUT[d.id] = {
      wikiTitle: d.wikiTitle,
      wikiUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent((d.wikiTitle || d.name).replace(/ /g, '_'))}`,
      description: null,
      images: [],
      fetchedAt: new Date().toISOString().slice(0, 10)
    };
  }
}

const banner = `/**
 * Generated by scripts/fetch-images.mjs on ${new Date().toISOString()}.
 * Photography and licence metadata from Wikimedia Commons / Wikipedia.
 * Each image carries its source URL and licence label for attribution.
 * Do not hand-edit; re-run the fetch script when adding destinations.
 */
`;
writeFileSync(
  'backend/src/data/images.js',
  `${banner}export const DESTINATION_IMAGES = ${JSON.stringify(OUT, null, 2)};\n`
);
console.log(`\nWrote backend/src/data/images.js (${Object.keys(OUT).length} destinations).`);
