#!/usr/bin/env python3
import os, re, shutil

MJ_PATH = "main.js"
code = open(MJ_PATH, "r", encoding="utf-8").read()

if "fetchProfileReviewsForLightbox" in code:
    print("ℹ️ main.js รองรับการโหลดรีวิวใน Lightbox อยู่แล้ว")
    raise SystemExit(0)

bak = os.path.expanduser(f"~/my-web-backups/main.js.bak_full_rev_{os.path.basename(MJ_PATH)}")
shutil.copy2(MJ_PATH, bak)

# หาฟังก์ชัน openLightboxModal เพื่อแทรกการดึงรีวิวและเรนเดอร์กล่องรีวิวเข้าไป
target_lightbox = "window.openLightboxModal = function (profile) {"
if target_lightbox not in code:
    raise SystemExit("❌ ไม่พบฟังก์ชัน openLightboxModal ใน main.js")

injection_code = r"""window.openLightboxModal = function (profile) {
    if (!profile) return;
    
    // 🟢 โหลดรีวิวจริงและเรนเดอร์ฟอร์มรีวิวใน Lightbox ให้สมบูรณ์เหมือนหน้าตรง
    setTimeout(async () => {
      try {
        const revSecId = "lightbox-reviews-container";
        let revSec = document.getElementById(revSecId);
        const modalContainer = document.getElementById("lightboxScrollBody") || document.getElementById("lightbox-content-wrapper-el");
        if (modalContainer && !revSec) {
          revSec = document.createElement("div");
          revSec.id = revSecId;
          revSec.style.cssText = "margin-top: 1.25rem; margin-bottom: 1.25rem; background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04); text-align: left;";
          // แทรกไว้ก่อน footer หรือท้ายสุดของ scroll body
          modalContainer.appendChild(revSec);
        }
        if (revSec) {
          revSec.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px dashed rgba(124, 58, 237, 0.15); padding-bottom: 10px; margin-bottom: 12px;">
              <div>
                <h2 style="font-size: 13.5px; font-weight: 900; color: #140F22; margin: 0;">⭐ รีวิวจากผู้ใช้บริการจริง</h2>
                <div id="lbReviewsSummary"><span style="font-size: 11px; color: #64748B;">กำลังโหลดรีวิว...</span></div>
              </div>
              <button type="button" data-action="open-review-modal" data-profile-id="${profile.id}" data-profile-name="น้อง${escapeHTML(profile.name || '')}" style="background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); color: #FFFFFF; border: none; padding: 7px 14px; border-radius: 100px; font-size: 12px; font-weight: 800; cursor: pointer; box-shadow: 0 2px 8px rgba(225, 29, 72, 0.3);">
                ✍️ เขียนรีวิว
              </button>
            </div>
            <div id="lbReviewsList">
              <p style="font-size: 12px; color: #64748B; text-align: center; margin: 10px 0;">กำลังโหลดความคิดเห็น...</p>
            </div>
          `;

          // ดึงรีวิวจริงผ่าน API /api/reviews
          const res = await fetch(`/api/reviews?profileId=${profile.id}`);
          const json = await res.json();
          const listContainer = document.getElementById("lbReviewsList");
          const sumContainer = document.getElementById("lbReviewsSummary");
          if (sumContainer) {
            sumContainer.innerHTML = json.count > 0 
              ? `<span style="font-size: 11px; color: #64748B;">คะแนนเฉลี่ย <strong style="color: #7C3AED; font-size: 13px;">${json.avg}</strong> / 5.0 (${json.count} รีวิว)</span>`
              : `<span style="font-size: 11px; color: #0F766E; font-weight: 700;">✓ ยืนยันตัวตนแล้ว • ร่วมแชร์ประสบการณ์คนแรก</span>`;
          }
          if (listContainer) {
            if (!json.reviews || json.reviews.length === 0) {
              listContainer.innerHTML = `<p style="font-size: 12px; color: #64748B; text-align: center; margin: 10px 0;">มีประสบการณ์นัดพบกับน้อง${escapeHTML(profile.name || '')}? ร่วมแบ่งปันความประทับใจเป็นคนแรกได้เลยค่ะ ✨</p>`;
            } else {
              listContainer.innerHTML = json.reviews.map(r => {
                const rTags = Array.isArray(r.tags) ? r.tags : [];
                const rStars = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
                return `
                  <div style="background: #FAF8FD; border: 1.5px solid rgba(124, 58, 237, 0.12); border-radius: 12px; padding: 10px 12px; margin-bottom: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                      <strong style="color: #140F22; font-size: 12.5px;">${escapeHTML(r.reviewer_name || "ผู้ใช้ไม่ประสงค์ออกนาม")}${r.is_verified_booking ? '<span style="color:#047857;font-size:10.5px;font-weight:800;margin-left:6px;background:#ECFDF5;padding:1px 7px;border-radius:100px;">✓ ยืนยันการนัดพบจริง</span>' : ""}</strong>
                      <span style="color: #F59E0B; font-size: 11px; letter-spacing: 1px;">${"★".repeat(rStars)}${"☆".repeat(5 - rStars)}</span>
                    </div>
                    ${rTags.length ? `<div style="display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px;">${rTags.map(t => `<span style="background: rgba(124, 58, 237, 0.08); color: #6D28D9; padding: 1px 7px; border-radius: 100px; font-size: 10px; font-weight: 700;">#${escapeHTML(t)}</span>`).join("")}</div>` : ""}
                    <p style="font-size: 12px; color: #334155; line-height: 1.5; margin: 0 0 6px 0;">${escapeHTML(r.comment || "")}</p>
                    <div style="display: flex; justify-content: space-between; align-items: center; font-size: 10.5px; color: #64748B;">
                      <span>${r.created_at ? new Date(r.created_at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" }) : "เมื่อเร็วๆ นี้"}</span>
                      <button type="button" onclick="window.likeHelpfulReview('${escapeHTML(String(r.id))}', this)" style="background: none; border: 1px solid rgba(124, 58, 237, 0.2); border-radius: 100px; padding: 2px 8px; color: #6D28D9; font-size: 10.5px; font-weight: 700; cursor: pointer;">
                        👍 มีประโยชน์ (${Number(r.helpful_count) || 0})
                      </button>
                    </div>
                  </div>
                `;
              }).join("");
            }
          }
        }
      } catch (err) {
        console.warn("Failed to load lightbox reviews:", err);
      }
    }, 100);

    """

code = code.replace(target_lightbox, target_lightbox + "\n" + injection_code, 1)
open(MJ_PATH, "w", encoding="utf-8").write(code)
print("✅ อัปเกรด main.js ให้ Lightbox โหลดรีวิวจริงสำเร็จ!")
