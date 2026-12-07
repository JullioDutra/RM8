"use client";

import { useEffect } from "react";
import { importFaceApi, SELFIE_MODEL_FILES } from "@/lib/face";

type Conn = { saveData?: boolean; effectiveType?: string };

/**
 * Baixa em segundo plano (quando o navegador está ocioso) a biblioteca e os modelos
 * da selfie. Quem chega pela página inicial e clica em "Minhas fotos" já encontra
 * tudo no cache. Respeita o modo de economia de dados.
 */
export function FacePrefetch() {
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: Conn }).connection;
    if (conn?.saveData || /2g/.test(conn?.effectiveType ?? "")) return;

    const run = () => {
      importFaceApi().catch(() => {});
      for (const url of SELFIE_MODEL_FILES) {
        fetch(url, { priority: "low" } as RequestInit).catch(() => {});
      }
    };
    const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 2500));
    const id = idle(run);
    return () => (window.cancelIdleCallback ?? clearTimeout)(id as number);
  }, []);
  return null;
}
