import type { Metadata } from "next";
import { MeetingCard } from "@/components/MeetingCard";
import { INSTAGRAM, pastMeetings, upcomingMeetings } from "@/content/site";
import { getMeetings } from "@/lib/content";

export const metadata: Metadata = { title: "Encontros" };
export const revalidate = 600;

export default async function EncontrosPage() {
  const meetings = await getMeetings();
  const upcoming = upcomingMeetings(meetings);
  const past = pastMeetings(meetings);
  return (
    <div className="mx-auto max-w-3xl px-5 py-14">
      <p className="text-xs font-semibold uppercase tracking-poster text-royal">Agenda RM8</p>
      <h1 className="mt-3 font-display text-6xl uppercase">Encontros</h1>
      <p className="mt-3 text-ink/60">Todo encontro é uma oportunidade de recomeçar. Você é sempre bem-vindo.</p>

      <h2 className="mt-12 mb-4 font-display text-2xl uppercase">Próximos</h2>
      {upcoming.length ? (
        <div className="space-y-3">
          {upcoming.map((m) => (
            <MeetingCard key={m.id ?? m.date} m={m} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-line bg-white p-6 text-ink/60">
          Datas em breve – acompanhe no{" "}
          <a href={INSTAGRAM} className="font-semibold text-royal underline">
            Instagram
          </a>
          .
        </p>
      )}

      {past.length > 0 && (
        <>
          <h2 className="mt-12 mb-4 font-display text-2xl uppercase text-ink/50">Já aconteceram</h2>
          <div className="space-y-3">
            {past.map((m) => (
              <MeetingCard key={m.id ?? m.date} m={m} past />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
