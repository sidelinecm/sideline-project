import { createClient } from "https://esm.sh/@supabase/supabase-js@2.42.0";
import { CONFIG, formatLineUrl } from "./shared-config.js";

export default async (req) => {
  try {
    const url = new URL(req.url);
    const idNum = Number(url.searchParams.get("id"));
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return Response.redirect(CONFIG.DEFAULT_LINE_URL, 302);
    }

    const supabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
    const [profRes, setRes] = await Promise.all([
      supabase.from("profiles").select("id, lineId, active").eq("id", idNum).maybeSingle(),
      supabase.from("site_settings").select("value").eq("key", "admin_line_url").maybeSingle()
    ]);

    const adminLine = formatLineUrl(setRes?.data?.value, CONFIG.DEFAULT_LINE_URL);
    const prof = profRes?.data;
    if (!prof || !prof.active) {
      return Response.redirect(adminLine, 302);
    }

    const targetLine = formatLineUrl(prof.lineId, adminLine);
    return new Response(null, {
      status: 302,
      headers: {
        "Location": targetLine,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Robots-Tag": "noindex, nofollow"
      }
    });
  } catch (_) {
    return Response.redirect(CONFIG.DEFAULT_LINE_URL, 302);
  }
};

export const config = { cache: "manual" };