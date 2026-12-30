// Ping IndexNow only after a successful production deploy, when the new
// URLs are actually live. Preview and branch deploys skip it.
import { readFileSync, existsSync } from "node:fs";

async function ping() {
  const context = process.env.CONTEXT || "";
  if (context !== "production") {
    console.log("IndexNow: skipped (not a production deploy).");
    return;
  }

  const keyPath = existsSync("dist/indexnow-key.txt")
    ? "dist/indexnow-key.txt"
    : "public/indexnow-key.txt";
  if (!existsSync(keyPath)) {
    console.error("IndexNow: key file missing.");
    return;
  }
  const key = readFileSync(keyPath, "utf8").trim();
  const sitemapPath = existsSync("dist/sitemap-0.xml") ? "dist/sitemap-0.xml" : "";
  if (!sitemapPath) {
    console.log("IndexNow: no sitemap found.");
    return;
  }
  const sitemap = readFileSync(sitemapPath, "utf8");
  const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map((m) => m[1])
    .filter((u) => u.startsWith("https://epaypos.net"));
  if (!urls.length) {
    console.log("IndexNow: no sitemap URLs found.");
    return;
  }

  // IndexNow accepts up to 10,000 URLs per request. Send the full list in
  // batches rather than silently dropping anything past 100.
  const batchSize = 1000;
  for (let i = 0; i < urls.length; i += batchSize) {
    const urlList = urls.slice(i, i + batchSize);
    try {
      const res = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          host: "epaypos.net",
          key,
          keyLocation: `https://epaypos.net/${key}.txt`,
          urlList,
        }),
      });
      console.log("IndexNow:", res.status, urlList.length, "URLs");
    } catch (err) {
      console.error("IndexNow: ping failed", err);
    }
  }
}

export const onSuccess = ping;
