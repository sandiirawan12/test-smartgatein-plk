const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function getJakartaParts(date: Date): Record<string, string> {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") {
      parts[part.type] = part.value;
    }
  }
  return parts;
}

export function formatTanggalWaktuWib(
  value?: string | Date | null,
  fallback = "-"
): string {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;

  const p = getJakartaParts(date);
  const monthIdx = Math.max(0, Math.min(11, Number(p.month) - 1));
  const monthName = MONTH_SHORT_ID[monthIdx] ?? p.month;

  return `${p.day} ${monthName} ${p.year}, ${p.hour}:${p.minute}:${p.second} WIB`;
}

export function formatJamWib(value?: string | Date | null): string {
  const date = value ? (value instanceof Date ? value : new Date(value)) : new Date();
  if (Number.isNaN(date.getTime())) return "-";

  const p = getJakartaParts(date);
  return `${p.hour}:${p.minute}:${p.second} WIB`;
}
