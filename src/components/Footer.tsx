import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-white/5 bg-night">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 py-10 text-center text-sm text-white/50 sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-4">
          <span className="text-4xl"><Logo /></span>
          <div>
            <p className="font-semibold text-white/80">Jovens Herdeiros de Cristo</p>
            <p>Paróquia São José Operário</p>
          </div>
        </div>
        <a
          href="https://instagram.com/jovensrm8"
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-white/15 px-4 py-2 font-semibold text-white/80 hover:border-gold hover:text-gold"
        >
          @jovensrm8 no Instagram
        </a>
      </div>
    </footer>
  );
}
