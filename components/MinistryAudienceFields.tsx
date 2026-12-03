"use client";

import { useEffect, useState } from "react";

type Candidate = { user_id: string; display_name: string; membership_role: string };
type Group = { group_id: string; group_name: string };
type Props = {
  managed: string[];
  candidates: Record<string, Candidate[]>;
  groups: Record<string, Group[]>;
  initialScope?: string;
  initialGroup?: string | null;
  initialAssignments?: string[];
  initialMinistry?: string;
  namePrefix?: string;
};

const labels: Record<string, string> = {
  all_members: "All signed-in members",
  ministry_members: "Members of this ministry",
  ministry_leaders: "Leaders of this ministry",
  study_group: "A study group",
  assigned_members: "Selected ministry members",
};

export default function MinistryAudienceFields({ managed, candidates, groups, initialScope = "all_members", initialGroup = null, initialAssignments = [], initialMinistry, namePrefix = "" }: Props) {
  const [ministry, setMinistry] = useState(initialMinistry ?? managed[0] ?? "");
  const [scope, setScope] = useState(initialScope);
  const [selected, setSelected] = useState<string[]>(initialAssignments);
  const [search, setSearch] = useState("");
  const prefix = namePrefix;
  const people = candidates[ministry] ?? [];
  const visiblePeople = people.filter((person) => person.display_name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const availableGroups = groups[ministry] ?? [];
  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  useEffect(() => {
    const form = document.querySelector<HTMLFormElement>(`input[name="${prefix}audience_scope"]`)?.form;
    const select = form?.querySelector('select[name="ministry_slug"]') as HTMLSelectElement | null;
    if (!select) return;
    const sync = () => { setMinistry(select.value); setSelected([]); };
    select.addEventListener("change", sync);
    return () => select.removeEventListener("change", sync);
  }, [prefix]);

  return <fieldset className="sm:col-span-2 rounded-2xl border border-slate-200 p-4">
    <legend className="px-1 text-sm font-black">Who can see this item?</legend>
    <select name={`${prefix}audience_scope`} value={scope} onChange={(event) => setScope(event.target.value)} className="mt-2 w-full rounded-xl border p-3">{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    {scope === "study_group" && <label className="mt-3 block text-sm font-bold">Group<select required name={`${prefix}audience_group_id`} defaultValue={initialGroup ?? ""} className="mt-1 w-full rounded-xl border p-3"><option value="">Choose an active group</option>{availableGroups.map((group) => <option key={group.group_id} value={group.group_id}>{group.group_name}</option>)}</select></label>}
    {scope === "assigned_members" && <div className="mt-3"><p className="text-sm text-slate-600">Choose active members of this ministry. Their names stay private to ministry leaders.</p><label className="mt-2 block text-sm font-bold">Find a member<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name" className="mt-1 w-full rounded-xl border p-3" /></label><p className="mt-2 text-xs font-semibold text-slate-600">{selected.length} member{selected.length === 1 ? "" : "s"} selected</p><div className="mt-2 max-h-52 space-y-2 overflow-auto rounded-xl bg-slate-50 p-3">{visiblePeople.map((person) => <label key={person.user_id} className="flex items-center gap-2 text-sm"><input type="checkbox" name={`${prefix}audience_user_ids`} value={person.user_id} checked={selected.includes(person.user_id)} onChange={() => toggle(person.user_id)} />{person.display_name}<span className="text-slate-500">· {person.membership_role}</span></label>)}{!people.length && <p className="text-sm text-slate-500">No active ministry members found.</p>}{people.length > 0 && !visiblePeople.length && <p className="text-sm text-slate-500">No members match that search.</p>}</div></div>}
    <input type="hidden" name={`${prefix}audience_assignment_ids`} value={selected.join(",")} />
    <p className="mt-2 text-xs text-slate-500">Items shared with selected members can be drafts. All other audiences see published items only.</p>
  </fieldset>;
}
