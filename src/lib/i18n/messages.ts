import sk from "./sk.json" with { type: "json" };

export function translator(language?: string | null) {
  const slovak = language === "sk";
  const locale = slovak ? "sk-SK" : "cs-CZ";
  // Only UI messages belong here. IDs, form values and user text stay unchanged.
  function t(message: string) {
    return slovak && Object.hasOwn(sk, message) ? sk[message as keyof typeof sk] : message;
  }
  t.locale = locale;
  t.currency = (value: number, currency = "EUR", fractionDigits = 0) =>
    new Intl.NumberFormat(locale, {
      style: "currency", currency, minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits,
    }).format(value);
  return t;
}
