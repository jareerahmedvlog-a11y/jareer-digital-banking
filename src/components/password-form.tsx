"use client";

import { useActionState } from "react";
import { changePassword, type ActionState } from "@/lib/actions";
import { SubmitButton } from "./submit-button";

const initial: ActionState = {};

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, initial);
  return (
    <form action={action} className="card">
      <h3>Change demo password</h3>
      {state.error ? <div className="form-error" role="alert">{state.error}</div> : null}
      {state.ok ? <div className="form-success" role="status">{state.message}</div> : null}
      <label className="field"><span>Current password</span><input name="current" type="password" autoComplete="current-password" data-testid="current-password" /></label>
      <label className="field"><span>New password</span><input name="next" type="password" autoComplete="new-password" data-testid="new-password" /></label>
      <label className="field"><span>Confirm new password</span><input name="confirm" type="password" autoComplete="new-password" data-testid="confirm-password" /></label>
      <SubmitButton pendingLabel="Updating password" testId="save-password">Update password</SubmitButton>
    </form>
  );
}
