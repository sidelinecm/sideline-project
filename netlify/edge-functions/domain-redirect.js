export default async function handler(request, context) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();

  // 1. ข้ามการทำงานเมื่อรันบนเครื่อง Localhost
  if (host === "localhost" || host === "127.0.0.1") {
    return context.next();
  }

  // 2. ดักจับโปรโตคอลให้แม่นยำ (ตัดเศษลูกน้ำกรณี Cloudflare/Proxy ส่งมาซ้อน เช่น "https, https")
  const rawProto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  const proto = rawProto.split(",")[0].trim().toLowerCase();

  // 3. กฎอัตโนมัติ: ถ้า "ไม่ใช่ firstmodelhub.com" หรือ "ไม่ใช่ https" ให้ 301 ไป https://firstmodelhub.com ทันที
  if (host !== "firstmodelhub.com" || proto !== "https") {
    url.hostname = "firstmodelhub.com";
    url.protocol = "https:";
    url.port = "";
    return Response.redirect(url.toString(), 301);
  }

  return context.next();
}