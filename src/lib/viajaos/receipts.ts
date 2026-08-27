const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export function assertReceiptUpload(args: { mime: string; bytes: number }): void {
  if (!ALLOWED.has(args.mime)) throw new Error("mime not allowlisted");
  if (args.bytes > MAX_RECEIPT_BYTES) throw new Error("size exceeds 5MB");
  if (args.bytes <= 0) throw new Error("size invalid");
}

export const RECEIPT_BUCKET = "payment-receipts";
