import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="bg-royal-texture overflow-hidden">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-5 pt-20 pb-24 text-center sm:pt-28 sm:pb-32">
          <p className="animate-rise text-[11px] font-semibold uppercase tracking-poster text-white/70 sm:text-xs">
            Paróquia São José Operário
          </p>
          <h1 className="animate-rise mt-8 text-[7.5rem] sm:text-[11rem]" style={{ animationDelay: "80ms" }}>
            <Logo tagline />
          </h1>
          <p
            className="animate-rise mt-10 max-w-xl text-lg text-white/85 sm:text-xl"
            style={{ animationDelay: "160ms" }}
          >
            Não se <span className="font-script text-3xl text-gold sm:text-4xl">afaste</span> de{" "}
            <span className="font-script text-3xl text-gold sm:text-4xl">Deus</span>. Volte! Ele te espera.
          </p>
          <div className="animate-rise mt-10 flex flex-wrap justify-center gap-3" style={{ animationDelay: "240ms" }}>
            <Link
              href="/fotos/metamorfose"
              className="rounded-full bg-gold px-7 py-3.5 font-bold text-night shadow-lg shadow-black/30 transition hover:bg-gold-soft"
            >
              Encontrar minhas fotos do Metamorfose
            </Link>
            <a
              href="#sobre"
              className="rounded-full border border-white/30 px-7 py-3.5 font-semibold text-white transition hover:border-white"
            >
              Conheça o RM8
            </a>
          </div>
        </div>
      </section>

      {/* DESTAQUE METAMORFOSE */}
      <section id="encontros" className="mx-auto max-w-6xl px-5 py-20">
        <div className="grid items-stretch overflow-hidden rounded-3xl border border-white/10 bg-ink md:grid-cols-2">
          <div className="relative flex min-h-72 items-center justify-center bg-black p-10">
            <div
              aria-hidden
              className="absolute inset-0 opacity-40"
              style={{
                background:
                  "radial-gradient(60% 60% at 30% 30%, #ffc72c55, transparent 70%), radial-gradient(50% 50% at 75% 75%, #1638c9aa, transparent 70%)",
              }}
            />
            <h2 className="relative font-display text-6xl leading-none text-gold sm:text-7xl">
              META
              <br />
              MOR
              <br />
              FOSE
            </h2>
          </div>
          <div className="flex flex-col justify-center gap-5 p-8 sm:p-12">
            <p className="text-xs font-semibold uppercase tracking-poster text-gold">Encontro RM8</p>
            <h3 className="font-display text-4xl uppercase">As fotos do encontro chegaram</h3>
            <p className="text-white/70">
              Tire uma selfie e a gente procura, entre todas as fotos do Metamorfose, só aquelas em que
              você aparece. Depois é só baixar e postar.
            </p>
            <ul className="space-y-2 text-sm text-white/60">
              <li>• Sua selfie é analisada no seu próprio celular</li>
              <li>• Nenhuma imagem sua é enviada ou guardada</li>
            </ul>
            <Link
              href="/fotos/metamorfose"
              className="mt-2 self-start rounded-full bg-gold px-6 py-3 font-bold text-night transition hover:bg-gold-soft"
            >
              Buscar minhas fotos →
            </Link>
          </div>
        </div>
      </section>

      {/* SOBRE */}
      <section id="sobre" className="border-t border-white/5 bg-ink/50">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-poster text-gold">Quem somos</p>
            <h2 className="mt-4 font-display text-5xl uppercase leading-tight">
              Família <span className="text-gold">RM8</span>
            </h2>
          </div>
          <div className="space-y-5 text-lg text-white/75">
            <p>
              Somos os <strong className="text-white">Jovens Herdeiros de Cristo</strong>, o grupo de jovens
              da Paróquia São José Operário. Nos encontramos para rezar, partilhar a vida e servir.
            </p>
            <p>
              Acreditamos que <span className="font-script text-2xl text-gold">o próximo é Cristo</span> – e
              que ninguém precisa caminhar sozinho.
            </p>
          </div>
        </div>
        <div className="mx-auto grid max-w-6xl gap-4 px-5 pb-20 sm:grid-cols-3">
          {[
            { t: "Oração", d: "Momentos de adoração, terço e louvor juntos." },
            { t: "Formação", d: "Palestras e encontros para crescer na fé." },
            { t: "Caridade", d: "Ações para servir quem mais precisa." },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-white/10 bg-night p-6">
              <h3 className="font-display text-2xl uppercase tracking-wide text-gold">{c.t}</h3>
              <p className="mt-2 text-white/65">{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CHAMADA FINAL */}
      <section className="bg-royal-texture">
        <div className="mx-auto flex max-w-4xl flex-col items-center px-5 py-20 text-center">
          <p className="font-script text-5xl text-gold sm:text-6xl">Totus Tuus</p>
          <p className="mt-6 max-w-lg text-white/80">
            Acompanhe nossos encontros, avisos e momentos no Instagram.
          </p>
          <a
            href="https://instagram.com/jovensrm8"
            target="_blank"
            rel="noreferrer"
            className="mt-8 rounded-full border-2 border-gold px-7 py-3 font-bold text-gold transition hover:bg-gold hover:text-night"
          >
            Seguir @jovensrm8
          </a>
        </div>
      </section>
    </>
  );
}
