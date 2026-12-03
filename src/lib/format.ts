export function formatPkrFromPaisa(paisa: bigint | number) {
  const value = typeof paisa === "bigint" ? paisa : BigInt(paisa);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const rupees = abs / 100n;
  const frac = abs % 100n;
  const formatted = new Intl.NumberFormat("en-PK").format(rupees);
  const decimals = frac === 0n ? "" : `.${frac.toString().padStart(2, "0")}`;
  return `${negative ? "-" : ""}PKR ${formatted}${decimals}`;
}

export function formatWhen(date: Date | string | null | undefined) {
  if (!date) return "—";
  const value = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }).format(value);
}

export function formatAccountNumber(number: string) {
  return number.replace(/(.{4})/g, "$1 ").trim();
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("") || "JD";
}

export function maskPhone(phone: string) {
  if (phone.length < 6) return phone;
  return `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`;
}
