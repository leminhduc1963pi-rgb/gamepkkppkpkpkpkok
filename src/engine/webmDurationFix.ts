/**
 * Lightweight zero-dependency EBML WebM Duration metadata patcher.
 * Ensures MediaRecorder-produced .webm blobs always expose an accurate seekable timeline
 * across browsers, mobile players, YouTube, and TikTok.
 */

const ID_EBML = 0x1a45dfa3;
const ID_SEGMENT = 0x18538067;
const ID_INFO = 0x1549a966;
const ID_TIMECODE_SCALE = 0x2ad7b1;
const ID_DURATION = 0x4489;

function readVintId(bytes: Uint8Array, pos: number): { id: number; len: number } | null {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  if (first === 0) return null;
  let mask = 0x80;
  let len = 1;
  while (len <= 4 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  if (len > 4 || pos + len > bytes.length) return null;
  let id = 0;
  for (let i = 0; i < len; i++) {
    id = id * 256 + bytes[pos + i];
  }
  return { id, len };
}

function readVintSize(bytes: Uint8Array, pos: number): { value: number; len: number; unknown: boolean } | null {
  if (pos >= bytes.length) return null;
  const first = bytes[pos];
  if (first === 0) return null;
  let mask = 0x80;
  let len = 1;
  while (len <= 8 && (first & mask) === 0) {
    mask >>= 1;
    len++;
  }
  if (len > 8 || pos + len > bytes.length) return null;
  let value = first & (mask - 1);
  let allOnes = value === mask - 1;
  for (let i = 1; i < len; i++) {
    const b = bytes[pos + i];
    if (b !== 0xff) allOnes = false;
    value = value * 256 + b;
  }
  return { value, len, unknown: allOnes };
}

function readUint(bytes: Uint8Array, start: number, len: number): number {
  let out = 0;
  for (let i = 0; i < len; i++) {
    out = out * 256 + bytes[start + i];
  }
  return out;
}

function writeFloat64Be(bytes: Uint8Array, offset: number, val: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setFloat64(offset, val, false);
}

function writeFloat32Be(bytes: Uint8Array, offset: number, val: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setFloat32(offset, val, false);
}

/**
 * Patches or injects the EBML Segment -> Info -> Duration element (in timecode scale units).
 * Returns the original blob untouched if the input is not a valid WebM container.
 */
export async function fixWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  if (!blob || blob.size < 64 || !Number.isFinite(durationMs) || durationMs <= 0) {
    return blob;
  }
  if (!blob.type.includes('webm')) {
    return blob;
  }

  try {
    const scanLimit = Math.min(blob.size, 256 * 1024);
    const headBuf = await blob.slice(0, scanLimit).arrayBuffer();
    const bytes = new Uint8Array(headBuf);

    let pos = 0;
    const ebml = readVintId(bytes, pos);
    if (!ebml || ebml.id !== ID_EBML) return blob;
    pos += ebml.len;
    const ebmlSz = readVintSize(bytes, pos);
    if (!ebmlSz) return blob;
    pos += ebmlSz.len + ebmlSz.value;

    const seg = readVintId(bytes, pos);
    if (!seg || seg.id !== ID_SEGMENT) return blob;
    const segIdEnd = pos + seg.len;
    const segSz = readVintSize(bytes, segIdEnd);
    if (!segSz) return blob;
    const segDataStart = segIdEnd + segSz.len;

    // Locate Info element inside Segment header
    let cur = segDataStart;
    let infoStart = -1;
    let infoSizeLen = 0;
    let infoDataStart = -1;
    let infoDataLen = -1;
    let infoUnknownSize = false;

    while (cur < bytes.length - 4) {
      const el = readVintId(bytes, cur);
      if (!el) break;
      const sz = readVintSize(bytes, cur + el.len);
      if (!sz) break;
      const dataStart = cur + el.len + sz.len;
      if (el.id === ID_INFO) {
        infoStart = cur;
        infoSizeLen = sz.len;
        infoDataStart = dataStart;
        infoDataLen = sz.unknown ? bytes.length - dataStart : sz.value;
        infoUnknownSize = sz.unknown;
        break;
      }
      if (sz.unknown) break;
      cur = dataStart + sz.value;
    }

    if (infoStart < 0 || infoDataStart < 0 || infoDataStart >= bytes.length) {
      return blob;
    }

    const infoEnd = Math.min(bytes.length, infoDataStart + infoDataLen);
    let timecodeScaleNs = 1_000_000; // default 1ms per tick
    let durPos = -1;
    let durLen = 0;

    let p = infoDataStart;
    while (p < infoEnd - 2) {
      const el = readVintId(bytes, p);
      if (!el) break;
      const sz = readVintSize(bytes, p + el.len);
      if (!sz) break;
      const ds = p + el.len + sz.len;
      if (ds + sz.value > infoEnd) break;
      if (el.id === ID_TIMECODE_SCALE && sz.value >= 1 && sz.value <= 8) {
        timecodeScaleNs = Math.max(1, readUint(bytes, ds, sz.value));
      } else if (el.id === ID_DURATION && (sz.value === 4 || sz.value === 8)) {
        durPos = ds;
        durLen = sz.value;
      }
      p = ds + sz.value;
    }

    const durationTicks = (durationMs * 1_000_000) / timecodeScaleNs;

    // Fast path: overwrite existing Duration float in-place without rewriting the file
    if (durPos >= 0) {
      if (durLen === 8) writeFloat64Be(bytes, durPos, durationTicks);
      else writeFloat32Be(bytes, durPos, durationTicks);
      const tail = blob.slice(scanLimit);
      return new Blob([bytes, tail], { type: blob.type || 'video/webm' });
    }

    // Inject new Duration element (ID 0x4489 + size 0x88 + 8-byte float64 = 11 bytes) right inside Info
    if (infoUnknownSize) return blob;
    const injectBytes = new Uint8Array(11);
    injectBytes[0] = 0x44;
    injectBytes[1] = 0x89;
    injectBytes[2] = 0x88; // VINT size = 8
    writeFloat64Be(injectBytes, 3, durationTicks);

    // Encode updated Info payload size matching existing size byte length
    const newInfoLen = infoDataLen + injectBytes.length;
    const maxEncodable = Math.pow(2, infoSizeLen * 7) - 2;
    if (newInfoLen > maxEncodable) {
      return blob;
    }

    const patchedHead = new Uint8Array(bytes.length + injectBytes.length);
    patchedHead.set(bytes.subarray(0, infoEnd), 0);
    patchedHead.set(injectBytes, infoEnd);
    patchedHead.set(bytes.subarray(infoEnd), infoEnd + injectBytes.length);

    // Update Info VINT size field
    const sizeOffset = infoStart + 4; // Info ID is 4 bytes (0x1549a966)
    let rem = newInfoLen;
    for (let i = infoSizeLen - 1; i >= 0; i--) {
      patchedHead[sizeOffset + i] = rem & 0xff;
      rem = Math.floor(rem / 256);
    }
    const marker = 1 << (8 - infoSizeLen);
    patchedHead[sizeOffset] |= marker;

    // Also update Segment size field if known (not unknown/0x01ffffffffffffff)
    if (!segSz.unknown) {
      const segNewVal = segSz.value + injectBytes.length;
      const segMax = Math.pow(2, segSz.len * 7) - 2;
      if (segNewVal <= segMax) {
        let sRem = segNewVal;
        for (let i = segSz.len - 1; i >= 0; i--) {
          patchedHead[segIdEnd + i] = sRem & 0xff;
          sRem = Math.floor(sRem / 256);
        }
        const sMarker = 1 << (8 - segSz.len);
        patchedHead[segIdEnd] |= sMarker;
      }
    }

    const tail = blob.slice(scanLimit);
    return new Blob([patchedHead, tail], { type: blob.type || 'video/webm' });
  } catch {
    return blob;
  }
}
