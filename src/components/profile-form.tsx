"use client";

import { useActionState } from "react";
import { updateProfile, type ActionState } from "@/lib/actions";
import { SubmitButton } from "./submit-button";

const initial: ActionState = {};

export function ProfileForm({ fullName, city, phone, email }: { fullName: string; city: string; phone: string; email: string }) {
  const [state, action] = useActionState(updateProfile, initial);
  return (
    <form action={action} className="card">
      {state.error ? <div className="form-error" role="alert">{state.error}</div> : null}
      {state.ok ? <div className="form-success" role="status">{state.message}</div> : null}
      <label className="field"><span>Name</span><input name="fullName" defaultValue={fullName} data-testid="profile-name" /></label>
      <label className="field"><span>City</span><input name="city" defaultValue={city} data-testid="profile-city" /></label>
      <label className="field"><span>Mobile</span><input name="phone" defaultValue={phone} data-testid="profile-phone" /></label>
      <label className="field"><span>Email</span><input value={email} disabled readOnly /></label>
      <SubmitButton pendingLabel="Saving profile" testId="save-profile">Save demo profile</SubmitButton>
    </form>
  );
}
