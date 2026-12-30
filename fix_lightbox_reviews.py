#!/usr/bin/env python3
import os, re, shutil

MJ_PATH = "main.js"
code = open(MJ_PATH, "r", encoding="utf-8").read()

if "lightboxReviewsSection" in code:
    print("ℹ️ main.js รองรับกล่องรีวิวใน Lightbox อยู่แล้ว")
    raise SystemExit(0)

bak = os.path.expanduser(f"~/my-web-backups/main.js.bak_{os.path.basename(MJ_PATH)}")
shutil.copy2(MJ_PATH, bak)

target_spot = 'const hasDistinctZoneTitle = Boolean(primaryZone && primaryZone !== pProvText && !primaryZone.includes(pProvText));'

reviews_lightbox_code = r"""
      let lbReviewsSec = document.getElementById("lightboxReviewsSection");
      if (!lbReviewsSec) {
        const descBoxParent = faqSection ? faqSection.parentElement : null;
        if (descBoxParent) {
          lbReviewsSec = document.createElement("div");
          lbReviewsSec.id = "lightboxReviewsSection";
          lbReviewsSec.style.cssText = "margin-top: 1.25rem; margin-bottom: 1.25rem; background: #FFFFFF; border: 1.5px solid rgba(124, 58, 237, 0.15); border-radius: 16px; padding: 14px 16px; box-shadow: 0 2px 8px rgba(124, 58, 237, 0.04); text-align: left;";
          descBoxParent.insertBefore(lbReviewsSec, faqSection);
        }
      }
      if (lbReviewsSec) {
        lbReviewsSec.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px dashed rgba(124, 58, 237, 0.15); padding-bottom: 10px; margin-bottom: 12px;">
            <div>
              <h2 style="font-size: 13.5px; font-weight: 900; color: #140F22; margin: 0;">⭐ รีวิวจากผู้ใช้บริการจริง</h2>
              <span style="font-size: 11px; color: #64748B;">คะแนนเฉลี่ย <strong style="color: #7C3AED; font-size: 13px;">5.0</strong> / 5.0</span>
            </div>
            <button type="button" data-action="open-review-modal" data-profile-id="${targetProfile.id}" data-profile-name="${escapeHTML(displayName)}" style="background: linear-gradient(135deg, #7C3AED 0%, #E11D48 100%); color: #FFFFFF; border: none; padding: 7px 14px; border-radius: 100px; font-size: 12px; font-weight: 800; cursor: pointer; box-shadow: 0 2px 8px rgba(225, 29, 72, 0.3);">
              ✍️ เขียนรีวิว
            </button>
          </div>
          <p style="font-size: 12px; color: #64748B; text-align: center; margin: 10px 0;">มีประสบการณ์นัดพบกับ${escapeHTML(displayName)}? ร่วมแบ่งปันความประทับใจเป็นคนแรกได้เลยค่ะ ✨</p>
        `;
      }

      """

if target_spot in code:
    code = code.replace(target_spot, reviews_lightbox_code + target_spot, 1)
    open(MJ_PATH, "w", encoding="utf-8").write(code)
    print("✅ เพิ่มกล่องรีวิวใน main.js Lightbox สำเร็จ!")
else:
    print("❌ ไม่พบจุดเป้าหมายใน main.js")

