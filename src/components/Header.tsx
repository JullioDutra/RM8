import Link from "next/link";
import { Logo } from "./Logo";

const links = [
  { href: "/#sobre", label: "Sobre" },
  { href: "/#encontros", label: "Encontros" },
  { href: "/fotos/metamorfose", label: "Minhas fotos" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-night/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="RM8 – início" className="text-3xl">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-sm font-semibold">
          {links.slice(0, 2).map((l) => (
            <Link key={l.href} href={l.href} className="hidden rounded-full px-3 py-2 text-white/70 hover:text-white sm:block">
              {l.label}
            </Link>
          ))}
          <Link
            href="/fotos/metamorfose"
            className="rounded-full bg-gold px-4 py-2 text-night transition hover:bg-gold-soft"
          >
            Minhas fotos
          </Link>
        </nav>
      </div>
    </header>
  );
}
