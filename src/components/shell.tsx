"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/lib/actions";
import { Icon } from "./icon";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: "home", test: "nav-dashboard" },
  { href: "/send", label: "Send money", icon: "send", test: "nav-send" },
  { href: "/wallet", label: "Mobile wallet", icon: "wallet", test: "nav-wallet" },
  { href: "/receive", label: "Receive", icon: "receive", test: "nav-receive" },
  { href: "/contacts", label: "Contacts", icon: "users", test: "nav-contacts" },
  { href: "/transactions", label: "Activity", icon: "clock", test: "nav-activity" },
  { href: "/notifications", label: "Alerts", icon: "bell", test: "nav-alerts" },
  { href: "/profile", label: "Profile", icon: "user", test: "nav-profile" },
  { href: "/security", label: "Security", icon: "shield", test: "nav-security" },
];

const TITLES: Record<string, string> = {
  "/dashboard": "Overview",
  "/send": "Send money",
  "/wallet": "Mobile wallet",
  "/receive": "Receive",
  "/contacts": "Contacts",
  "/transactions": "Activity",
  "/notifications": "Alerts",
  "/profile": "Profile",
  "/security": "Security",
  "/admin": "Admin",
};

function active(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
}

export function AppFrame({
  fullName,
  role,
  initials,
  unread,
  children,
}: {
  fullName: string;
  role: "CUSTOMER" | "ADMIN";
  initials: string;
  unread: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [moreState, setMoreState] = useState({ path: "", open: false });
  const more = moreState.open && moreState.path === pathname;
  function setMore(open: boolean) {
    setMoreState({ path: pathname, open });
  }
  const links = role === "ADMIN" ? [...LINKS, { href: "/admin", label: "Admin", icon: "admin", test: "nav-admin" }] : LINKS;
  const title = TITLES[pathname] ?? (pathname.startsWith("/transactions/") ? "Receipt" : "Jareer");

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="side-brand">
          <div className="mark">J</div>
          <div>
            <b>JAREER</b>
            <span>Digital banking demo</span>
          </div>
        </div>
        <nav className="nav">
          {links.map((link) => (
            <Link className={active(pathname, link.href) ? "active" : ""} data-testid={link.test} href={link.href} key={link.href}>
              <Icon name={link.icon} />
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          <div className="who">
            <div className="avatar">{initials}</div>
            <div>
              <strong>{fullName}</strong>
              <small>{role === "ADMIN" ? "Admin demo" : "Customer demo"}</small>
            </div>
          </div>
          <form action={logoutAction}>
            <button className="btn ghost full" type="submit" data-testid="logout">Sign out</button>
          </form>
          <p className="side-note">Simulated funds only. This is not a bank.</p>
        </div>
      </aside>
      <div className="main">
        <div className="demo-strip"><strong>Demo</strong> simulator · not a real bank · fictional balances</div>
        <header className="topbar">
          <div>
            <p className="kicker">Jareer demo</p>
            <h2>{title}</h2>
          </div>
          <div className="top-actions">
            <Link className="bell" href="/notifications" data-testid="nav-bell" aria-label="Alerts">
              <Icon name="bell" />
              {unread > 0 ? <span className="badge">{unread}</span> : null}
            </Link>
          </div>
        </header>
        <div className="content">{children}</div>
      </div>
      <nav className="tabbar" aria-label="Primary">
        <Link className={active(pathname, "/dashboard") ? "active" : ""} href="/dashboard"><Icon name="home" />Home</Link>
        <Link className={active(pathname, "/send") ? "active" : ""} href="/send"><Icon name="send" />Send</Link>
        <Link className={active(pathname, "/wallet") ? "active" : ""} href="/wallet"><Icon name="wallet" />Wallet</Link>
        <Link className={active(pathname, "/transactions") ? "active" : ""} href="/transactions"><Icon name="clock" />Activity</Link>
        <button className={more ? "active" : ""} type="button" onClick={() => setMore(true)}>More</button>
      </nav>
      {more ? (
        <>
          <button className="scrim" type="button" aria-label="Close menu" onClick={() => setMore(false)} />
          <div className="more-sheet">
            {links.map((link) => (
              <Link className={active(pathname, link.href) ? "active" : ""} href={link.href} key={link.href}>
                <Icon name={link.icon} /> {link.label}
              </Link>
            ))}
            <form action={logoutAction}>
              <button className="btn ghost full" type="submit">Sign out</button>
            </form>
          </div>
        </>
      ) : null}
    </div>
  );
}
