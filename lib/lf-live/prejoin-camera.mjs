/** @param {MediaStream | null | undefined} stream */
export function stopLocalCameraPreview(stream) {
  stream?.getTracks().forEach(track => track.stop());
}

/** @param {Pick<MediaDevices,"getUserMedia"> | undefined} mediaDevices
 * @param {string} cameraId
 * @param {AbortSignal} signal
 * @returns {Promise<MediaStream|null>}
 */
export async function openLocalCameraPreview(mediaDevices, cameraId, signal) {
  if (signal.aborted) return null;
  if (!mediaDevices?.getUserMedia) throw new Error("Camera preview is unavailable");
  const stream = await mediaDevices.getUserMedia({
    audio: false,
    video: cameraId ? {deviceId: {exact: cameraId}} : true,
  });
  if (signal.aborted) { stopLocalCameraPreview(stream); return null; }
  return stream;
}
