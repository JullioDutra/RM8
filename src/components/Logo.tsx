import { getLogoUrl } from "@/lib/content";

const SIZES = { header: "h-11", footer: "h-16", hero: "h-40 sm:h-52" } as const;

/**
 * Logo do RM8. Usa a imagem enviada no /admin (aba "Logo"); enquanto não houver,
 * mostra a marca em texto.
 */
export async function Logo({ size = "header", tagline = false }: { size?: keyof typeof SIZES; tagline?: boolean }) {
  const url = await getLogoUrl();
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt="RM8 – Jovens Herdeiros de Cristo"
        className={`${SIZES[size]} w-auto rounded-xl object-contain`}
        fetchPriority={size === "header" ? "high" : "auto"}
      />
    );
  }
  const text = { header: "rounded-xl bg-royal-deep px-3 py-1 text-2xl", footer: "text-4xl", hero: "text-7xl" }[size];
  return (
    <span className={`inline-flex flex-col items-center leading-none ${text}`}>
      <span className="relative font-display text-gold" style={{ letterSpacing: "-0.02em" }}>
        RM8
        <span aria-hidden className="absolute -top-[0.18em] -right-[0.42em] text-[0.45em] font-sans font-light text-gold">
          †
        </span>
      </span>
      {tagline && (
        <span className="mt-[0.35em] text-[0.16em] font-bold tracking-[0.08em] text-gold uppercase">
          Jovens Herdeiros de Cristo
        </span>
      )}
    </span>
  );
}
