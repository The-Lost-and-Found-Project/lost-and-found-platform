"use client";

import { useMemo, useState } from "react";
import { startGeneralMeeting } from "@/app/admin/meetings/actions";

const MEETING_NAME_PRESETS = ["Bible Study", "Prayer Meeting", "The Hearth", "Men’s Forge", "Team Meeting", "One-on-One Check-In"] as const;

type Person = { id: string; full_name: string | null; email: string | null };

export default function GeneralMeetingLauncher({ people, error }: { people: Person[]; error?: string }) {
  const [query, setQuery] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("");
  const visiblePeople = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (term ? people.filter((person) => `${person.full_name || ""} ${person.email || ""}`.toLowerCase().includes(term)) : people).slice(0, 100);
  }, [people, query]);
  const message = error === "title" ? "Enter a meeting name to continue."
    : error === "roster" ? "The participant list could not be saved. Please try again."
      : error === "start" ? "The meeting could not be started. Please try again."
        : null;
  return (
    <section className="rounded-[1.75rem] border border-[#d9d5cb] bg-white p-5 shadow-sm sm:p-7" aria-labelledby="start-general-meeting">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.9fr)] lg:items-end">
        <div>
          <p className="text-xs font-black uppercase tracking-[.16em] text-[#536449]">Start anytime</p>
          <h2 id="start-general-meeting" className="mt-2 text-2xl font-black tracking-tight text-slate-950">Start a general meeting</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Open a room without choosing a study. Invite people now, then choose and share a published study from inside the live room whenever you’re ready.</p>
        </div>
        <form action={startGeneralMeeting} className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <label className="text-sm font-bold text-slate-700 sm:col-span-2">Meeting name
            <input required name="meeting_title" maxLength={100} value={meetingTitle} onChange={(event) => setMeetingTitle(event.target.value)} placeholder="For example, Wednesday group meeting" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 font-medium outline-none focus:border-[#536449] focus:ring-2 focus:ring-[#536449]/20" />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-bold text-slate-700">Quick names</legend>
            <p className="mt-1 text-xs text-slate-600">Pick a name to fill the field above, then edit it if you like.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {MEETING_NAME_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={meetingTitle === preset}
                  onClick={() => setMeetingTitle(preset)}
                  className="min-h-11 rounded-full border border-[#cdd7c8] bg-[#f6f8f4] px-3 text-xs font-bold text-[#344333] transition hover:bg-[#e7eee3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#536449] aria-pressed:border-[#536449] aria-pressed:bg-[#536449] aria-pressed:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="sm:col-span-2"><legend className="text-sm font-bold text-slate-700">Invite L&amp;F members <span className="font-normal text-slate-500">(optional)</span></legend>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search members to invite" placeholder="Search by name or email" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-medium outline-none focus:border-[#536449] focus:ring-2 focus:ring-[#536449]/20" />
            <div className="mt-2 grid max-h-52 gap-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 sm:grid-cols-2">
              {visiblePeople.map((person) => <label key={person.id} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 text-xs hover:bg-white"><input type="checkbox" name="participant_user_id" value={person.id} className="h-4 w-4 accent-[#536449]" /><span className="min-w-0"><span className="block truncate font-bold text-slate-800">{person.full_name || person.email || "L&F member"}</span>{person.email && person.full_name && <span className="block truncate text-slate-500">{person.email}</span>}</span></label>)}
              {!visiblePeople.length && <p className="p-3 text-sm text-slate-500">No active members match that search.</p>}
              {visiblePeople.length === 100 && <p className="p-2 text-xs text-slate-500 sm:col-span-2">Showing the first 100 matches. Search by name to narrow the list.</p>}
            </div>
            <span className="mt-1 block text-xs font-normal text-slate-500">Only invited members can enter. Start alone if you prefer; use the Invite control inside L&amp;F Live to add people later.</span>
          </fieldset>
          {message && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-800 sm:col-span-2">{message}</p>}
          <button className="rounded-xl bg-[#20241f] px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-black sm:col-span-2">Start meeting now →</button>
        </form>
      </div>
    </section>
  );
}
