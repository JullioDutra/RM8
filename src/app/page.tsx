import Link from "next/link";
import { FacePrefetch } from "@/components/FacePrefetch";
import { Logo } from "@/components/Logo";
import { MeetingCard } from "@/components/MeetingCard";
import { PhotoGrid } from "@/components/PhotoGrid";
import { INSTAGRAM, PLACE, fmtDay, fmtLong, fmtMonth, fmtTime, upcomingMeetings } from "@/content/site";
import { getMeetings, getSitePhotos } from "@/lib/content";
import { ArrowRight, MapPin } from "lucide-react";

// Recalcula o "próximo encontro" a cada 10 min (edições no /admin atualizam na hora).
export const revalidate = 600;

function daysUntil(iso: string) {
  const days = Math.ceil((+new Date(iso) - Date.now()) / 86_400_000);
  return days <= 0 ? "é hoje!" : days === 1 ? "é amanhã" : `em ${days} dias`;
}

export default async function Home() {
  const [meetings, photos] = await Promise.all([getMeetings(), getSitePhotos()]);
  const [next, ...later] = upcomingMeetings(meetings);

  return (
    <>
      <FacePrefetch />

      {/* HERO + PRÓXIMO ENCONTRO */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div className="animate-rise">
            <p className="text-xs font-semibold uppercase tracking-poster text-royal">Paróquia São José Operário</p>
            <h1 className="mt-5 font-display text-6xl uppercase leading-[0.95] sm:text-7xl">
              Jovens herdeiros <span className="text-royal">de Cristo</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-ink/65">
              Não se <span className="font-script text-3xl text-royal">afaste</span> de Deus. Aqui você encontra
              uma família para rezar, partilhar a vida e servir.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/encontros" className="rounded-full bg-ink px-6 py-3 font-bold text-white hover:bg-royal-deep">
                Próximos encontros
              </Link>
              <a href="#sobre" className="rounded-full border border-line px-6 py-3 font-semibold hover:border-ink/30">
                Conheça o RM8
              </a>
            </div>
          </div>

          {next ? (
            <div className="bg-royal-texture animate-rise overflow-hidden rounded-3xl p-7 text-white shadow-xl shadow-royal/20 sm:p-9" style={{ animationDelay: "100ms" }}>
              <div className="flex items-start justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-poster text-white/70">Próximo encontro</p>
                <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-ink">{daysUntil(next.date)}</span>
              </div>
              <div className="mt-6 flex items-end gap-4">
                <span className="font-display text-8xl leading-none text-gold">{fmtDay(next.date)}</span>
                <span className="pb-2 font-display text-3xl uppercase leading-none">{fmtMonth(next.date)}</span>
              </div>
              <p className="mt-2 text-sm text-white/70">
                {fmtLong(next.date)} · {fmtTime(next.date)}
              </p>
              <div className="mt-6 border-t border-white/15 pt-5">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Tema</p>
                <p className="mt-1 font-display text-3xl uppercase leading-tight">{next.theme}</p>
                <p className="mt-3 flex items-center gap-1.5 text-sm text-white/70">
                  <MapPin className="size-4 shrink-0" aria-hidden /> {next.place ?? PLACE}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-line bg-paper p-9 text-center text-ink/60">
              Em breve divulgamos a data do próximo encontro. Fique de olho no Instagram!
            </div>
          )}
        </div>
      </section>

      {/* ATALHOS */}
      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/fotos/metamorfose"
            className="group flex flex-col justify-between rounded-2xl bg-ink p-6 text-white transition hover:-translate-y-0.5 sm:col-span-2 lg:row-span-2"
          >
            <div>
              <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-ink">Novo</span>
              <h2 className="mt-5 font-display text-5xl uppercase leading-none text-gold sm:text-6xl">Metamorfose</h2>
              <p className="mt-3 max-w-sm text-white/70">
                Tire uma selfie e veja só as fotos do encontro em que você aparece.
              </p>
            </div>
            <span className="mt-8 inline-flex items-center gap-1.5 font-bold text-gold group-hover:underline">
              Encontrar minhas fotos <ArrowRight className="size-4" aria-hidden />
            </span>
          </Link>
          <Shortcut href="/encontros" title="Encontros" text="Datas, temas e o que já vivemos juntos." />
          <Shortcut href="/galeria" title="Galeria" text="Momentos do grupo ao longo do ano." />
          <Shortcut href={INSTAGRAM} title="Instagram" text="@jovensrm8 – avisos e novidades." external />
          <Shortcut href="#sobre" title="Quem somos" text="Conheça a família RM8." />
        </div>
      </section>

      {/* MAIS ENCONTROS */}
      {later.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-14">
          <SectionTitle eyebrow="Agenda" title="Depois disso" href="/encontros" link="Ver todos" />
          <div className="grid gap-3 md:grid-cols-2">
            {later.slice(0, 4).map((m) => (
              <MeetingCard key={m.id ?? m.date} m={m} />
            ))}
          </div>
        </section>
      )}

      {/* GALERIA */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <SectionTitle eyebrow="Galeria" title="Nossos momentos" href="/galeria" link="Ver galeria" />
          <PhotoGrid photos={photos.slice(0, 6)} />
        </div>
      </section>

      {/* SOBRE */}
      <section id="sobre" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16">
        <div className="grid gap-10 md:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-poster text-royal">Quem somos</p>
            <h2 className="mt-4 font-display text-5xl uppercase leading-tight">
              Família <span className="text-royal">RM8</span>
            </h2>
          </div>
          <div className="space-y-4 text-lg text-ink/70">
            <p>
              Somos os <strong className="text-ink">Jovens Herdeiros de Cristo</strong>, o grupo de jovens da
              Paróquia São José Operário. Nos encontramos para rezar, partilhar a vida e servir.
            </p>
            <p>
              Acreditamos que <span className="font-script text-2xl text-royal">o próximo é Cristo</span> – e que
              ninguém precisa caminhar sozinho.
            </p>
          </div>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            { t: "Oração", d: "Adoração, terço e louvor juntos." },
            { t: "Formação", d: "Palestras e encontros para crescer na fé." },
            { t: "Caridade", d: "Ações para servir quem mais precisa." },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-line bg-white p-6">
              <h3 className="font-display text-2xl uppercase tracking-wide text-royal">{c.t}</h3>
              <p className="mt-2 text-ink/65">{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CHAMADA FINAL */}
      <section className="bg-royal-texture text-white">
        <div className="mx-auto flex max-w-4xl flex-col items-center px-5 py-16 text-center">
          <Logo size="hero" tagline />
          <p className="mt-8 font-script text-4xl text-gold">Volte! Ele te espera.</p>
          <a
            href={INSTAGRAM}
            target="_blank"
            rel="noreferrer"
            className="mt-8 rounded-full border-2 border-gold px-7 py-3 font-bold text-gold transition hover:bg-gold hover:text-ink"
          >
            Seguir @jovensrm8
          </a>
        </div>
      </section>
    </>
  );
}

function Shortcut({ href, title, text, external }: { href: string; title: string; text: string; external?: boolean }) {
  const cls = "group rounded-2xl border border-line bg-white p-6 transition hover:-translate-y-0.5 hover:border-royal/40";
  const body = (
    <>
      <h3 className="font-display text-2xl uppercase">{title}</h3>
      <p className="mt-2 text-sm text-ink/60">{text}</p>
      <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-royal group-hover:underline">
        Abrir <ArrowRight className="size-4" aria-hidden />
      </span>
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}

function SectionTitle({ eyebrow, title, href, link }: { eyebrow: string; title: string; href: string; link: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-poster text-royal">{eyebrow}</p>
        <h2 className="mt-2 font-display text-4xl uppercase">{title}</h2>
      </div>
      <Link href={href} className="shrink-0 text-sm font-bold text-royal hover:underline">
        <span className="inline-flex items-center gap-1">
          {link} <ArrowRight className="size-4" aria-hidden />
        </span>
      </Link>
    </div>
  );
}
