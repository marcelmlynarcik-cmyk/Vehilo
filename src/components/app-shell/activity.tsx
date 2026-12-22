"use client";
import { useEffect } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function AccountActivity() {
  useEffect(() => {
    let next = 0;
    async function record() {
      if (document.visibilityState !== "visible" || Date.now() < next) return;
      next = Date.now() + 600000;
      try {
        const { error } = await getSupabaseBrowserClient().rpc("record_activity").retry(false);
        if (error) next = Date.now() + 30000;
      } catch {
        next = Date.now() + 30000;
      }
    }
    const controller = new AbortController();
    for (const event of ["pageshow","visibilitychange","pointerdown","keydown","scroll","online"]) {
      window.addEventListener(event, record, { signal:controller.signal, passive:true, capture:true });
    }
    void record();
    return () => controller.abort();
  }, []);
  return null;
}
