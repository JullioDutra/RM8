import { NextResponse } from "next/server";
import { MATCH_LINK, MATCH_LINK_MIN, MATCH_MAYBE, MATCH_SEED, MATCH_SURE, parseDescriptor, toVector } from "@/lib/descriptor";
import { getEvent } from "@/lib/events";
import { db } from "@/lib/supabase";

// Perto dos usuários (Brasil) – o projeto Supabase deve ficar em sa-east-1.
export const preferredRegion = "gru1";
export const dynamic = "force-dynamic";

type Row = {
  drive_file_id: string;
  name: string;
  width: number | null;
  height: number | null;
  thumb_path: string | null;
  distance: number;
  linked: boolean;
};

/** GET = "aquecimento": a página chama ao abrir para evitar a partida a frio da função. */
export function GET() {
  return NextResponse.json({ ok: true });
}

/**
 * Recebe só o descritor numérico do rosto (calculado no celular da pessoa).
 * A selfie em si nunca sai do aparelho e nada é armazenado.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { event?: string; descriptor?: unknown } | null;
  const descriptor = parseDescriptor(body?.descriptor);
  if (!body?.event || !getEvent(body.event) || !descriptor) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  // distância de cosseno = 1 - similaridade
  const { data, error } = await db().rpc("match_faces_arc", {
    query: toVector(descriptor),
    event_slug: body.event,
    max_distance: 1 - MATCH_MAYBE,
    seed_distance: 1 - MATCH_SEED,
    link_distance: 1 - MATCH_LINK,
    link_max: 1 - MATCH_LINK_MIN,
    max_seeds: 12,
    max_results: 300,
  });
  if (error) return NextResponse.json({ error: "Erro na busca" }, { status: 500 });

  const storage = `${process.env.SUPABASE_URL}/storage/v1/object/public/thumbs/`;
  const photos = (data as Row[]).map((p) => ({
    id: p.drive_file_id,
    name: p.name,
    width: p.width,
    height: p.height,
    thumb: p.thumb_path ? storage + p.thumb_path : null,
    sure: !p.linked && 1 - p.distance >= MATCH_SURE,
  }));
  return NextResponse.json({ photos }, { headers: { "cache-control": "no-store" } });
}
