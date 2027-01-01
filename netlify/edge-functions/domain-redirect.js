import { CONFIG, isLocalOrPreviewHost, enforceCanonicalDomain } from "./shared-config.js";

export default async function handler(request, context) {
  const redirectResponse = enforceCanonicalDomain(request);
  if (redirectResponse) return redirectResponse;

  const url = new URL(request.url);
  const method = (request.method || "GET").toUpperCase();
  if ((method === "GET" || method === "HEAD") && url.pathname.toLowerCase() === "/index.html") {
    const origin = isLocalOrPreviewHost(url.hostname) ? url.origin : CONFIG.PRIMARY_DOMAIN;
    return new Response(null, {
      status: 301,
      headers: {
        "Location": `${origin}/`,
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "Netlify-CDN-Cache-Control": "public, s-maxage=86400"
      }
    });
  }

  return context.next();
}
