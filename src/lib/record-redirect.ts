import { redirect, RedirectType } from "next/navigation";

export function redirectToRecords(
  path: string,
  result: "duplicate" | "saved" | "deleted" | "postponed" | "completed" | "changed" | "renewed" | "failed",
): never {
  // A fresh key resets open dialogs even on consecutive saves on the same page.
  redirect(`${path}?result=${result}-${crypto.randomUUID()}#records`, RedirectType.replace);
}
