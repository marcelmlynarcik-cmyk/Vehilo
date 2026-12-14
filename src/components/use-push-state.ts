"use client";

import { useEffect, useState } from "react";

export type PushState = "checking" | "unsupported" | "missing-key" | "denied" | "subscribed" | "unsubscribed";

async function readPushState(key: string): Promise<PushState> {
  if (!("Notification" in window && "serviceWorker" in navigator && "PushManager" in window)) {
    return "unsupported";
  }
  if (!key) return "missing-key";
  if (Notification.permission === "denied") return "denied";

  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  return subscription ? "subscribed" : "unsubscribed";
}

export function usePushState(key: string) {
  const [state, setState] = useState<PushState>("checking");

  useEffect(() => {
    let active = true;
    readPushState(key).then(
      (value) => { if (active) setState(value); },
      () => { if (active) setState("unsupported"); },
    );
    return () => { active = false; };
  }, [key]);

  return [state, setState] as const;
}
