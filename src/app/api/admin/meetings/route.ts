import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { denied, isAdmin } from "@/lib/admin";
import { toMeeting } from "@/lib/content";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Input = { date?: unknown; theme?: unknown; description?: unknown; place?: unknown; href?: unknown; photos?: unknown };

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** Só links http(s) ou caminhos do próprio site (nada de "javascript:"). */
const link = (v: unknown) => {
  const s = text(v, 500);
  if (!s) return null;
  return /^https?:\/\//i.test(s) || /^\/(?!\/)/.test(s) ? s : undefined;
};

function validate(b: Input) {
  const theme = text(b.theme, 120);
  const date = typeof b.date === "string" ? new Date(b.date) : null;
  if (!theme) return { error: "Informe o tema" };
  if (!date || Number.isNaN(+date)) return { error: "Data inválida" };
  const href = link(b.href);
  const photos = link(b.photos);
  if (href === undefined || photos === undefined) return { error: "Link inválido (use https://... ou /caminho)" };
  return {
    row: {
      starts_at: date.toISOString(),
      theme,
      description: text(b.description, 600),
      place: text(b.place, 160),
      href,
      photos,
    },
  };
}

const refresh = () => revalidatePath("/", "layout");

export async function GET(req: Request) {
  if (!isAdmin(req)) return denied();
  const { data, error } = await db().from("meetings").select("*").order("starts_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ meetings: data.map(toMeeting) });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return denied();
  const v = validate((await req.json().catch(() => ({}))) as Input);
  if (!v.row) return NextResponse.json({ error: v.error }, { status: 400 });
  const { error } = await db().from("meetings").insert(v.row);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  refresh();
  return NextResponse.json({ ok: true });
}

export async function PUT(req: Request) {
  if (!isAdmin(req)) return denied();
  const body = (await req.json().catch(() => ({}))) as Input & { id?: unknown };
  if (typeof body.id !== "string") return NextResponse.json({ error: "Encontro inválido" }, { status: 400 });
  const v = validate(body);
  if (!v.row) return NextResponse.json({ error: v.error }, { status: 400 });
  const { error } = await db().from("meetings").update(v.row).eq("id", body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  refresh();
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!isAdmin(req)) return denied();
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Encontro inválido" }, { status: 400 });
  const { error } = await db().from("meetings").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  refresh();
  return NextResponse.json({ ok: true });
}
