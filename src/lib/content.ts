// Single entry point for all site content.
// Pages import from here — never read the JSON files directly, and never
// hardcode a price, feature, or piece of copy into a page.

import siteData from "../../content/site.json";
import pricingData from "../../content/pricing.json";
import productsData from "../../content/products.json";
import featuresData from "../../content/features.json";
import industriesData from "../../content/industries.json";
import faqData from "../../content/faq.json";
import testimonialsData from "../../content/testimonials.json";
import capabilitiesData from "../../content/capabilities.json";
import integrationsData from "../../content/integrations.json";
import headingsData from "../../content/headings.json";
import storeData from "../../content/store.json";
import thirdPartyData from "../../content/third-party.json";
import enquiryData from "../../content/enquiry.json";
import statementAnalyzerData from "../../content/statement-analyzer.json";
import statementSavingsCalculatorData from "../../content/statement-savings-calculator.json";
import partnersData from "../../content/partners.json";

export const site = siteData;
export const pricing = pricingData;
export const products = productsData.products;
export const featureCategories = featuresData.categories;
export const industries = industriesData.industries;
export const faqs = faqData.faqs;

/**
 * FAQPage JSON-LD from a list of {q, a}. Returns null for an empty list, so a
 * page without its own FAQs emits no schema at all.
 *
 * Only ever pass a list that is UNIQUE to the page. The shared subset from
 * faq.json is shown on several pages for the reader's benefit; marking the
 * same Q&As up on all of them is duplicate structured data, which Google
 * discards rather than rewards.
 */
/** The office address as schema.org PostalAddress, from content/site.json.
 *  Both this file and Base.astro emit LocalBusiness markup; before this they
 *  each carried their own copy of the street, so changing the address meant
 *  editing code in two places and the two could silently disagree. */
export function postalAddress() {
  const a = (siteData as any).contact.postal;
  return {
    "@type": "PostalAddress",
    streetAddress: a.street,
    addressLocality: a.locality,
    addressRegion: a.region,
    postalCode: a.postal_code,
    addressCountry: a.country,
  };
}

export function faqSchema(list: Array<{ q: string; a: string }> | null | undefined) {
  if (!list?.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: list.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/**
 * Service JSON-LD for the things EPAY does rather than sells as hardware —
 * the statement review, the processing programs, the menu buildout. Answer
 * engines asked "who will read my merchant statement" are matching a service,
 * not a product.
 */
export function serviceSchema(opts: {
  name: string;
  description: string;
  url: string;
  areaServed?: string[];
  price?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: opts.name,
    description: opts.description,
    url: opts.url,
    provider: {
      "@type": "LocalBusiness",
      name: siteData.brand.name,
      telephone: siteData.contact.phone,
      address: postalAddress(),
    },
    ...(opts.areaServed?.length ? { areaServed: opts.areaServed } : {}),
    ...(opts.price
      ? { offers: { "@type": "Offer", price: opts.price, priceCurrency: "USD" } }
      : {}),
  };
}
export const testimonials = testimonialsData.testimonials;
export const stats = testimonialsData.stats;

/**
 * Review / aggregateRating nodes for the LocalBusiness schema, built from real
 * entries in testimonials.json. Returns {} while that file is empty, so the
 * schema simply does not carry the keys rather than carrying hollow ones.
 *
 * aggregateRating is computed ONLY from entries that actually have a `rating`.
 * A quote with no rating still becomes a Review node; it just does not invent
 * five stars to sit under it.
 */
export function reviewSchema() {
  const list = (testimonials as any[]) ?? [];
  if (!list.length) return {};

  const review = list.map((t) => ({
    "@type": "Review",
    reviewBody: t.quote,
    author: { "@type": "Person", name: t.name },
    ...(t.business || t.location
      ? { itemReviewed: { "@type": "LocalBusiness", name: [t.business, t.location].filter(Boolean).join(", ") } }
      : {}),
    ...(t.date ? { datePublished: t.date } : {}),
    ...(typeof t.rating === "number"
      ? { reviewRating: { "@type": "Rating", ratingValue: t.rating, bestRating: 5, worstRating: 1 } }
      : {}),
  }));

  const rated = list.filter((t) => typeof t.rating === "number");
  const aggregate = rated.length
    ? {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: Number((rated.reduce((sum, t) => sum + t.rating, 0) / rated.length).toFixed(2)),
          reviewCount: rated.length,
          bestRating: 5,
          worstRating: 1,
        },
      }
    : {};

  return { review, ...aggregate };
}
export const capabilities = capabilitiesData.capabilities;
export const integrations = integrationsData.integrations;
export const store = storeData;
export const thirdPartyPlatforms = (thirdPartyData as any).platforms;
export const enquiry = enquiryData;
export const statementAnalyzer = statementAnalyzerData;
export const statementSavingsCalculator = statementSavingsCalculatorData;
export const partners = partnersData;

/** What the browser needs to attribute a visit: ids, slugs, nothing else. */
export function partnerConfig() {
  return {
    param: (partnersData as any).param,
    days: (partnersData as any).window_days,
    partners: (partnersData as any).partners
      .filter((p: any) => p.active)
      .map((p: any) => ({
        id: p.id,
        name: p.name,
        application_slug: p.application_slug || "",
        lead_slug: p.lead_slug || "",
      })),
  };
}

/**
 * Every piece of equipment a merchant can ask about, in one list.
 *
 * The enquiry dropdown and the `data-enquire` hooks on product cards both read
 * from this, so a card can never offer an option the form does not have. Ids
 * are namespaced by source because a shop item and a product could otherwise
 * collide.
 */
export type EquipmentOption = { id: string; name: string; group: string };

export function equipmentOptions(): EquipmentOption[] {
  const g = (enquiryData as any).groups;
  const out: EquipmentOption[] = [];

  for (const p of productsData.products as any[]) {
    out.push({ id: `product:${p.id}`, name: p.name, group: g.epay });
  }
  for (const i of (storeData as any).items as any[]) {
    out.push({ id: `shop:${i.id}`, name: i.name, group: g.shop });
  }
  for (const plat of (thirdPartyData as any).platforms as any[]) {
    for (const it of plat.items ?? []) {
      out.push({
        id: `third-party:${plat.slug}:${slugify(it.name)}`,
        name: `${plat.name} — ${it.name}`,
        group: g.third_party,
      });
    }
  }
  return out;
}

/** Stable id fragment for an item name. Must match what the cards emit. */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Capabilities relevant to a vertical. "both" always applies. */
export function capabilitiesFor(audience: "restaurant" | "retail") {
  return capabilities.filter((c) => c.audience === audience || c.audience === "both");
}

export function integrationsFor(audience: "restaurant" | "retail") {
  return integrations.filter((i) => i.audience === audience || i.audience === "both");
}

/** Money, formatted one way everywhere. Always rendered in the mono face. */
export function money(n: number): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  });
}

export function planById(id: string) {
  const published = pricing.plans.find((p) => p.id === id);
  if (published) return published;
  // salon-spa still recommends "lite". That page stays as it is on main, so
  // the unpublished legacy plan is kept only for lookups, not for /pricing/.
  return ((pricing as any).legacy_plans ?? []).find((p: any) => p.id === id);
}

/** Internal paths get a trailing slash so a click does not take a 301 hop. */
export function slash(href: string): string {
  if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("#")) {
    return href;
  }
  const hash = href.indexOf("#");
  const query = href.indexOf("?");
  let cut = href.length;
  if (hash !== -1) cut = Math.min(cut, hash);
  if (query !== -1) cut = Math.min(cut, query);
  const path = href.slice(0, cut);
  const rest = href.slice(cut);
  if (path === "/" || path.endsWith("/")) return href;
  // File URLs keep their extension and must not gain a trailing slash.
  if (/\.[a-z0-9]+$/i.test(path)) return href;
  return path + "/" + rest;
}

/**
 * Monthly lease rate for one unit of a product.
 *
 * `lease_monthly` on the product wins when present — some hardware is not on
 * either standard tier. Otherwise it falls back to the small/large rate in
 * pricing.json. Four components derived this independently before; they all
 * call this now, so a rate cannot be right in the builder and wrong on the
 * product page.
 */
export function leaseMonthly(product: any): number {
  if (typeof product?.lease_monthly === "number") return product.lease_monthly;
  const lease = (pricingData as any).hardware.lease;
  return product?.lease_tier === "small" ? lease.small_monthly : lease.large_monthly;
}

export function productById(id: string) {
  return products.find((p) => p.id === id);
}

export function featureCategoryById(id: string) {
  return featureCategories.find((c) => c.id === id);
}

/** Cheapest plan — used in hero copy so the number can never go stale. */
export function startingPrice(): number {
  const live = pricing.plans.filter((p: any) => !p.waitlist);
  return Math.min(...live.map((p) => p.price));
}

/** Section headings. Never hardcode a heading into a page — add it to headings.json. */
export const headings = headingsData;

/** Fill {name}/{list} tokens in a heading template. */
export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
}

const SMALL_WORDS = new Set(["a","an","the","and","but","or","nor","for","so","yet","as","at","by","in","of","off","on","per","to","via","vs","with","from","into","onto"]);

/** Title Case for heading fragments that come from lists (e.g. product best_for). */
export function titleCase(s: string): string {
  return s
    .split(" ")
    .map((w, i, all) => {
      if (/[A-Z]/.test(w.slice(1))) return w;
      if (i > 0 && i < all.length - 1 && SMALL_WORDS.has(w.toLowerCase())) return w.toLowerCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}
