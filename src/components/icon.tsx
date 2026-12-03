export function Icon({ name }: { name: string }) {
  const common = { viewBox: "0 0 24 24", "aria-hidden": true as const };
  switch (name) {
    case "home":
      return <svg {...common}><path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" /></svg>;
    case "send":
      return <svg {...common}><path d="M4 12h11M12 6l6 6-6 6" /></svg>;
    case "wallet":
      return <svg {...common}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M16 14h3" /></svg>;
    case "receive":
      return <svg {...common}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>;
    case "users":
      return <svg {...common}><path d="M16 20v-1.5A3.5 3.5 0 0 0 12.5 15h-5A3.5 3.5 0 0 0 4 18.5V20M10 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 20v-1.2A3.2 3.2 0 0 0 17.2 15.6M16 6.2a2.6 2.6 0 0 1 0 5" /></svg>;
    case "clock":
      return <svg {...common}><circle cx="12" cy="12" r="8" /><path d="M12 8v5l3 2" /></svg>;
    case "bell":
      return <svg {...common}><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 19a2 2 0 0 0 4 0" /></svg>;
    case "user":
      return <svg {...common}><circle cx="12" cy="8" r="3" /><path d="M5 19a7 7 0 0 1 14 0" /></svg>;
    case "shield":
      return <svg {...common}><path d="M12 3 19 6v6c0 4.2-2.8 7.2-7 8.5C7.8 19.2 5 16.2 5 12V6z" /></svg>;
    case "admin":
      return <svg {...common}><path d="M4 19V6l8-3 8 3v13H4zM9 19v-5h6v5" /></svg>;
    default:
      return <svg {...common}><circle cx="12" cy="12" r="8" /></svg>;
  }
}
