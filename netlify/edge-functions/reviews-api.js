import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import { CONFIG } from "./shared-config.js";

export default async (req) => {
  const url = new URL(req.url);
  const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);

  // 1. GET: ดึงเฉพาะรีวิวที่ approved แล้วของน้องคนนั้นมาแสดง
  if (req.method === "GET") {
    const profileId = url.searchParams.get("profileId");
    if (!profileId) return new Response(JSON.stringify({ error: "Missing profileId" }), { status: 400 });

    const { data: reviews, error } = await supabase
      .from("profile_reviews")
      .select("id, reviewer_name, rating, title, comment, tags, helpful_count, created_at")
      .eq("profile_id", profileId)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) return new Response(JSON.stringify({ reviews: [], avg: 5.0, count: 0 }), { status: 200 });

    const count = reviews.length;
    const avg = count > 0 ? (reviews.reduce((acc, r) => acc + r.rating, 0) / count).toFixed(1) : "5.0";

    return new Response(JSON.stringify({ reviews, avg, count }), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, s-maxage=60" }
    });
  }

  // 2. POST /helpful: กดปุ่มมีประโยชน์
  if (req.method === "POST" && url.pathname.endsWith("/helpful")) {
    const body = await req.json().catch(() => ({}));
    const reviewId = Number(body.reviewId);
    if (reviewId > 0) {
      await supabase.rpc("increment_review_helpful", { review_id_to_update: reviewId });
    }
    return new Response(JSON.stringify({ success: true }), { headers: { "Content-Type": "application/json" } });
  }

  // 3. POST: รับรีวิวใหม่จากลูกค้า (ตรวจกันสแปม/เบอร์โทร/LINE แล้วบันทึกเป็น pending)
  if (req.method === "POST") {
    try {
      const body = await req.json();
      const profileId = Number(body.profileId);
      const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
      const title = String(body.title || "").trim().slice(0, 80);
      const comment = String(body.comment || "").trim().slice(0, 400);
      const isAnon = Boolean(body.isAnon);
      const name = isAnon ? "ผู้ใช้ไม่ประสงค์ออกนาม" : (String(body.name || "ผู้ใช้บริการ").trim().slice(0, 30));
      const tags = Array.isArray(body.tags) ? body.tags.slice(0, 5) : [];

      if (!profileId || comment.length < 5) {
        return new Response(JSON.stringify({ error: "กรุณากรอกความคิดเห็นอย่างน้อย 5 ตัวอักษรค่ะ" }), { status: 400 });
      }

      // ดักจับห้ามใส่ลิงก์, เบอร์โทร, ID LINE (กันมิจฉาชีพ)
      const hasUrl = /(https?:\/\/|www\.|\.com|\.me|\.in|\.net)/i.test(comment + " " + title);
      const hasPhone = /(0\d{1,2}-?\d{3,4}-?\d{4})/i.test(comment + " " + title);
      const hasLine = /(id\s*line|line:?|ไลน์:?|@\w+)/i.test(comment + " " + title);

      if (hasUrl || hasPhone || hasLine) {
        return new Response(JSON.stringify({ error: "เพื่อความปลอดภัย ไม่อนุญาตให้ระบุเบอร์โทรศัพท์, ID LINE หรือลิงก์ภายนอกในรีวิวค่ะ" }), { status: 400 });
      }

      const { error: insErr } = await supabase.from("profile_reviews").insert([{
        profile_id: profileId,
        reviewer_name: name,
        is_anonymous: isAnon,
        rating,
        title: title || "รีวิวความประทับใจ",
        comment,
        tags,
        status: "pending" // รอแอดมินตรวจใน Supabase ก่อน
      }]);

      if (insErr) throw insErr;

      return new Response(JSON.stringify({ 
        success: true, 
        message: "ส่งรีวิวเรียบร้อยแล้วค่ะ! แอดมินกำลังตรวจสอบความเรียบร้อยก่อนแสดงผลบนหน้าเว็บนะคะ" 
      }), {
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    } catch (e) {
      return new Response(JSON.stringify({ error: "เกิดข้อผิดพลาดในการบันทึก กรุณาลองใหม่อีกครั้ง" }), { status: 500 });
    }
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config = { path: "/api/reviews*" };