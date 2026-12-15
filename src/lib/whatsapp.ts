import { formatCurrency, formatDate } from "@/lib/format";

export type PaymentDetailsInfo = {
  upiId?: string | null;
  upiNumber?: string | null;
  upiQrUrl?: string | null;
  bankName?: string | null;
  accountHolder?: string | null;
  accountNumber?: string | null;
  ifscCode?: string | null;
  companyName?: string | null;
};

export function buildPaymentReminderText(params: {
  clientName: string;
  dueAmount: number;
  jcbName?: string;
  tripDate?: string | Date;
  workLocation?: string | null;
  workedHours?: number;
  ratePerHour?: number;
} & PaymentDetailsInfo): string {
  const lines: string[] = [
    `Hello ${params.clientName},`,
    `Payment Reminder from *${params.companyName || "JCB Fleet Pro"}*:`,
    "",
  ];

  if (params.jcbName) lines.push(`- Machine: ${params.jcbName}`);
  if (params.tripDate) lines.push(`- Date: ${formatDate(params.tripDate)}`);
  if (params.workLocation) lines.push(`- Work Place: ${params.workLocation}`);
  if (params.workedHours && params.ratePerHour) {
    lines.push(`- Work: ${params.workedHours} hrs x ${formatCurrency(params.ratePerHour)}/hr`);
  }

  lines.push(`- *Balance Due: ${formatCurrency(params.dueAmount)}*`);

  if (params.upiQrUrl) {
    lines.push("", "📲 *Please pay using the QR code above* (or via UPI / Bank below):");
  }

  if (params.upiId || params.upiNumber) {
    lines.push("", "*UPI Payment Details:*");
    if (params.upiId) lines.push(`- UPI ID: ${params.upiId}`);
    if (params.upiNumber) lines.push(`- PhonePe / GPay No: ${params.upiNumber}`);
  }

  if (params.bankName || params.accountNumber) {
    lines.push("", "*Bank Transfer Details:*");
    if (params.accountHolder) lines.push(`- Name: ${params.accountHolder}`);
    if (params.bankName) lines.push(`- Bank: ${params.bankName}`);
    if (params.accountNumber) lines.push(`- A/C No: ${params.accountNumber}`);
    if (params.ifscCode) lines.push(`- IFSC: ${params.ifscCode}`);
  }

  lines.push("", "Thank you!");
  return lines.join("\n");
}

export function buildWhatsAppReminderUrl(
  params: Parameters<typeof buildPaymentReminderText>[0] & { phone?: string | null }
): string {
  const digits = (params.phone ?? "").replace(/\D/g, "");
  const normalizedPhone =
    digits.length === 10 ? `91${digits}` : digits.length >= 11 ? digits : "";
  const text = encodeURIComponent(buildPaymentReminderText(params));
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${text}`
    : `https://wa.me/?text=${text}`;
}
