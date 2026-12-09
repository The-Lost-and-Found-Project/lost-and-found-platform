// Date-only calendar grouping uses an explicit timezone, never UTC slicing.
export function outreachDateKey(value, timeZone) {
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  const parts = new Intl.DateTimeFormat("en-US", {timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value));
  const get = type => parts.find(part => part.type === type)?.value;
  return [get("year"),get("month"),get("day")].join("-");
}
export function outreachMonthDays(year, month) {
  if (!Number.isInteger(year)||year<1970||year>9999||!Number.isInteger(month)||month<1||month>12) throw new RangeError("invalid month");
  const first = new Date(Date.UTC(year,month-1,1));
  const count = new Date(Date.UTC(year,month,0)).getUTCDate();
  const prefix = String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-";
  return [...Array(first.getUTCDay()).fill(null), ...Array.from({length:count},(_,i)=>prefix+String(i+1).padStart(2,"0"))];
}
