import Link from "next/link";
import { Logo } from "./Logo";

const links = [
  { href: "/encontros", label: "Encontros" },
  { href: "/galeria", label: "Galeria" },
  { href: "/#sobre", label: "Sobre" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="RM8 – início" className="rounded-xl bg-royal-deep px-3 py-1 text-2xl">
          <Logo />
        </Link>
        <nav className="flex items-center gap-1 text-sm font-semibold">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hidden rounded-full px-3 py-2 text-ink/60 hover:text-ink sm:block">
              {l.label}
            </Link>
          ))}
          <Link
            href="/fotos/metamorfose"
            className="ml-1 rounded-full bg-royal px-4 py-2 text-white transition hover:bg-royal-deep"
          >
            Minhas fotos
          </Link>
        </nav>
      </div>
    </header>
  );
}
