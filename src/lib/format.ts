const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const dateFmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" });

/** "just now", "5 minutes ago", "yesterday", or "Mar 4, 2026". */
export function formatRelative(date: Date | string, now = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = (d.getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 45) return "just now";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 7) return rtf.format(Math.round(diff / 86400), "day");
  return dateFmt.format(d);
}

export function formatTime(date: Date | string) {
  return timeFmt.format(typeof date === "string" ? new Date(date) : date);
}

export function formatFull(date: Date | string) {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${dateFmt.format(d)}, ${timeFmt.format(d)}`;
}
