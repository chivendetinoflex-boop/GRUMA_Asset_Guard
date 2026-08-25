export function formatCurrency(value: number | null | undefined, currency = "USD") {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactCurrency(value: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function daysUntil(value: string | null | undefined) {
  if (!value) return null;
  const target = new Date(value).getTime();
  if (Number.isNaN(target)) return null;
  return Math.ceil((target - Date.now()) / 86_400_000);
}

export function initials(name: string | null | undefined) {
  if (!name) return "GR";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/** Net book value using straight line or reducing balance depreciation. */
export function netBookValue(input: {
  purchase_cost: number | null;
  purchase_date: string | null;
  useful_life_years: number | null;
  depreciation_method: string | null;
  residual_value?: number | null;
}) {
  const cost = input.purchase_cost ?? 0;
  if (!cost || !input.purchase_date || input.depreciation_method === "none") return cost;
  const life = input.useful_life_years && input.useful_life_years > 0 ? input.useful_life_years : 5;
  const residual = input.residual_value ?? 0;
  const years = (Date.now() - new Date(input.purchase_date).getTime()) / (365.25 * 86_400_000);
  if (years <= 0) return cost;
  if (input.depreciation_method === "reducing_balance") {
    const rate = 1 / life;
    return Math.max(residual, cost * Math.pow(1 - rate, years));
  }
  const annual = (cost - residual) / life;
  return Math.max(residual, cost - annual * years);
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((h) => escape(row[h])).join(","))].join("\n");
}

export function downloadFile(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}