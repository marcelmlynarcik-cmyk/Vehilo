export const categories = { bug: "Nahlásit chybu", idea: "Navrhnout vylepšení", comment: "Připomínka" };
export const statuses = { new: "Nové", open: "V řešení", resolved: "Vyřešeno" };
export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxUpload = 3_000_000;

export function isCategory(value: unknown): value is keyof typeof categories {
  return typeof value === "string" && Object.hasOwn(categories, value);
}

export function isStatus(value: unknown): value is keyof typeof statuses {
  return typeof value === "string" && Object.hasOwn(statuses, value);
}
