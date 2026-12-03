export const COOKIE_NAME = "jareer_session";
export const SESSION_DAYS = 7;

export const DEMO_USERS = {
  jareer: {
    email: "jareer@demo.jareer.bank",
    password: "Demo-Jareer-10000",
    fullName: "Jareer Ahmed",
    phone: "03011110001",
    role: "CUSTOMER" as const,
    city: "Karachi",
    openingPkr: 10_000,
    currentNumber: "JR-CUR-10001",
    walletNumber: "JR-WAL-10001",
  },
  faisal: {
    email: "faisal@demo.jareer.bank",
    password: "Demo-Faisal-200M",
    fullName: "Faisal Ali",
    phone: "03022220002",
    role: "ADMIN" as const,
    city: "Lahore",
    openingPkr: 200_000_000,
    currentNumber: "JR-CUR-20002",
    walletNumber: "JR-WAL-20002",
  },
} as const;

export const FICTIONAL_MERCHANT = {
  name: "Fictional Game Market",
  phone: "03000000441",
  label: "Merchant",
} as const;

export const FICTIONAL_DECLINE_MESSAGE =
  "DEMO ONLY. This fictional game-marketplace payment was declined. It imitates a checkout error you might see on a game platform such as Roblox. No real charge was created and no demo funds were deducted.";

export const RECEIVE_LIMIT_PAISA = 100_000_000n;
export const MAX_TRANSFER_PAISA = 50_000_000_000n;
