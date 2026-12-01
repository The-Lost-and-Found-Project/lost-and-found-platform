"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PresentationRemote({
  title,
  roomId,
  slideCount,
}: {
  title: string;
  roomId: string;
  slideCount: number;
}) {
  const router = useRouter();
  const channelRef = useRef<any>(null);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<"connecting" | "live">("connecting");
  const [retryKey, setRetryKey] = useState(0);

  function send(nextIndex: number) {
    const bounded = Math.max(0, Math.min(Math.max(slideCount - 1, 0), nextIndex));
    setIndex(bounded);
    void channelRef.current?.send({
      type: "broadcast",
      event: "slide_change",
      payload: { index: bounded },
    });
  }

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("presentation:" + roomId, { config: { broadcast: { ack: true } } })
      .on("broadcast", { event: "slide_change" }, ({ payload }) => {
        const incoming = Number(payload?.index);
        if (Number.isInteger(incoming)) setIndex(Math.max(0, Math.min(slideCount - 1, incoming)));
      })
      .on("broadcast", { event: "presentation_state" }, ({ payload }) => {
        const incoming = Number(payload?.index);
        if (Number.isInteger(incoming)) setIndex(Math.max(0, Math.min(slideCount - 1, incoming)));
      })
      .subscribe((channelStatus) => {
        setStatus(channelStatus === "SUBSCRIBED" ? "live" : "connecting");
        if (channelStatus === "SUBSCRIBED") {
          void channel.send({ type: "broadcast", event: "request_state", payload: {} });
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomId, slideCount, retryKey]);

  return (
    <main className="min-h-screen bg-slate-950 px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))] text-white">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-xl flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <p className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-amber-300">L&amp;F remote</p>
            <h1 className="mt-1 truncate text-lg font-black">{title}</h1>
          </div>
          <span className={"rounded-full px-2.5 py-1 text-xs font-black " + (status === "live" ? "bg-emerald-400/15 text-emerald-300" : "bg-white/10 text-slate-300")}>
            {status === "live" ? "Connected" : "Connecting"}
          </span><button type="button" onClick={() => setRetryKey((value) => value + 1)} className="rounded-lg border border-white/10 px-2.5 py-1 text-xs font-black text-slate-300">Retry</button>
          
        </header>

        <section className="flex flex-1 flex-col justify-center py-8">
          <p className="text-center text-xs font-black uppercase tracking-[0.18em] text-slate-400">Current slide</p>
          <p className="mt-3 text-center text-7xl font-black tabular-nums">{index + 1}</p>
          <p className="mt-2 text-center text-sm font-semibold text-slate-400">of {slideCount || 1}</p>
          <div className="mt-10 grid grid-cols-2 gap-3">
            <button type="button" disabled={index === 0} onClick={() => send(index - 1)} className="rounded-2xl bg-white/10 px-4 py-5 text-lg font-black disabled:opacity-30">← Previous</button>
            <button type="button" disabled={index >= slideCount - 1} onClick={() => send(index + 1)} className="rounded-2xl bg-amber-300 px-4 py-5 text-lg font-black text-slate-950 disabled:opacity-30">Next →</button>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <button type="button" onClick={() => send(0)} className="rounded-xl border border-white/10 px-3 py-3 text-sm font-black text-slate-300">First</button>
            <button type="button" onClick={() => send(Math.floor(slideCount / 2))} className="rounded-xl border border-white/10 px-3 py-3 text-sm font-black text-slate-300">Middle</button>
            <button type="button" onClick={() => send(slideCount - 1)} className="rounded-xl border border-white/10 px-3 py-3 text-sm font-black text-slate-300">Last</button>
          </div>
        </section>

        <button type="button" onClick={() => router.back()} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-black text-slate-300">
          ← Leave remote
        </button>
      </div>
    </main>
  );
}
