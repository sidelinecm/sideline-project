export default async function handler(request, context) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();

  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".netlify.app")) {
    return context.next();
  }

  const rawProto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const proto = rawProto.split(",")[0].trim().toLowerCase();

  if (host !== "firstmodelhub.com" || proto !== "https") {
    url.hostname = "firstmodelhub.com";
    url.protocol = "https:";
    url.port = "";
    return Response.redirect(url.toString(), 301);
  }

  return context.next();
}

export const config = {
  path: "/*"
};