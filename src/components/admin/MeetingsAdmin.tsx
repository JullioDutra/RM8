"use client";

import { useCallback, useEffect, useState } from "react";
import { fmtLong, fmtTime, type Meeting } from "@/content/site";
import { adminFetch, btn, field } from "./api";

const PLACE = "Salão da Paróquia São José Operário";
const EMPTY = { id: "", date: "", theme: "", description: "", place: PLACE, href: "", photos: "" };
type Form = typeof EMPTY;

/** ISO → valor do <input type="datetime-local"> no horário de Brasília. */
function toLocalInput(iso: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
/** Brasília não tem mais horário de verão: sempre -03:00. */
const fromLocalInput = (v: string) => `${v}:00-03:00`;

export function MeetingsAdmin({ adminKey }: { adminKey: string }) {
  const [list, setList] = useState<Meeting[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setList((await adminFetch<{ meetings: Meeting[] }>(adminKey, "/api/admin/meetings")).meetings);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [adminKey]);
  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!form) return;
    setBusy(true);
    setError(null);
    try {
      await adminFetch(adminKey, "/api/admin/meetings", {
        method: form.id ? "PUT" : "POST",
        body: JSON.stringify({ ...form, date: form.date ? fromLocalInput(form.date) : "" }),
      });
      setForm(null);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(m: Meeting) {
    if (!confirm(`Apagar o encontro "${m.theme}"?`)) return;
    try {
      await adminFetch(adminKey, `/api/admin/meetings?id=${m.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const now = Date.now();
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => f && { ...f, [k]: e.target.value });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-white/60">
          O próximo encontro (data mais próxima a partir de hoje) aparece em destaque na página inicial.
        </p>
        {!form && (
          <button onClick={() => setForm(EMPTY)} className={`${btn} shrink-0 bg-gold text-night`}>
            + Novo encontro
          </button>
        )}
      </div>

      {error && <p className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100">{error}</p>}

      {form && (
        <form
          className="grid gap-4 rounded-2xl border border-white/10 bg-ink p-5 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <h3 className="font-display text-2xl uppercase sm:col-span-2">{form.id ? "Editar encontro" : "Novo encontro"}</h3>
          <label className="space-y-1 text-sm">
            <span className="text-white/60">Data e hora *</span>
            <input type="datetime-local" required value={form.date} onChange={set("date")} className={field} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-white/60">Tema *</span>
            <input required maxLength={120} value={form.theme} onChange={set("theme")} className={field} placeholder="Ex.: Caridade – o próximo é Cristo" />
          </label>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="text-white/60">Descrição</span>
            <textarea maxLength={600} rows={2} value={form.description} onChange={set("description")} className={field} />
          </label>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span className="text-white/60">Local</span>
            <input maxLength={160} value={form.place} onChange={set("place")} className={field} />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-white/60">Link (inscrição, Instagram…)</span>
            <input value={form.href} onChange={set("href")} className={field} placeholder="https://" />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-white/60">Página de fotos</span>
            <input value={form.photos} onChange={set("photos")} className={field} placeholder="/fotos/metamorfose" />
          </label>
          <div className="flex gap-3 sm:col-span-2">
            <button disabled={busy} className={`${btn} bg-gold text-night`}>
              {busy ? "Salvando…" : "Salvar"}
            </button>
            <button type="button" onClick={() => setForm(null)} className={`${btn} bg-white/10`}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      <ul className="space-y-2">
        {list.map((m) => {
          const past = +new Date(m.date) < now;
          return (
            <li key={m.id} className={`flex items-center gap-4 rounded-xl border border-white/10 bg-ink p-4 ${past ? "opacity-55" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{m.theme}</p>
                <p className="text-sm text-white/60">
                  {fmtLong(m.date)} · {fmtTime(m.date)}
                  {past && " · já aconteceu"}
                </p>
              </div>
              <button
                onClick={() =>
                  setForm({
                    id: m.id!,
                    date: toLocalInput(m.date),
                    theme: m.theme,
                    description: m.description ?? "",
                    place: m.place ?? "",
                    href: m.href ?? "",
                    photos: m.photos ?? "",
                  })
                }
                className="text-sm font-semibold text-gold hover:underline"
              >
                Editar
              </button>
              <button onClick={() => remove(m)} className="text-sm text-white/50 hover:text-red-300">
                Apagar
              </button>
            </li>
          );
        })}
        {!list.length && <li className="text-white/50">Nenhum encontro cadastrado.</li>}
      </ul>
    </div>
  );
}
