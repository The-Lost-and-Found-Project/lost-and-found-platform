import { createHash } from "node:crypto";
import sharp from "sharp";

export const ARTWORK_UPLOAD_LIMIT = 3 * 1024 * 1024;

export async function boundedArtworkBody(request) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > ARTWORK_UPLOAD_LIMIT)) {
    throw new RangeError("artwork_too_large");
  }
  if (!request.body) throw new TypeError("missing_artwork");
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > ARTWORK_UPLOAD_LIMIT) {
        await reader.cancel().catch(() => {});
        throw new RangeError("artwork_too_large");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (!length) throw new TypeError("missing_artwork");
  return Buffer.concat(chunks, length);
}

export async function normalizeArtwork(bytes, mime) {
  const expected = mime === "image/jpeg" ? "jpeg" : mime === "image/png" ? "png" : null;
  if (!expected || !bytes?.length || bytes.length > ARTWORK_UPLOAD_LIMIT) throw new TypeError("invalid_artwork");
  const image = sharp(bytes, { failOn: "warning", limitInputPixels: 4096 * 4096, animated: false });
  const meta = await image.metadata();
  if (meta.format !== expected || (meta.pages ?? 1) !== 1 ||
      ![meta.width, meta.height].every(n => Number.isSafeInteger(n) && n >= 320 && n <= 4096)) {
    throw new TypeError("invalid_artwork");
  }
  const pipeline = image.rotate().resize({ width: 2160, height: 2160, fit: "inside", withoutEnlargement: true }).toColourspace("srgb");
  const { data, info } = await (expected === "jpeg" ? pipeline.jpeg({quality: 90}) :
    pipeline.png({compressionLevel: 8})).toBuffer({resolveWithObject: true});
  if (data.length > ARTWORK_UPLOAD_LIMIT || Math.min(info.width, info.height) < 320) throw new RangeError("artwork_too_large");
  return { data, bytes: data.length, width: info.width, height: info.height,
    sha256: createHash("sha256").update(data).digest("hex"), mime };
}
