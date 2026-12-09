import type { Metadata, Viewport } from "next";
import { Anton, Montserrat, Yellowtail } from "next/font/google";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { getLogoUrl } from "@/lib/content";
import "./globals.css";

const anton = Anton({ weight: "400", subsets: ["latin"], variable: "--font-anton" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--font-montserrat" });
const yellowtail = Yellowtail({ weight: "400", subsets: ["latin"], variable: "--font-yellowtail" });

/** Favicon = logo enviada no /admin (aba Logo); sem ela, o "RM8†" oficial em azul. */
export async function generateMetadata(): Promise<Metadata> {
  const logo = await getLogoUrl().catch(() => null);
  return {
    title: { default: "RM8 · Jovens Herdeiros de Cristo", template: "%s · RM8" },
    description: "Grupo de jovens RM8 – Jovens Herdeiros de Cristo, da Paróquia São José Operário.",
    icons: logo
      ? { icon: logo, apple: logo, shortcut: logo }
      : {
          icon: [
            { url: "/favicon.svg", type: "image/svg+xml" },
            { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
          ],
          apple: "/apple-icon.png",
        },
  };
}

export const viewport: Viewport = { themeColor: "#070a1c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${anton.variable} ${montserrat.variable} ${yellowtail.variable}`}>
      <body className="min-h-dvh flex flex-col font-sans antialiased">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
