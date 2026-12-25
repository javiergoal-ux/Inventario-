"use client";

import { Fragment, startTransition, useActionState } from "react";
import type { FormState } from "@/app/actions";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  submit: string;
  className?: string;
  children: React.ReactNode;
};

export function ActionForm({ action, submit, className = "", children }: Props) {
  const [state, formAction, pending] = useActionState(
    async (previous: FormState & { saved: number }, form: FormData) => {
      const result = await action(previous, form);
      return { ...result, saved: previous.saved + (result.ok ? 1 : 0) };
    },
    { saved: 0 },
  );
  return (
    <form
      className={className}
      action={formAction}
      onSubmit={(event) => {
        // React vacía el formulario tras cada `action`; así se conserva lo escrito si hay un error.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => formAction(form));
      }}
    >
      <Fragment key={state.saved}>{children}</Fragment>
      <button className="button self-end" disabled={pending}>
        {pending ? "Enviando…" : submit}
      </button>
      <p role="status" className={`basis-full text-sm empty:hidden ${state.error ? "text-red-700" : "text-teal-800"}`}>
        {state.error ?? state.ok}
      </p>
    </form>
  );
}
