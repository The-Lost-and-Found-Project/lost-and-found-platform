"use client";

import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { LFP_ADULT_ATTESTATION_VERSION } from "@/lib/account/lfp-member-eligibility.mjs";

const noSubscription = () => () => {};

type State = "idle" | "saving" | "saved" | "retry" | "sign-in";

export function LfpAgeConfirmationForm({ returnToArtwork = false }: { returnToArtwork?: boolean }) {
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);
  const [adult, setAdult] = useState(false);
  const [state, setState] = useState<State>("idle");
  const pending = useRef(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!adult || pending.current || state === "saved") return;
    pending.current = true;
    setState("saving");

    try {
      const response = await fetch("/api/account/lfp-age-confirmation", {
        method: "POST",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: LFP_ADULT_ATTESTATION_VERSION, confirmedAdult: true }),
      });
      if (response.status === 401) {
        setState("sign-in");
        return;
      }
      const result = response.ok ? await response.json() : null;
      setState(result?.state === "confirmation_recorded" ? "saved" : "retry");
    } catch {
      setState("retry");
    } finally {
      pending.current = false;
    }
  }

  const disabled = !hydrated || state === "saving" || state === "saved";
  const confirmationPath = returnToArtwork ? "/account/lfp-age-confirmation?from=artwork" : "/account/lfp-age-confirmation";
  return (
    <form className="mt-6 space-y-4" onSubmit={save}>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" required checked={adult} disabled={disabled}
          onChange={(event) => setAdult(event.currentTarget.checked)} />
        <span>I confirm that I am 18 years of age or older.</span>
      </label>
      <button className="min-h-11 rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white disabled:opacity-60"
        type="submit" disabled={!adult || disabled}>
        {state === "saving" ? "Saving…" : "Save confirmation"}
      </button>
      {state === "saved" && <p role="status">Your confirmation was saved.</p>}
      {state === "saved" && returnToArtwork && <a href="/outreach/artwork" className="underline">Return to Faith to Share</a>}
      {state === "retry" && <p role="alert">Your confirmation wasn’t saved. Please try again.</p>}
      {state === "sign-in" && <p role="alert">
        Your sign-in expired. <a href={`/login?next=${encodeURIComponent(confirmationPath)}`} className="underline">Sign in again</a> to continue.
      </p>}
    </form>
  );
}
