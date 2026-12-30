"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export function AccountActivity() {
  const router = useRouter();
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
    const options = { signal: controller.signal };
    let hiddenAt = document.hidden ? Date.now() : 0;
    let disconnected = !navigator.onLine;
    let lastRefresh = 0;
    function resume(event: Event) {
      if (document.hidden) {
        hiddenAt ||= Date.now();
        return;
      }
      if (!navigator.onLine) return;
      const now = Date.now();
      const stale = disconnected || event.type === "online" ||
        (event instanceof PageTransitionEvent && event.persisted) ||
        (hiddenAt && now - hiddenAt >= 60000);
      hiddenAt = 0;
      disconnected = false;
      if (!stale || now - lastRefresh < 30000) return;
      lastRefresh = now;
      // Preserve client state and unsaved form fields across a resume.
      router.refresh();
    }
    window.addEventListener("offline", () => { disconnected = true; }, options);
    window.addEventListener("online", resume, options);
    window.addEventListener("pageshow", resume, options);
    document.addEventListener("visibilitychange", resume, options);
    for (const event of ["pageshow","visibilitychange","pointerdown","keydown","scroll","online"]) {
      window.addEventListener(event, record, { signal:controller.signal, passive:true, capture:true });
    }
    void record();
    return () => controller.abort();
  }, [router]);
  return null;
}
