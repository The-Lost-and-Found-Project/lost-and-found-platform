/** Run the relay check with generated pixels, never with a camera or microphone. */
export const CONNECTION_COPY = {
  idle: "Optional. Checks the connection to the meeting service without turning on your camera or microphone.",
  checking: "Checking the connection…",
  passed: "Connection check passed. Your audio and video are still off.",
  failed: "Could not reach the meeting relay. You can retry, try another network, or join anyway.",
  aborted: "Connection check stopped. You can run it again or join.",
  unavailable: "Connection check isn’t available in this browser. You can still join.",
};

/** @param {{ testNetworkConnectivity?: (track: MediaStreamTrack) => Promise<{ result?: string }>, abortTestNetworkConnectivity?: () => void } | null | undefined} call
 * @param {AbortSignal} signal
 * @returns {Promise<"passed"|"failed"|"aborted"|"unavailable">}
 */
export async function checkPrejoinConnection(call, signal) {
  if (signal.aborted) return "aborted";
  if (!call?.testNetworkConnectivity || typeof document === "undefined") return "unavailable";
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") return "unavailable";

  let light = false;
  const paint = () => {
    light = !light;
    ctx.fillStyle = light ? "#203050" : "#102038";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };
  paint();
  let stream;
  try { stream = canvas.captureStream(4); } catch { return "unavailable"; }
  const track = stream.getVideoTracks()[0];
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    return "unavailable";
  }

  const motion = setInterval(paint, 250);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let deadline;
  /** @type {() => void} */
  let onAbort = () => {};
  const stopDaily = () => {
    try { void Promise.resolve(call.abortTestNetworkConnectivity?.()).catch(() => {}); } catch {}
  };
  try {
    const cancelled = new Promise((resolve) => {
      onAbort = () => { resolve({ result: "aborted" }); stopDaily(); };
      signal.addEventListener("abort", onAbort, { once: true });
      deadline = setTimeout(() => { resolve({ result: "failed" }); stopDaily(); }, 32000);
    });
    if (signal.aborted) return "aborted";
    const status = await Promise.race([call.testNetworkConnectivity(track), cancelled]);
    if (signal.aborted) return "aborted";
    const result = status && typeof status === "object" && "result" in status ? status.result : null;
    return result === "passed" || result === "failed" || result === "aborted" ? result : "unavailable";
  } catch {
    return signal.aborted ? "aborted" : "unavailable";
  } finally {
    signal.removeEventListener("abort", onAbort);
    clearInterval(motion);
    clearTimeout(deadline);
    stream.getTracks().forEach((t) => t.stop());
  }
}
