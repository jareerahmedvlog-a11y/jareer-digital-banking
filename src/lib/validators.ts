import { MAX_TRANSFER_PAISA, RECEIVE_LIMIT_PAISA } from "./constants";

export function normalizeEmail(raw: string) {
  return raw.trim().toLowerCase();
}

export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 160;
}

export function normalizePhone(raw: string) {
  const digits = raw.replace(/[^\d]/g, "");
  const local = digits.startsWith("92") && digits.length === 12 ? `0${digits.slice(2)}` : digits;
  if (!/^03\d{9}$/.test(local)) return null;
  return local;
}

export function parseAmountToPaisa(raw: string, max = MAX_TRANSFER_PAISA) {
  const cleaned = raw.replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  if (whole.length > 12) return null;
  const paisa = BigInt(whole) * 100n + BigInt((frac + "00").slice(0, 2));
  if (paisa <= 0n || paisa > max) return null;
  return paisa;
}

export function cleanText(raw: string, max: number) {
  return raw.replace(/\s+/g, " ").trim().slice(0, max);
}

export function receiveLimitPaisa() {
  return RECEIVE_LIMIT_PAISA;
}
