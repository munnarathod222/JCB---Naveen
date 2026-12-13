import { formatCurrency, formatDate } from "@/lib/format";

export function buildWhatsAppReminderUrl(params: {
  phone?: string | null;
  clientName: string;
  dueAmount: number;
  jcbName?: string;
  tripDate?: string | Date;
  workLocation?: string | null;
  workedHours?: number;
  ratePerHour?: number;
  upiId?: string | null;
  companyName?: string | null;
  invoiceUrl?: string;
}): string {
  const digits = (params.phone ?? "").replace(/\D/g, "");
  const normalizedPhone =
    digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : "";

  const lines: string[] = [
    `Hello ${params.clientName},`,
    `Payment Reminder from *${params.companyName || "JCB Fleet Pro"}*:`,
    "",
  ];

  if (params.jcbName) lines.push(`• Machine: ${params.jcbName}`);
  if (params.tripDate) lines.push(`• Date: ${formatDate(params.tripDate)}`);
  if (params.workLocation) lines.push(`• Work Place: ${params.workLocation}`);
  if (params.workedHours && params.ratePerHour) {
    lines.push(`• Work: ${params.workedHours} hrs × ${formatCurrency(params.ratePerHour)}/hr`);
  }

  lines.push(`• *Balance Due: ${formatCurrency(params.dueAmount)}*`);

  if (params.invoiceUrl) {
    lines.push("", `📄 Invoice / Statement: ${params.invoiceUrl}`);
  }

  if (params.upiId) {
    const pn = encodeURIComponent(params.companyName || "JCB Fleet Pro");
    const am = params.dueAmount.toFixed(2);
    const upiLink = `upi://pay?pa=${encodeURIComponent(params.upiId)}&pn=${pn}&am=${am}&cu=INR`;
    lines.push("", `💳 Pay via UPI (${params.upiId}):`, upiLink);
  }

  lines.push("", "Thank you!");

  const text = encodeURIComponent(lines.join("\n"));
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${text}`
    : `https://wa.me/?text=${text}`;
}
