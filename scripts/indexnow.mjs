// Ping IndexNow after a production deploy. Preview and local builds skip it.
import { readFileSync, existsSync } from "node:fs";

const context = process.env.CONTEXT || "";
const url = process.env.URL || "";
if (context !== "production" || !/epaypos\.net/.test(url)) {
  console.log("IndexNow: skipped (not a production epaypos.net deploy).");
  process.exit(0);
}

const key = readFileSync("public/indexnow-key.txt", "utf8").trim();
if (!key || !existsSync(`public/${key}.txt`)) {
  console.error("IndexNow: key file missing.");
  process.exit(0);
}

const sitemap = existsSync("dist/sitemap-0.xml")
  ? readFileSync("dist/sitemap-0.xml", "utf8")
  : "";
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith("https://epaypos.net"));
if (!urls.length) {
  console.log("IndexNow: no sitemap URLs found.");
  process.exit(0);
}

const body = {
  host: "epaypos.net",
  key,
  keyLocation: `https://epaypos.net/${key}.txt`,
  urlList: urls.slice(0, 100),
};

try {
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  });
  console.log("IndexNow:", res.status, urls.length, "URLs");
} catch (err) {
  console.error("IndexNow: ping failed", err);
}
