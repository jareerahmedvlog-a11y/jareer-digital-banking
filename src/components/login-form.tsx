"use client";

import { useState } from "react";
import { useActionState } from "react";
import { loginAction, type ActionState } from "@/lib/actions";
import { DEMO_USERS } from "@/lib/constants";
import { SubmitButton } from "./submit-button";

const initial: ActionState = {};

export function LoginForm() {
  const [state, action] = useActionState(loginAction, initial);
  const [email, setEmail] = useState<string>(DEMO_USERS.jareer.email);
  const [password, setPassword] = useState("");
  const [chosen, setChosen] = useState<"jareer" | "faisal">("jareer");

  function choose(key: "jareer" | "faisal") {
    setChosen(key);
    setEmail(DEMO_USERS[key].email);
    setPassword("");
  }

  return (
    <form action={action}>
      <div className="profiles">
        {(Object.keys(DEMO_USERS) as Array<"jareer" | "faisal">).map((key) => {
          const person = DEMO_USERS[key];
          return (
            <button
              className={`profile-card ${chosen === key ? "on" : ""}`}
              data-testid={`choose-${key}`}
              key={key}
              type="button"
              onClick={() => choose(key)}
            >
              <span>
                <strong>{person.fullName}</strong>
                <small>{person.role === "ADMIN" ? "Admin demo profile" : "Customer demo profile"}</small>
              </span>
              <em>PKR {new Intl.NumberFormat("en-PK").format(person.openingPkr)}</em>
            </button>
          );
        })}
      </div>
      {state.error ? <div className="form-error" role="alert" data-testid="form-error">{state.error}</div> : null}
      <label className="field">
        <span>Demo email</span>
        <input data-testid="login-email" name="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="field">
        <span>Password</span>
        <input data-testid="login-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <button
        className="btn quiet"
        type="button"
        data-testid="fill-password"
        onClick={() => setPassword(DEMO_USERS[chosen].password)}
      >
        Fill demo password
      </button>
      <div style={{ height: 10 }} />
      <SubmitButton className="btn primary full" pendingLabel="Checking demo records" testId="login-submit">
        Enter demo bank
      </SubmitButton>
      <p className="cred">
        Jareer Ahmed · <code>{DEMO_USERS.jareer.email}</code> · <code>{DEMO_USERS.jareer.password}</code>
        <br />
        Faisal Ali · <code>{DEMO_USERS.faisal.email}</code> · <code>{DEMO_USERS.faisal.password}</code>
      </p>
    </form>
  );
}
