export const MEETING_DEVICE_KEY = "lf-live-device-defaults-v1";
const kinds = {mic:"audioinput", camera:"videoinput", speaker:"audiooutput"};
function clean(value) {
  return typeof value === "string" && value.length <= 512 && value !== "default" ? value : "";
}
export function normalizeDevices(data) {
  return {mic:clean(data?.mic), camera:clean(data?.camera), speaker:clean(data?.speaker)};
}
export function readDeviceDefaults(storage) {
  try { return normalizeDevices(JSON.parse((storage ?? globalThis.localStorage).getItem(MEETING_DEVICE_KEY))); }
  catch { return normalizeDevices(null); }
}
export function saveDeviceDefaults(data, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(MEETING_DEVICE_KEY, JSON.stringify(normalizeDevices(data)));
    return true;
  } catch { return false; }
}
/** Only a known device is applied; never replace a missing saved device with a different named device. */
export function availableDevices(choices, inventory) {
  const prefs = normalizeDevices(choices);
  return Object.fromEntries(Object.entries(kinds).map(([key,kind]) => [
    key, inventory.some(device => device.kind === kind && device.deviceId === prefs[key]) ? prefs[key] : ""
  ]));
}
export function joinDeviceOptions(choices) {
  const {mic,camera} = normalizeDevices(choices);
  return {...(mic ? {audioSource:mic} : {}), ...(camera ? {videoSource:camera} : {})};
}
