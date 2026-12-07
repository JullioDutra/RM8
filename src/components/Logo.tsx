/**
 * Marca provisória do RM8 – substituir pelo arquivo oficial do logo
 * (ex.: /public/logo-rm8.svg) assim que estiver disponível.
 */
export function Logo({ className = "", tagline = false }: { className?: string; tagline?: boolean }) {
  return (
    <span className={`inline-flex flex-col items-center leading-none ${className}`}>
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
