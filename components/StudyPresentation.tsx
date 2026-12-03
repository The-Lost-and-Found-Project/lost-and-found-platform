"use client";

import { useEffect, useRef, useState, type TouchEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { startStudyLiveNow } from "@/app/studies/[id]/present/actions";

type Slide = {
  title?: string;
  slide_type?: string;
  background?: string;
  align?: string;
  scale?: string;
  accent?: string;
  media_url?: string;
  media_alt?: string;
  media_fit?: string;
  body?: string;
  scripture?: string;
  translation?: string;
  discussion?: string;
  journal?: string;
  notes?: string;
  context?: string;
  word_insights?: string;
  cross_references?: string;
  theology?: string;
  transition?: string;
  prayer_points?: string[];
  toolbox?: { title?: string; prompt?: string; facilitator_note?: string }[];
};

type LaunchParticipant = { id: string; full_name: string | null; email: string | null };

export default function StudyPresentation({
  title,
  subtitle,
  slides,
  roomId,
  liveSessionId,
  participants = [],
  launchError,
  mode = "presenter",
}: {
  title: string;
  subtitle?: string | null;
  slides: Slide[];
  roomId?: string;
  liveSessionId?: string | null;
  participants?: LaunchParticipant[];
  launchError?: string;
  mode?: "presenter" | "audience";
}) {
  const router = useRouter();
  const isAudience = mode === "audience";
  const [index, setIndex] = useState(0);
  const [syncStatus, setSyncStatus] = useState<"off" | "connecting" | "live">("off");
  const [retryKey, setRetryKey] = useState(0);
  const channelRef = useRef<any>(null);
  const indexRef = useRef(0);
  // Mobile is intentionally a clean control/output surface. Facilitator notes
  // stay available, but are opt-in so a phone never becomes an overfull editor.
  const [showNotes, setShowNotes] = useState(false);
  const [showNavigator, setShowNavigator] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const slideRef = useRef<HTMLElement>(null);
  const catalogRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    slideRef.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [index]);

  useEffect(() => {
    if (!showNavigator) return;
    catalogRef.current
      ?.querySelector<HTMLButtonElement>(`[data-slide-index="${index}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [index, showNavigator]);

  useEffect(() => {
    if (!isAudience && window.matchMedia("(min-width: 1024px)").matches) {
      setShowNavigator(true);
    }
  }, [isAudience]);

  const slide =
    slides[index] || {
      title: "Study materials are being prepared.",
      body: "Check back soon.",
    };

  function broadcastSlide(nextIndex: number) {
    if (isAudience) return;
    channelRef.current?.send({
      type: "broadcast",
      event: "slide_change",
      payload: { index: nextIndex },
    });
  }

  function previous() {
    setIndex((i) => {
      const nextIndex = Math.max(0, i - 1);
      broadcastSlide(nextIndex);
      return nextIndex;
    });
  }

  function next() {
    setIndex((i) => {
      const nextIndex = Math.min(Math.max(slides.length - 1, 0), i + 1);
      broadcastSlide(nextIndex);
      return nextIndex;
    });
  }

  function handleSlideTouchStart(event: TouchEvent) {
    const touch = event.touches[0];
    swipeStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleSlideTouchEnd(event: TouchEvent) {
    if (isAudience || !swipeStart.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - swipeStart.current.x;
    const dy = touch.clientY - swipeStart.current.y;
    swipeStart.current = null;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
    if (dx < 0) next();
    else previous();
  }

  function openAudienceView() {
    if (!roomId) return;
    window.open("/studies/" + roomId + "/present/view", "_blank", "noopener,noreferrer");
  }

  async function shareAudienceLink() {
    if (!roomId) return;
    const url = window.location.origin + "/studies/" + roomId + "/present/view";
    if (navigator.share) {
      try {
        await navigator.share({ title: title + " · Audience view", url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyAudienceLink();
  }

  async function copyAudienceLink() {
    if (!roomId) return;
    const url = window.location.origin + "/studies/" + roomId + "/present/view";
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2200);
    } catch {
      window.prompt("Copy the audience link", url);
    }
  }

  function openLiveStudio() {
    if (!roomId) return;
    if (liveSessionId) router.push("/live/" + liveSessionId);
    else router.push("/admin/studies?study_id=" + roomId + "#schedule");
  }

  function exitPresentation() {
    if (isAudience) {
      if (window.history.length > 1) {
        router.back();
        return;
      }
      router.push("/studies");
      return;
    }
    if (liveSessionId) {
      router.push("/live/" + liveSessionId);
      return;
    }
    router.push(roomId ? "/admin/studies?study_id=" + roomId + "#sessions" : "/admin/studies#sessions");
  }

  useEffect(() => {
    if (!roomId) return;

    const supabase = createClient();
    const channel = supabase
      .channel("presentation:" + roomId, { config: { broadcast: { ack: true } } })
      .on("broadcast", { event: "slide_change" }, ({ payload }) => {
        const incoming = Number(payload?.index);
        if (Number.isInteger(incoming)) {
          setIndex(Math.max(0, Math.min(slides.length - 1, incoming)));
        }
      })
      .on("broadcast", { event: "request_state" }, () => {
        if (isAudience) return;
        void channel.send({
          type: "broadcast",
          event: "presentation_state",
          payload: { index: indexRef.current },
        });
      })
      .subscribe((status) => {
        setSyncStatus(status === "SUBSCRIBED" ? "live" : "connecting");
        if (status === "SUBSCRIBED" && isAudience) {
          void channel.send({ type: "broadcast", event: "request_state", payload: {} });
        }
      });

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [roomId, slides.length, retryKey]);

  useEffect(() => {
    if (!timerRunning) return;
    const timer = window.setInterval(() => setElapsedSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (/^[1-9]$/.test(e.key)) {
        const target = Math.min(Number(e.key) - 1, Math.max(slides.length - 1, 0));
        setIndex(target);
        broadcastSlide(target);
        return;
      }
      if (["ArrowRight", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        next();
      }
      if (["ArrowLeft", "PageUp"].includes(e.key)) {
        e.preventDefault();
        previous();
      }
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) setShowShortcuts((v) => !v);
      if (e.key.toLowerCase() === "n") setShowNotes((v) => !v);
      if (e.key.toLowerCase() === "t") setTimerRunning((value) => !value);
      if (e.key.toLowerCase() === "r") { setTimerRunning(false); setElapsedSeconds(0); }
      if (e.key.toLowerCase() === "f") root.current?.requestFullscreen?.();
      if (e.key === "Escape" && document.fullscreenElement) {
        document.exitFullscreen?.();
      }
    }

    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [slides.length]);

  return (
    <div ref={root} className="flex min-h-dvh flex-col bg-[#0b1422] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#091321]/95 px-4 py-3 text-white backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-[#d9bd7d]">The Lost &amp; Found Project · Study studio</p>
            <h1 className="mt-1 truncate text-lg font-black tracking-tight text-white">{title}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
              <span>{subtitle || "Bible study presentation"}</span>
              {roomId && <><span className={"rounded-full px-2.5 py-1 font-black " + (syncStatus === "live" ? "bg-emerald-400/15 text-emerald-200" : "bg-white/10 text-slate-300")}>{syncStatus === "live" ? "Live synced" : "Connecting live sync"}</span>{syncStatus !== "live" && <button type="button" onClick={() => setRetryKey((value) => value + 1)} className="rounded-lg border border-white/15 px-2 py-1 font-black text-slate-300">Retry</button>}</>}
            </div>
          </div>
          {!isAudience && <div role="toolbar" aria-label="Presentation controls" className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={exitPresentation} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-black text-slate-200 transition hover:bg-white/10">← {liveSessionId ? "Back to live meeting" : "Session controls"}</button>
            {roomId && <>
              <button type="button" onClick={openAudienceView} className="rounded-xl border border-emerald-300/30 bg-emerald-300/10 px-3 py-2 text-sm font-black text-emerald-200 transition hover:bg-emerald-300/20">Open audience view</button>
              <button type="button" onClick={shareAudienceLink} className="rounded-xl border border-sky-300/30 bg-sky-300/10 px-3 py-2 text-sm font-black text-sky-200 transition hover:bg-sky-300/20">Share link</button>
              <button type="button" onClick={copyAudienceLink} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-black text-[#e6d39b] transition hover:bg-white/10">{shareCopied ? "Link copied" : "Copy link"}</button>
            </>}
            <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1"><span className="min-w-12 px-1 text-center text-sm font-black tabular-nums text-slate-100">{Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, "0")}</span><button type="button" onClick={() => setTimerRunning((value) => !value)} className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-black text-white">{timerRunning ? "Pause" : "Start"}</button><button type="button" onClick={() => { setTimerRunning(false); setElapsedSeconds(0); }} className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-black text-white">Reset</button></div>
            <button type="button" onClick={() => setShowNavigator((v) => !v)} aria-pressed={showNavigator} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-black text-slate-200 transition hover:bg-white/10">{showNavigator ? "Hide slides" : "Show slides"}</button>
            <button type="button" onClick={() => setShowNotes((v) => !v)} aria-pressed={showNotes} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-black text-slate-200 transition hover:bg-white/10">{showNotes ? "Hide notes" : "Teaching notes"}</button>
            <button type="button" onClick={() => root.current?.requestFullscreen?.()} className="rounded-xl bg-[#d9bd7d] px-3 py-2 text-sm font-black text-[#172117] transition hover:bg-[#e6d39b]">Full screen</button>
            <button type="button" onClick={() => setShowShortcuts((value) => !value)} aria-pressed={showShortcuts} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-black text-slate-200 transition hover:bg-white/10">{showShortcuts ? "Hide keys" : "Keyboard help"}</button>
          </div>}
          {isAudience && <button type="button" onClick={exitPresentation} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-black text-slate-200 transition hover:bg-white/10">← Leave presentation</button>}
        </div>
      </header>

      {!isAudience && roomId && <section className="shrink-0 border-b border-white/10 bg-[#101a2c] px-4 py-5 text-white sm:px-6" aria-label="L&F Live study controls">
        <div className="mx-auto flex max-w-[1600px] flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-emerald-300/25 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[.16em] text-emerald-200">Live study studio</span><span className="text-xs font-semibold text-slate-400">Video · gallery · shared teaching stage</span></div>
            <h2 className="mt-2 text-lg font-black text-white sm:text-xl">{liveSessionId ? "Your study room is ready" : "Teach this study live, whenever you’re ready"}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-300">{liveSessionId ? "Open the room to meet with participants, share slides, use Scripture tools, and start breakout rooms." : "Start immediately—no calendar entry or study group is required. Invite members here, then go straight into the live room."}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold text-slate-300"><span className="rounded-full bg-white/[.07] px-3 py-1.5">Multiple participant video</span><span className="rounded-full bg-white/[.07] px-3 py-1.5">Breakout rooms</span><span className="rounded-full bg-white/[.07] px-3 py-1.5">Slides and teaching notes</span><span className="rounded-full bg-white/[.07] px-3 py-1.5">Scripture and Emmaus tools</span></div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 xl:justify-end">
            {liveSessionId ? <>
              <button type="button" onClick={openLiveStudio} className="rounded-xl bg-amber-300 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-950/20 transition hover:bg-amber-200">Open live study →</button>
              <Link href={`/admin/studies?study_id=${roomId}#schedule`} className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-sm font-bold text-white hover:bg-white/10">Schedule another</Link>
            </> : <>
              <form action={startStudyLiveNow} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="study_id" value={roomId}/>
                {participants.length > 0 && <details className="relative">
                  <summary className="cursor-pointer list-none rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-sm font-bold text-white hover:bg-white/10">Invite members <span className="ml-1 text-slate-400">({participants.length})</span></summary>
                  <fieldset className="absolute right-0 top-12 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#091322] p-4 shadow-2xl">
                    <legend className="px-1 text-xs font-black uppercase tracking-widest text-amber-200">Invite to this study</legend>
                    <p className="mb-3 text-xs leading-5 text-slate-400">Choose active members to receive a link to join as soon as the room opens.</p>
                    <div className="max-h-56 space-y-1 overflow-y-auto">{participants.map((person)=><label key={person.id} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 text-xs text-slate-200 hover:bg-white/5"><input type="checkbox" name="participant_user_id" value={person.id} className="h-4 w-4 accent-amber-300"/><span className="min-w-0"><span className="block truncate font-bold">{person.full_name||person.email||"L&F member"}</span>{person.email&&person.full_name&&<span className="block truncate text-slate-400">{person.email}</span>}</span></label>)}</div>
                  </fieldset>
                </details>}
                <button type="submit" className="rounded-xl bg-amber-300 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-950/20 transition hover:bg-amber-200">Start study now →</button>
              </form>
              <Link href={`/admin/studies?study_id=${roomId}#schedule`} className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-3 text-sm font-bold text-white hover:bg-white/10">Schedule for later</Link>
            </>}
          </div>
          {launchError && <p role="alert" className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200">{launchError === "roster" ? "The invitations could not be saved. Try again." : "This study could not be started. Please check the study and try again."}</p>}
        </div>
      </section>}

      <div className="shrink-0 border-b border-white/10 bg-[#101b2e] px-4 py-2 sm:px-6">
        <div className="flex items-center justify-between gap-3 text-[0.68rem] font-black uppercase tracking-[0.14em] text-slate-400">
          <span>Slide {Math.min(index + 1, slides.length || 1)} of {slides.length || 1}</span>
          <span className="truncate text-amber-300">{slide.slide_type === "scripture" ? "Scripture" : slide.slide_type === "discussion" ? "Discussion" : slide.slide_type === "announcement" ? "Announcement" : "Study slide"}</span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          aria-label="Presentation progress"
          aria-valuemin={0}
          aria-valuemax={slides.length || 1}
          aria-valuenow={Math.min(index + 1, slides.length || 1)}
        >
          <div
            className="h-full rounded-full bg-[#d9bd7d] transition-all duration-300"
            style={{ width: ((Math.min(index + 1, slides.length || 1) / (slides.length || 1)) * 100) + "%" }}
          />
        </div>
      </div>

      {showShortcuts && !isAudience && (
        <div className="shrink-0 border-b border-white/10 bg-[#101b2e] px-4 py-3 text-xs text-slate-300 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-black uppercase tracking-widest text-[#d9bd7d]">Keyboard</span>
            <span>←/→ or Page Up/Down: move</span>
            <span>1–9: jump to slide</span>
            <span>N: notes</span>
            <span>T: timer</span>
            <span>R: reset timer</span>
            <span>F: full screen</span>
            <span>?: this help</span>
          </div>
        </div>
      )}

      {showNavigator && !isAudience && (
        <nav aria-label="Slide catalog" className="border-b border-white/10 bg-slate-900/90 px-4 py-2 sm:px-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#d9bd7d]">Slide catalog <span className="ml-2 font-medium normal-case tracking-normal text-slate-400">Swipe left or right to move</span></p>
            <p className="text-xs font-black text-slate-400">{Math.min(index + 1, slides.length || 1)} of {slides.length || 1}</p>
          </div>
          <div ref={catalogRef} className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1" role="list">
            {slides.map((item, slideIndex) => (
              <button
                key={slideIndex}
                type="button"
                data-slide-index={slideIndex}
                onClick={() => { setIndex(slideIndex); broadcastSlide(slideIndex); }}
                aria-current={slideIndex === index ? "step" : undefined}
                aria-label={"Go to slide " + (slideIndex + 1) + ": " + (item.title || "Untitled slide")}
                className={"w-48 shrink-0 snap-start rounded-xl border px-3 py-2 text-left transition focus:outline-none focus:ring-2 focus:ring-[#d9bd7d] sm:w-56 " + (slideIndex === index ? "border-[#d9bd7d] bg-[#d9bd7d]/10" : "border-white/10 bg-white/[.04] hover:bg-white/[.08]")}
              >
                <span className="block text-[0.62rem] font-black uppercase tracking-widest text-slate-400">{String(slideIndex + 1).padStart(2, "0")} · {item.slide_type || "Study slide"}</span>
                <span className="mt-1 block truncate text-sm font-black">{item.title || "Untitled slide"}</span>
                <span className="mt-0.5 block truncate text-xs text-slate-400">{item.scripture || item.discussion || item.body || "Open slide"}</span>
              </button>
            ))}
          </div>
        </nav>
      )}

      <main
        className={showNotes ? "mx-auto grid w-full flex-1 min-h-[26rem] max-w-[1600px] items-center bg-[#0b1422] lg:grid-cols-[minmax(0,1fr)_22rem]" : "mx-auto grid w-full flex-1 min-h-[26rem] max-w-[1600px] items-center bg-[#0b1422]"}
      >
        <section className="flex min-h-0 items-center justify-center p-3 sm:p-5 lg:p-6">
          <article
            ref={slideRef}
            onTouchStart={handleSlideTouchStart}
            onTouchEnd={handleSlideTouchEnd}
            aria-live="polite"
            aria-label={"Slide " + Math.min(index + 1, slides.length || 1) + " of " + (slides.length || 1)}
            style={{ background: slide.background === "ink" ? "#111827" : slide.background === "sage" ? "#e8eee4" : slide.background === "gold" ? "#f1e4bd" : "#eee9dc" }}
            className={"aspect-video w-full max-w-6xl overflow-auto rounded-2xl p-5 shadow-2xl sm:p-14 " + (slide.background === "ink" ? "text-white " : "text-slate-950 ") + (slide.align === "center" ? "text-center" : slide.align === "right" ? "text-right" : "text-left")}
          >
            <p className={"text-[0.68rem] font-black uppercase tracking-[0.2em] sm:text-xs " + (slide.accent === "gold" ? "text-amber-700" : slide.accent === "sage" ? "text-emerald-700" : slide.accent === "rose" ? "text-rose-700" : slide.background === "ink" ? "text-amber-300" : "text-indigo-700")}>
              {slide.slide_type === "scripture" ? "Scripture" : slide.slide_type === "discussion" ? "Discussion" : slide.slide_type === "announcement" ? "Announcement" : subtitle || "Bible Study"}
            </p>
            <h1 className={"mt-4 text-3xl font-black leading-tight sm:mt-5 sm:text-6xl " + (slide.slide_type === "title" ? "sm:text-7xl" : "") + (slide.scale === "compact" ? " sm:text-4xl" : slide.scale === "large" ? " sm:text-7xl" : slide.scale === "hero" ? " sm:text-8xl" : "")}>
              {slide.title}
            </h1>
            {slide.media_url && <img src={slide.media_url} alt={slide.media_alt || ""} className={"mt-6 max-h-56 w-full rounded-2xl sm:max-h-80 " + (slide.media_fit === "contain" ? "object-contain" : "object-cover")} />}
            {slide.scripture && (
              <div className="mt-5 sm:mt-6">
                {slide.translation && <p className="text-xs font-black uppercase tracking-widest text-indigo-500">{slide.translation} translation</p>}
                <p className={"mt-1 text-lg font-black sm:text-2xl " + (slide.accent === "gold" ? "text-amber-700" : slide.accent === "sage" ? "text-emerald-700" : slide.accent === "rose" ? "text-rose-700" : "text-indigo-700")}>{slide.scripture}</p>
              </div>
            )}
            {slide.body && (
              <p className="mt-5 whitespace-pre-line text-lg leading-8 text-slate-700 sm:mt-6 sm:text-2xl sm:leading-9">
                {slide.body}
              </p>
            )}
            {slide.discussion && (
              <div className="mt-6 rounded-2xl bg-indigo-50 p-4 sm:mt-7 sm:p-5">
                <p className="text-xs font-black uppercase tracking-widest text-indigo-700">
                  Discuss
                </p>
                <p className="mt-2 text-base font-bold sm:text-lg">
                  {slide.discussion}
                </p>
              </div>
            )}
            {slide.journal && (
              <div className="mt-4 rounded-2xl bg-amber-50 p-4 sm:p-5">
                <p className="text-xs font-black uppercase tracking-widest text-amber-800">
                  Journal
                </p>
                <p className="mt-2 text-base font-bold sm:text-lg">
                  {slide.journal}
                </p>
              </div>
            )}
          </article>
        </section>

        {showNotes && !isAudience && (
          <aside className="border-t border-white/10 bg-[#101b2e] p-5 text-slate-200 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:border-l lg:border-t-0">
            <p className="text-xs font-black uppercase tracking-widest text-[#d9bd7d]">
              Facilitator notes
            </p>
            <div className="mt-4 space-y-4 text-sm leading-6 text-slate-200"><div><p className="text-xs font-black uppercase tracking-widest text-slate-400">Talking points</p><p className="mt-2 whitespace-pre-line">{slide.notes || "No presenter notes for this slide."}</p></div>{slide.context && <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Context</p><p className="mt-2 whitespace-pre-line">{slide.context}</p></div>}{slide.word_insights && <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Word insights</p><p className="mt-2 whitespace-pre-line">{slide.word_insights}</p></div>}{slide.cross_references && <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Cross-references</p><p className="mt-2 whitespace-pre-line">{slide.cross_references}</p></div>}{slide.theology && <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Biblical background</p><p className="mt-2 whitespace-pre-line">{slide.theology}</p></div>}{slide.prayer_points?.length ? <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Prayer points</p><ul className="mt-2 list-disc space-y-1 pl-5">{slide.prayer_points.map((point) => <li key={point}>{point}</li>)}</ul></div> : null}{slide.toolbox?.length ? <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Session toolbox</p><div className="mt-2 space-y-3">{slide.toolbox.map((tool,index) => <div key={(tool.title || "tool") + index} className="rounded-xl bg-white/5 p-3"><p className="font-black text-white">{tool.title || "Untitled tool"}</p>{tool.prompt && <p className="mt-1 whitespace-pre-line">{tool.prompt}</p>}{tool.facilitator_note && <p className="mt-2 text-slate-400">{tool.facilitator_note}</p>}</div>)}</div></div> : null}{slide.transition && <div><p className="text-xs font-black uppercase tracking-widest text-amber-300">Transition</p><p className="mt-2 whitespace-pre-line">{slide.transition}</p></div>}</div>
            <p className="mt-8 text-xs leading-5 text-slate-400">
              Share only the slide tab/window in Google Meet if you want these
              notes to remain private. Keyboard: ←/→ slides · 1–9 jump · N notes · T timer · R reset · F full
              screen.
            </p>
          </aside>
        )}
      </main>

      <footer className={isAudience ? "hidden" : "shrink-0 sticky bottom-0 z-20 flex items-center justify-between border-t border-white/10 bg-[#091321]/95 px-4 py-3 text-white backdrop-blur sm:px-6"}>
        <button
          type="button"
          disabled={index === 0}
          onClick={previous}
          className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 font-black text-slate-200 transition hover:bg-white/10 disabled:opacity-30"
        >
          ← Previous
        </button>
        <span className="text-sm font-black text-slate-200" aria-live="polite">
          {Math.min(index + 1, slides.length || 1)} / {slides.length || 1}
        </span>
        <button
          type="button"
          disabled={index >= slides.length - 1}
          onClick={next}
          className="rounded-xl bg-[#d9bd7d] px-5 py-2 font-black text-[#172117] transition hover:bg-[#e6d39b] disabled:opacity-30"
        >
          Next →
        </button>
      </footer>
    </div>
  );
}
