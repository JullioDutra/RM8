import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { denied, isAdmin, parseImage } from "@/lib/admin";
import { getLogoUrl } from "@/lib/content";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const MAX = 2 * 1024 * 1024;

async function currentPath() {
  const { data } = await db().from("site_settings").select("value").eq("key", "logo").maybeSingle();
  return (data?.value as string | undefined) || null;
}

export async function GET(req: Request) {
  if (!isAdmin(req)) return denied();
  return NextResponse.json({ logo: await getLogoUrl() });
}

/** Troca a logo do site (PNG/WebP/JPEG enviado no /admin). */
export async function POST(req: Request) {
  if (!isAdmin(req)) return denied();
  const body = (await req.json().catch(() => ({}))) as { image?: unknown };
  const img = parseImage(body.image, MAX);
  if (!img) return NextResponse.json({ error: "Imagem inválida ou muito grande" }, { status: 400 });

  const old = await currentPath();
  // nome novo a cada troca: a CDN guarda a antiga em cache por muito tempo
  const path = `logo/logo-${Date.now()}.${img.ext}`;
  const up = await db()
    .storage.from("site")
    .upload(path, img.bytes, { contentType: img.type, cacheControl: "31536000" });
  if (up.error) return NextResponse.json({ error: up.error.message }, { status: 500 });
  const { error } = await db().from("site_settings").upsert({ key: "logo", value: path });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (old) await db().storage.from("site").remove([old]);
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}

/** Volta para a marca em texto. */
export async function DELETE(req: Request) {
  if (!isAdmin(req)) return denied();
  const old = await currentPath();
  const { error } = await db().from("site_settings").delete().eq("key", "logo");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (old) await db().storage.from("site").remove([old]);
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
