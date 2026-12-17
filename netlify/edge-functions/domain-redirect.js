import { CONFIG, isLocalOrPreviewHost, enforceCanonicalDomain } from "./shared-config.js";

const PROV_QUERY_MAP = {
  chiangrai: "chiangrai",
  lampang: "lampang",
  "khon-kaen": "khon-kaen",
  khonkaen: "khon-kaen",
  khon_kaen: "khon-kaen",
  chiangmai: "chiangmai",
  chiang_mai: "chiangmai",
  "chiang-mai": "chiangmai",
  udonthani: "udonthani",
  phuket: "phuket"
};

const HTML_REDIRECT_MAP = {
  "/profiles.html": "/profiles",
  "/index-en.html": "/index-en",
  "/locations.html": "/locations",
  "/about.html": "/about",
  "/faq.html": "/faq",
  "/blog.html": "/blog",
  "/privacy-policy.html": "/privacy-policy",
  "/nimman.html": "/location/chiangmai/nimman",
  "/niman.html": "/location/chiangmai/nimman"
};

export default async function handler(request, context) {
  const redirectResponse = enforceCanonicalDomain(request);
  if (redirectResponse) return redirectResponse;

  const url = new URL(request.url);
  const method = (request.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") {
    const origin = isLocalOrPreviewHost(url.hostname) ? url.origin : CONFIG.PRIMARY_DOMAIN;
    const lowerPath = url.pathname.toLowerCase();

    const provParam = (url.searchParams.get("province") || "").trim().toLowerCase();
    const mappedProv = PROV_QUERY_MAP[provParam];
    if (mappedProv && (lowerPath === "/" || lowerPath === "/profiles" || lowerPath === "/profiles.html")) {
      return Response.redirect(`${origin}/location/${mappedProv}`, 301);
    }

    if (HTML_REDIRECT_MAP[lowerPath]) {
      return Response.redirect(`${origin}${HTML_REDIRECT_MAP[lowerPath]}`, 301);
    }
  }

  return context.next();
}
