"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function RecoverAccountPage() {
  const supabase = useMemo(() => createClient(), []);
  const [tokenHash, setTokenHash] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    // Email links carry the single-use secret in the fragment, which is not
    // sent in HTTP requests. A GET or mail scanner cannot consume the token.
    const timer = window.setTimeout(() => {
      const fragment = window.location.hash.slice(1);
      const token = new URLSearchParams(fragment).get("token_hash");
      if (token && /^[A-Za-z0-9_-]{32,256}$/.test(token)) setTokenHash(token);
      if (fragment) window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setMessage("");
    try {
      const result = tokenHash
        ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" })
        : await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
      // Never continue using an existing session after a failed verification.
      if (result.error || !result.data.session || !result.data.user) {
        setMessage("This recovery link or code is invalid, expired, or already used. Request a new recovery email.");
        return;
      }
      window.location.replace("/reset-password");
    } catch {
      setMessage("We could not verify your recovery request. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-[calc(100vh-4rem)] bg-slate-50 px-4 py-12">
      <section className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Account recovery</p>
        <h1 className="mt-3 text-2xl font-black text-slate-950">Continue password recovery</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">Verify the one-time recovery link or code sent to your email. You can use a different browser or device.</p>
        {!ready ? <p role="status" className="mt-5 text-sm">Preparing recovery…</p> :
          <form className="mt-6 space-y-4" onSubmit={verify}>
            {!tokenHash && <>
              <label className="block text-sm font-semibold">Account email<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
              <label className="block text-sm font-semibold">Recovery code<input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,""))}/></label>
            </>}
            {message && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
            <button type="submit" disabled={busy} className="w-full rounded-full bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?"Verifying…":"Continue to new password"}</button>
            {tokenHash && <button type="button" disabled={busy} onClick={()=>{setTokenHash("");setMessage("");}} className="w-full text-sm font-bold text-blue-700">Enter recovery code instead</button>}
          </form>}
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm font-bold text-blue-700">
          <Link href="/forgot-password">Request a new email</Link><Link href="/login">Return to sign in</Link>
        </div>
      </section>
    </main>
  );
}
