"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function safeNext(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
    ? value
    : "/dashboard";
}

export default function RecoveryPage() {
  const supabase = useMemo(() => createClient(), []);
  const [message, setMessage] = useState("Verifying your recovery link…");

  useEffect(() => {
    let active = true;

    async function finishRecovery() {
      const params = new URLSearchParams(window.location.search);
      const next = safeNext(params.get("next"));
      const code = params.get("code");
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = fragment.get("access_token");
      const refreshToken = fragment.get("refresh_token");
      const errorDescription =
        params.get("error_description") ?? fragment.get("error_description");

      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );

      if (errorDescription) {
        if (active) setMessage("This recovery link is invalid or has expired. Request a new one.");
        return;
      }

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (error) {
          setMessage("This recovery link is no longer valid. Request a new recovery email.");
          return;
        }
        window.location.replace(`/reset-password?next=${encodeURIComponent(next)}`);
        return;
      }

      if (!accessToken || !refreshToken) {
        if (active) setMessage("This recovery link is incomplete. Request a new recovery email.");
        return;
      }

      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (!active) return;
      if (error) {
        setMessage("This recovery link is no longer valid. Request a new recovery email.");
        return;
      }

      window.location.replace(`/reset-password?next=${encodeURIComponent(next)}`);
    }

    void finishRecovery();
    return () => {
      active = false;
    };
  }, [supabase]);

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-12">
      <section className="mx-auto w-full max-w-md rounded-[2rem] border border-slate-200 bg-white p-6 shadow-xl sm:p-8">
        <p className="text-xs font-black uppercase tracking-[.2em] text-blue-700">Account recovery</p>
        <h1 className="mt-3 text-3xl font-black text-slate-950">Preparing your password reset</h1>
        <p role="status" className="mt-4 text-sm leading-6 text-slate-600">{message}</p>
        {message !== "Verifying your recovery link…" && (
          <a href="/forgot-password" className="mt-6 inline-block rounded-full bg-slate-950 px-5 py-3 text-sm font-black text-white">
            Request a new recovery email
          </a>
        )}
      </section>
    </main>
  );
}
