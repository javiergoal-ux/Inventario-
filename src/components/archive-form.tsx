import type { FormState } from "@/app/actions";
import { ActionForm } from "./action-form";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  id: number;
  archived: boolean;
};

export function ArchiveForm({ action, id, archived }: Props) {
  return (
    <section className="mb-8">
      <h2>{archived ? "Recuperar" : "Archivar"}</h2>
      <p className="mb-3 text-stone-600">
        {archived
          ? "Está en el archivo: no aparece en las listas ni admite movimientos."
          : "Dejará de aparecer en las listas y no admitirá movimientos. Su historial se conserva y podrás recuperarlo."}
      </p>
      <ActionForm action={action} submit={archived ? "Recuperar" : "Archivar"} className="flex flex-wrap gap-3">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="archived" value={archived ? "no" : "si"} />
      </ActionForm>
    </section>
  );
}
