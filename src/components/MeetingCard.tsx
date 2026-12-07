import Link from "next/link";
import { fmtDay, fmtMonth, fmtTime, type Meeting } from "@/content/site";

export function MeetingCard({ m, past = false }: { m: Meeting; past?: boolean }) {
  return (
    <article className="flex gap-5 rounded-2xl border border-line bg-white p-5">
      <div
        className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-xl py-2 ${
          past ? "bg-paper text-ink/50" : "bg-royal text-white"
        }`}
      >
        <span className="font-display text-3xl leading-none">{fmtDay(m.date)}</span>
        <span className="text-xs font-bold uppercase tracking-wider">{fmtMonth(m.date)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-bold">{m.theme}</h3>
        <p className="text-sm text-ink/55">
          {fmtTime(m.date)}
          {m.place && ` · ${m.place}`}
        </p>
        {m.description && <p className="mt-2 text-sm text-ink/70">{m.description}</p>}
        {(m.photos || m.href) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {m.photos && (
              <Link href={m.photos} className="rounded-full bg-gold px-4 py-1.5 text-sm font-bold text-ink hover:bg-gold-soft">
                Encontrar minhas fotos
              </Link>
            )}
            {m.href && (
              <a href={m.href} className="rounded-full border border-line px-4 py-1.5 text-sm font-semibold hover:border-ink/30">
                Saiba mais
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
