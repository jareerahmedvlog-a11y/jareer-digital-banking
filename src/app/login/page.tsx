import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Login" };

export default function LoginPage() {
  return (
    <>
      <div className="demo-strip"><strong>Demo</strong> simulator · not a real bank · fictional balances</div>
      <main className="auth">
        <section className="auth-story">
          <div className="brand">
            <div className="mark">J</div>
            <div>
              <b>JAREER</b>
              <span>Digital banking demo</span>
            </div>
          </div>
          <div>
            <h1>A private ledger for a public demonstration.</h1>
            <p className="lede">
              Two separate demo profiles, a persistent simulated balance, and a full record of every fictional transfer.
              Nothing on this screen can move real money.
            </p>
            <div className="story-points">
              <div><i className="dot" /><span>Jareer Ahmed opens with PKR 10,000 in demo funds.</span></div>
              <div><i className="dot" /><span>Faisal Ali opens with PKR 200,000,000 in demo funds.</span></div>
              <div><i className="dot" /><span>Contacts, alerts, and receipts stay saved in the database.</span></div>
            </div>
          </div>
          <p>Simulated funds have no cash value.</p>
        </section>
        <section className="auth-panel">
          <div className="panel-card">
            <p className="kicker">Account selection</p>
            <h2>Enter the demo</h2>
            <p className="sub">Choose a profile, then sign in. Opening balances are the published demo setup, not a live private balance.</p>
            <LoginForm />
          </div>
        </section>
      </main>
    </>
  );
}
