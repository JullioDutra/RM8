"use client";

import { useEffect, useState } from "react";
import { Indexer } from "@/components/Indexer";
import { adminFetch, btn, field } from "./api";
import { LogoAdmin } from "./LogoAdmin";
import { MeetingsAdmin } from "./MeetingsAdmin";
import { PhotosAdmin } from "./PhotosAdmin";

const KEY = "rm8-admin-key";
const TABS = [
  { id: "encontros", label: "Encontros" },
  { id: "fotos", label: "Fotos do início" },
  { id: "logo", label: "Logo" },
  { id: "indexar", label: "Indexar fotos" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function AdminApp({ events }: { events: { slug: string; name: string }[] }) {
  const [key, setKey] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("encontros");

  async function login(password: string) {
    setBusy(true);
    setError(null);
    try {
      await adminFetch(password, "/api/admin/logo");
      sessionStorage.setItem(KEY, password);
      setKey(password);
    } catch (e) {
      sessionStorage.removeItem(KEY);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY);
    if (saved) login(saved);
    const hash = location.hash.slice(1) as Tab;
    if (TABS.some((t) => t.id === hash)) setTab(hash);
  }, []);

  if (!key) {
    return (
      <form
        className="mt-8 flex max-w-md flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          login(typed);
        }}
      >
        <input
          type="password"
          autoFocus
          placeholder="Senha de admin"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          className={field}
        />
        <button disabled={busy || !typed} className={`${btn} bg-gold text-night`}>
          {busy ? "Entrando…" : "Entrar"}
        </button>
        {error && <p className="text-sm text-red-300">{error}</p>}
      </form>
    );
  }

  return (
    <div className="mt-8">
      <nav className="flex gap-1 overflow-x-auto rounded-xl bg-ink p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              history.replaceState(null, "", `#${t.id}`);
            }}
            className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold ${
              tab === t.id ? "bg-gold text-night" : "text-white/70 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          onClick={() => {
            sessionStorage.removeItem(KEY);
            setKey(null);
          }}
          className="ml-auto shrink-0 px-3 text-sm text-white/40 hover:text-white"
        >
          Sair
        </button>
      </nav>
      <div className="mt-6">
        {tab === "encontros" && <MeetingsAdmin adminKey={key} />}
        {tab === "fotos" && <PhotosAdmin adminKey={key} />}
        {tab === "logo" && <LogoAdmin adminKey={key} />}
        {tab === "indexar" && <Indexer events={events} adminKey={key} />}
      </div>
    </div>
  );
}
