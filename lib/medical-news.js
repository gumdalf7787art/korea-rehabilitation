import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const medicalNewsUrl = "https://www.monews.co.kr";
export const medicalNewsSource = "메디칼업저버";
const feedUrl = medicalNewsUrl + "/rss/allArticle.xml";
const cacheKey = "medical-news/headlines.json";
const minute = 60_000;
const xmlEntities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function readField(item, name) {
  const value = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1].trim() || "";
  const cdata = value.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  if (cdata) return cdata[1].trim();
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, key) => {
    if (!key.startsWith("#")) return xmlEntities[key.toLowerCase()];
    const codePoint = Number(key.startsWith("#x") || key.startsWith("#X") ? "0x" + key.slice(2) : key.slice(1));
    return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : entity;
  });
}

async function fetchHeadlines() {
  const response = await fetch(feedUrl, { signal: AbortSignal.timeout(4500) });
  if (!response.ok) throw new Error(`RSS HTTP ${response.status}`);
  const xml = await response.text();
  const headlines = [];
  const seen = new Set();
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const title = readField(item, "title");
    const href = readField(item, "link");
    if (!title || !href.startsWith(medicalNewsUrl + "/news/articleView.html?") || seen.has(href)) continue;
    const date = readField(item, "pubDate");
    seen.add(href);
    headlines.push({ title, href, date });
  }
  if (!headlines.length) throw new Error("RSS has no article links");
  return headlines.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30)
    .map(({ title, href, date }) => ({ title, href, date: date.match(/^\d{4}-\d{2}-\d{2}/)?.[0] || "" }));
}

async function refresh(bucket, previous) {
  let headlines = previous;
  let delay = 20 * minute;
  try {
    headlines = await fetchHeadlines();
  } catch (error) {
    console.warn("Medical news refresh failed", error.message);
    delay = 5 * minute;
  }
  try {
    await bucket.put(cacheKey, JSON.stringify({ headlines, retryAt: Date.now() + delay }));
  } catch (error) {
    console.warn("Medical news cache write failed", error.message);
  }
  return headlines;
}

export async function getMedicalNews() {
  try {
    const { env, ctx } = await getCloudflareContext({ async: true });
    const object = await env.FILES.get(cacheKey);
    const saved = object && await object.json();
    if (!saved) return await refresh(env.FILES, []);
    if (Date.now() >= saved.retryAt) ctx.waitUntil(refresh(env.FILES, saved.headlines));
    return saved.headlines;
  } catch (error) {
    console.warn("Medical news cache unavailable", error.message);
    return [];
  }
}
