"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  pendingLabel = "Working",
  className = "btn primary",
  testId,
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  testId?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} disabled={pending} data-testid={testId} type="submit">
      {pending ? pendingLabel : children}
    </button>
  );
}
