import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { denied, isAdmin, parseImage } from "@/lib/admin";
import { siteFileUrl } from "@/lib/content";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Fotos da página inicial e da galeria (a ordem define quais aparecem no início). */

const MAX = 3 * 1024 * 1024;
const refresh = () => revalidatePath("/", "layout");

export async function GET(req: Request) {
  if (!isAdmin(req)) return denied();
  const { data, error } = await db().from("site_photos").select("*").order("position").order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ photos: data.map((r) => ({ ...r, src: siteFileUrl(r.path) })) });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return denied();
  const body = (await req.json().catch(() => ({}))) as { image?: unknown; alt?: unknown; width?: unknown; height?: unknown };
  const img = parseImage(body.image, MAX);
  if (!img) return NextResponse.json({ error: "Imagem inválida ou muito grande" }, { status: 400 });

  const path = `fotos/${randomUUID()}.${img.ext}`;
  const up = await db()
    .storage.from("site")
    .upload(path, img.bytes, { contentType: img.type, cacheControl: "31536000" });
  if (up.error) return NextResponse.json({ error: up.error.message }, { status: 500 });

  const { data: last } = await db().from("site_photos").select("position").order("position", { ascending: false }).limit(1);
  const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
  const { error } = await db()
    .from("site_photos")
    .insert({
      path,
      alt: typeof body.alt === "string" ? body.alt.slice(0, 200) : "",
      width: int(body.width),
      height: int(body.height),
      position: (last?.[0]?.position ?? -1) + 1,
    });
  if (error) {
    await db().storage.from("site").remove([path]);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  refresh();
  return NextResponse.json({ ok: true });
}

/** { order: [ids] } reordena; { id, alt } muda a descrição. */
export async function PATCH(req: Request) {
  if (!isAdmin(req)) return denied();
  const body = (await req.json().catch(() => ({}))) as { order?: unknown; id?: unknown; alt?: unknown };
  if (Array.isArray(body.order) && body.order.every((x) => typeof x === "string")) {
    const results = await Promise.all(
      (body.order as string[]).map((id, position) => db().from("site_photos").update({ position }).eq("id", id)),
    );
    const failed = results.find((r) => r.error);
    if (failed) return NextResponse.json({ error: failed.error!.message }, { status: 500 });
  } else if (typeof body.id === "string" && typeof body.alt === "string") {
    const { error } = await db().from("site_photos").update({ alt: body.alt.slice(0, 200) }).eq("id", body.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }
  refresh();
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!isAdmin(req)) return denied();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Foto inválida" }, { status: 400 });
  const { data, error } = await db().from("site_photos").delete().eq("id", id).select("path");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (data?.[0]) await db().storage.from("site").remove([data[0].path]);
  refresh();
  return NextResponse.json({ ok: true });
}
