// Server-side only; callers must not pass publication controls from the URL.
export function approvedLfpPrivacyDate(env = process.env, now = new Date()) {
  const date=env.LFP_APP_PRIVACY_EFFECTIVE_DATE;
  if(env.LFP_APP_PRIVACY_PUBLISHED!=="true" || typeof date!=="string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
  const value=new Date(date+"T00:00:00.000Z");
  if(!Number.isFinite(value.getTime())||value.toISOString().slice(0,10)!==date ||
    date>now.toISOString().slice(0,10))return null;
  return date;
}
