import { getLogoUrl } from "@/lib/content";

/** Altura da logo em cada lugar do site. */
const SIZES = { header: "h-9", footer: "h-14", hero: "h-32 sm:h-44" } as const;

/** Logo oficial (amarela, fundo transparente – versão vetorizada em assets/logo). */
const DEFAULT_LOGO = "/logo-rm8.png";

/**
 * Logo do RM8. Usa a imagem enviada no /admin (aba "Logo"), se houver;
 * senão, a logo oficial do projeto. No topo (fundo branco) fica numa pílula azul.
 */
export async function Logo({ size = "header" }: { size?: keyof typeof SIZES; tagline?: boolean }) {
  const url = (await getLogoUrl()) ?? DEFAULT_LOGO;
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="RM8 – Jovens Herdeiros de Cristo"
      className={`${SIZES[size]} w-auto object-contain`}
      fetchPriority={size === "header" ? "high" : "auto"}
    />
  );
  return size === "header" ? <span className="block rounded-xl bg-royal-deep px-3 py-1.5">{img}</span> : img;
}
