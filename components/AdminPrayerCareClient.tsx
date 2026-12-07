"use client";

import { useMemo, useState } from "react";

type AuditEvent = {
  id: string;
  action: string;
  changed_fields: string[];
  previous_state: Record<string, unknown>;
  next_state: Record<string, unknown>;
  created_at: string;
  actor_name: string;
};

type PrayerRequest = {
  id: string;
  user_id: string | null;
  name: string | null;
  request_text: string;
  created_at: string;
  status: string | null;
  answered: boolean | null;
  is_public: boolean;
  is_anonymous: boolean;
  moderation_status: string | null;
  flagged: boolean | null;
  activity: AuditEvent[];
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/New_York",
});

const FIELD_LABELS: Record<string, string> = {
  status: "status",
  answered: "answered state",
  moderation_status: "review decision",
  flagged: "review flag",
  is_public: "public visibility",
  is_anonymous: "name visibility",
};

function statusText(value: unknown) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") return value.replaceAll("_", " ");
  return "—";
}

export default function AdminPrayerCareClient({
  requests: initialRequests,
  auditReady,
}: {
  requests: PrayerRequest[];
  auditReady: boolean;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [query, setQuery] = useState("");
  const [view, setView] = useState("open");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const counts = useMemo(() => ({
    open: requests.filter((item) => !item.answered && item.status !== "Resolved" && item.status !== "Closed" && item.status !== "Withdrawn").length,
    members: requests.filter((item) => item.user_id !== null).length,
    visitors: requests.filter((item) => item.user_id === null).length,
    attention: requests.filter((item) => item.flagged || item.moderation_status === "pending").length,
  }), [requests]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return requests.filter((item) => {
      const isOpen = !item.answered && item.status !== "Resolved" && item.status !== "Closed" && item.status !== "Withdrawn";
      if (view === "open" && !isOpen) return false;
      if (view === "attention" && !item.flagged && item.moderation_status !== "pending") return false;
      if (view === "members" && item.user_id === null) return false;
      if (view === "visitors" && item.user_id !== null) return false;
      if (normalizedQuery && !`${item.name ?? ""} ${item.request_text} ${item.status ?? ""}`.toLocaleLowerCase().includes(normalizedQuery)) return false;
      return true;
    });
  }, [requests, query, view]);

  async function applyAction(item: PrayerRequest, changes: Record<string, unknown>) {
    setBusyId(item.id);
    setError("");
    try {
      const response = await fetch("/api/admin/prayer-requests/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: item.id, changes }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.request) {
        setError(result.error ?? "The prayer request could not be updated.");
        return;
      }

      setRequests((current) => current.map((request) => request.id === item.id ? {
        ...request,
        ...result.request,
        activity: result.audit
          ? [{ ...result.audit, actor_name: "You" }, ...request.activity]
          : request.activity,
      } : request));
    } catch {
      setError("The prayer request could not be updated.");
    } finally {
      setBusyId(null);
    }
  }

  const views = [
    ["open", `Open (${counts.open})`],
    ["attention", `Needs review (${counts.attention})`],
    ["members", `Members (${counts.members})`],
    ["visitors", `Visitors (${counts.visitors})`],
    ["all", `All (${requests.length})`],
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="border-b border-[#dedacf] pb-5">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-[#536449]">Internal · Admin only</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-[#20241f]">Prayer care</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#62665d]">
          Review member requests and public visitor submissions. Private member requests are visible only to administrators here; requests are not assigned to individual members.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Prayer request totals">
        {[
          ["Open requests", counts.open],
          ["Needs review", counts.attention],
          ["Member requests", counts.members],
          ["Visitor requests", counts.visitors],
        ].map(([label, count]) => (
          <div key={label} className="border-b border-[#dedacf] px-1 py-3">
            <p className="text-2xl font-black text-[#33412d]">{count}</p>
            <p className="mt-1 text-xs font-semibold text-[#686c62]">{label}</p>
          </div>
        ))}
      </div>

      <section aria-label="Prayer request list">
        <div className="flex flex-col gap-3 border-y border-[#dedacf] py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter prayer requests">
            {views.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
                className={`min-h-10 rounded-full px-3 text-sm font-bold ${view === id ? "bg-[#536449] text-white" : "text-[#50554c] hover:bg-[#ecebe5]"}`}>
                {label}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="prayer-care-search">Search requests</label>
          <input id="prayer-care-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Search names or request text" className="min-h-11 w-full rounded-xl border border-[#d9d5cb] bg-white px-3 text-sm sm:max-w-xs" />
        </div>

        {error && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900" role="alert">{error}</p>}
        {!auditReady && <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">Audit history is temporarily unavailable. Review actions are paused until it is restored.</p>}

        {filtered.length ? (
          <ol className="divide-y divide-[#e4e0d7]">
            {filtered.map((item) => {
              const busy = busyId === item.id;
              return (
                <li key={item.id} className="py-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#20241f]">{item.is_anonymous ? "Anonymous" : item.name || (item.user_id ? "Member" : "Visitor")}</span>
                    <span className="rounded-full bg-[#ecebe5] px-2.5 py-1 text-xs font-bold text-[#50554c]">{item.user_id ? "Member" : "Visitor"}</span>
                    <span className="rounded-full bg-[#f3f0e7] px-2.5 py-1 text-xs font-bold text-[#665632]">{item.status || "Submitted"}</span>
                    {item.is_public ? <span className="text-xs font-semibold text-[#536449]">Public</span> : <span className="text-xs font-semibold text-[#686c62]">Private</span>}
                    {item.flagged || item.moderation_status === "pending" ? <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">Needs review</span> : null}
                    {item.answered || item.status === "Resolved" ? <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900">Answered</span> : null}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-[#3e433b]">{item.request_text}</p>
                  <time dateTime={item.created_at} className="mt-3 block text-xs text-[#777a70]">Submitted {dateFormatter.format(new Date(item.created_at))}</time>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#e4e0d7] pt-4" aria-label={`Actions for ${item.is_anonymous ? "anonymous" : item.name || "member"} request`}>
                    {item.moderation_status === "pending" ? (
                      <>
                        <button type="button" disabled={busy || !auditReady} onClick={() => applyAction(item, { moderation_status: "approved", flagged: false, status: "Reviewed" })} className="lfp-button bg-emerald-700 text-white disabled:opacity-50">Approve</button>
                        <button type="button" disabled={busy || !auditReady} onClick={() => applyAction(item, { moderation_status: "rejected", flagged: false, is_public: false, status: "Closed" })} className="lfp-button border border-rose-200 bg-rose-50 text-rose-800 disabled:opacity-50">Decline</button>
                      </>
                    ) : (
                      <button type="button" disabled={busy || !auditReady} onClick={() => applyAction(item, { flagged: true, moderation_status: "pending" })} className="lfp-button border border-amber-300 bg-amber-50 text-amber-900 disabled:opacity-50">Flag for review</button>
                    )}
                    {item.status !== "Reviewed" && item.status !== "Resolved" && item.status !== "Closed" && (
                      <button type="button" disabled={busy || !auditReady} onClick={() => applyAction(item, { status: "Reviewed" })} className="lfp-button border border-[#d9d5cb] bg-white text-[#33412d] disabled:opacity-50">Mark reviewed</button>
                    )}
                    {!item.answered && item.status !== "Resolved" && (
                      <button type="button" disabled={busy || !auditReady} onClick={() => applyAction(item, { status: "Resolved", answered: true })} className="lfp-button border border-[#d9d5cb] bg-white text-[#33412d] disabled:opacity-50">Mark answered</button>
                    )}
                    {busy && <span className="self-center text-xs font-semibold text-[#777a70]" role="status">Saving…</span>}
                  </div>

                  <details className="mt-3 border-t border-[#e4e0d7] pt-3">
                    <summary className="cursor-pointer text-sm font-bold text-[#536449]">Activity history ({item.activity.length})</summary>
                    {item.activity.length ? (
                      <ol className="mt-3 space-y-3">
                        {item.activity.map((event) => (
                          <li key={event.id} className="border-l-2 border-[#c8cebf] pl-3 text-xs leading-5 text-[#62665d]">
                            <p><strong className="text-[#3e433b]">{event.actor_name}</strong> {event.action.replaceAll("_", " ")} · {dateFormatter.format(new Date(event.created_at))}</p>
                            <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                              {event.changed_fields.map((field) => (
                                <li key={field}>{FIELD_LABELS[field] ?? field}: {statusText(event.previous_state[field])} → {statusText(event.next_state[field])}</li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="mt-2 text-xs text-[#777a70]">No staff actions recorded yet.</p>
                    )}
                  </details>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="py-10 text-center text-sm text-[#686c62]">No requests match this view.</p>
        )}

        <p className="border-t border-[#dedacf] pt-4 text-xs leading-5 text-[#777a70]">
          Showing up to the 250 most recent requests in each group. Activity history records the administrator and workflow fields changed; it never copies prayer text or contact details.
        </p>
      </section>
    </div>
  );
}
