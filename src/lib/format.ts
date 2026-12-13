export function formatCurrency(amount: number | null | undefined): string {
  const val = Number(amount ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(val);
}

export function formatHours(hours: number | null | undefined): string {
  const val = Number(hours ?? 0);
  return `${val.toFixed(1)} hrs`;
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function toInputDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

export function getExpiryStatus(expiryDate: Date | string | null | undefined): {
  label: string;
  tone: "expired" | "warning" | "ok" | "none";
  daysLeft: number | null;
} {
  if (!expiryDate) return { label: "No expiry", tone: "none", daysLeft: null };
  const exp = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  exp.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: `Expired ${Math.abs(diffDays)}d ago`, tone: "expired", daysLeft: diffDays };
  }
  if (diffDays === 0) {
    return { label: "Expires today", tone: "expired", daysLeft: 0 };
  }
  if (diffDays <= 30) {
    return { label: `Expires in ${diffDays}d`, tone: "warning", daysLeft: diffDays };
  }
  return { label: "Valid", tone: "ok", daysLeft: diffDays };
}
