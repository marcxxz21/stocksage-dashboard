export function currency(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "N/A";
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export function signedCurrency(value: number) {
  return `${value < 0 ? "-" : "+"}${currency(Math.abs(value))}`;
}

export function percent(value: number, digits = 2) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function plainNumber(value: number) {
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function compactNumber(value: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function dateTime(value: string | number | null | undefined) {
  if (!value) {
    return null;
  }
  const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.valueOf())) {
    return null;
  }
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}

/** Formats a YYYY-MM-DD trading day without shifting it into the viewer's time zone. */
export function tradingDay(value: string, withYear = false) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function normalizeTicker(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function toneText(value: number) {
  return value > 0 ? "text-gain" : value < 0 ? "text-loss" : "text-foreground";
}
