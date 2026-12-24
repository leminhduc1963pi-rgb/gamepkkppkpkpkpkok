export type TtsProvider = 'edge' | 'gemini' | 'omnivoice';

export interface TtsVoiceOption {
  id: string;
  label: string;
  provider: TtsProvider;
  lang: 'vi-VN' | 'en-US';
}

export const TTS_VOICE_OPTIONS: TtsVoiceOption[] = [
  { id: 'vi-VN-HoaiMyNeural', label: 'Hoài My · Edge Neural (Nữ VN - Mặc định)', provider: 'edge', lang: 'vi-VN' },
  { id: 'vi-VN-NamMinhNeural', label: 'Nam Minh · Edge Neural (Nam VN)', provider: 'edge', lang: 'vi-VN' },
  { id: 'en-US-AriaNeural', label: 'Aria · Edge Neural (Nữ EN)', provider: 'edge', lang: 'en-US' },
  { id: 'en-US-GuyNeural', label: 'Guy · Edge Neural (Nam EN)', provider: 'edge', lang: 'en-US' },
  { id: 'Kore', label: 'Kore · Gemini 3.8 TTS (Nữ rõ nét)', provider: 'gemini', lang: 'vi-VN' },
  { id: 'Fenrir', label: 'Fenrir · Gemini 3.8 TTS (Nam hùng tráng)', provider: 'gemini', lang: 'vi-VN' },
  { id: 'Puck', label: 'Puck · Gemini 3.8 TTS (Năng động)', provider: 'gemini', lang: 'vi-VN' },
  { id: 'Charon', label: 'Charon · Gemini 3.8 TTS (Trầm uy nghi)', provider: 'gemini', lang: 'vi-VN' },
  { id: 'Zephyr', label: 'Zephyr · Gemini 3.8 TTS (Nhẹ nhàng)', provider: 'gemini', lang: 'vi-VN' },
];

export interface OfflineTtsConfig {
  enabled: boolean;
  provider: TtsProvider;
  voice: string;
  rate: number;
  stylePrompt: string;
  scriptText: string;
  duckingStrength: number;
  voiceGain: number;
  autoFitDuration: boolean;
}

export const DEFAULT_TTS_SCRIPT = [
  '00:00 | KHÔNG THỂ TIN NỔI! Một trăm cao thủ đang lao thẳng vào nhau trong trận đại chiến điên rồ nhất hôm nay!',
  '00:04 | Nhìn kìa anh em ơi! Boss khổng lồ vừa rơi xuống giữa bản đồ, kỹ năng nổ tung khắp bầu trời!',
].join('\n');

export const DEFAULT_OFFLINE_TTS_CONFIG: OfflineTtsConfig = {
  enabled: true,
  provider: 'edge',
  voice: 'vi-VN-NamMinhNeural',
  rate: 1.14,
  stylePrompt: 'Giọng YouTuber Việt Nam kiểu MrBeast cực kỳ năng lượng, hào hứng bùng nổ, nhấn mạnh cảm xúc kinh ngạc như người thật!',
  scriptText: DEFAULT_TTS_SCRIPT,
  duckingStrength: 0.72,
  voiceGain: 0.9,
  autoFitDuration: true,
};

export interface ParsedScriptLine {
  text: string;
  requestedStartSec: number | null;
}

export interface DecodedTtsSegment {
  text: string;
  requestedStartSec: number | null;
  audioBuffer: AudioBuffer;
  byteLength: number;
  providerUsed: string;
  voiceUsed: string;
}

export interface TtsSynthesisResult {
  segments: DecodedTtsSegment[];
  totalSpeechSec: number;
  totalBytes: number;
  providerSummary: string;
}

export interface TtsBackendStatus {
  edgeReady: boolean;
  geminiReady: boolean;
  omniVoiceReady: boolean;
  omniVoiceCustomEndpoint: boolean;
}

export function getDefaultVoiceForProvider(provider: TtsProvider): string {
  if (provider === 'edge') return 'vi-VN-HoaiMyNeural';
  if (provider === 'gemini') return 'Kore';
  return 'Fenrir';
}

export function parseTtsScriptLines(scriptText: string): ParsedScriptLine[] {
  const rawLines = scriptText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 32);

  return rawLines
    .map((line) => {
      // Match "00:04 | text" or "00:04 - text"
      const mmss = /^(\d{1,2}):(\d{2}(?:\.\d+)?)\s*[|\-–]\s*(.+)$/.exec(line);
      if (mmss) {
        const startSec = Math.max(0, Number(mmss[1]) * 60 + Number(mmss[2]));
        return { text: mmss[3].trim(), requestedStartSec: Number.isFinite(startSec) ? startSec : null };
      }
      // Match "3.5s | text" or "3.5 | text"
      const secOnly = /^(\d+(?:\.\d+)?)s?\s*[|\-–]\s*(.+)$/.exec(line);
      if (secOnly) {
        const startSec = Math.max(0, Number(secOnly[1]));
        return { text: secOnly[2].trim(), requestedStartSec: Number.isFinite(startSec) ? startSec : null };
      }
      return { text: line, requestedStartSec: null };
    })
    .filter((l) => l.text.length > 0);
}

export async function fetchTtsBackendStatus(): Promise<TtsBackendStatus> {
  try {
    const res = await fetch('/api/tts/status');
    if (!res.ok) {
      return { edgeReady: true, geminiReady: false, omniVoiceReady: false, omniVoiceCustomEndpoint: false };
    }
    return (await res.json()) as TtsBackendStatus;
  } catch {
    return { edgeReady: true, geminiReady: false, omniVoiceReady: false, omniVoiceCustomEndpoint: false };
  }
}

interface CachedTtsEntry {
  audioBuffer: AudioBuffer;
  byteLength: number;
  providerUsed: string;
  voiceUsed: string;
}

const ttsMemoryCache = new Map<string, CachedTtsEntry>();
const TTS_MEMORY_CACHE_MAX = 120;
const TTS_PERSISTENT_CACHE_NAME = 'omega-tts-offline-v1';

function buildTtsCacheKey(config: OfflineTtsConfig, text: string): string {
  const rateStr = (Number.isFinite(config.rate) ? config.rate : 1.0).toFixed(2);
  const styleStr = config.provider === 'edge' ? '' : (config.stylePrompt || '').trim();
  return `${config.provider}|${config.voice}|${rateStr}|${styleStr}|${text.trim()}`;
}

async function hashCacheKeyToUrl(key: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(key);
      const digest = await crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `https://omega-tts.cache/v1/${hex}`;
    }
  } catch {
    // Fall back to deterministic encoded URI
  }
  return `https://omega-tts.cache/v1/${encodeURIComponent(key).slice(0, 180)}`;
}

export async function synthesizeTtsSegmentsOffline(
  config: OfflineTtsConfig,
  onProgress?: (completed: number, total: number, currentLine: string) => void,
  options?: { maxLines?: number; perLineTimeoutMs?: number; tolerateErrors?: boolean },
): Promise<TtsSynthesisResult> {
  const maxLines = Math.max(1, options?.maxLines ?? 16);
  const perLineTimeoutMs = Math.max(3000, options?.perLineTimeoutMs ?? 12000);
  const tolerateErrors = Boolean(options?.tolerateErrors);
  const lines = parseTtsScriptLines(config.scriptText).slice(0, maxLines);
  if (lines.length === 0) {
    return {
      segments: [],
      totalSpeechSec: 0,
      totalBytes: 0,
      providerSummary: config.provider,
    };
  }

  // OfflineAudioContext decodes MP3/WAV byte arrays purely in RAM without touching speakers
  const decodeCtx = new OfflineAudioContext(2, 48000, 48000);
  const ordered: Array<DecodedTtsSegment | null> = new Array(lines.length).fill(null);
  let completed = 0;
  let totalSpeechSec = 0;
  let totalBytes = 0;
  let providerSummary: string = config.provider;
  let firstError: Error | null = null;

  const rememberTtsCache = (key: string, entry: CachedTtsEntry) => {
    if (ttsMemoryCache.has(key)) {
      ttsMemoryCache.delete(key);
    } else if (ttsMemoryCache.size >= TTS_MEMORY_CACHE_MAX) {
      const oldest = ttsMemoryCache.keys().next().value;
      if (oldest) ttsMemoryCache.delete(oldest);
    }
    ttsMemoryCache.set(key, entry);
  };

  const fetchOne = async (idx: number) => {
    const item = lines[idx];
    const cacheKey = buildTtsCacheKey(config, item.text);
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? window.setTimeout(() => ctrl.abort(), perLineTimeoutMs) : null;
    try {
      // 1. Instant RAM cache hit (0ms)
      const memHit = ttsMemoryCache.get(cacheKey);
      if (memHit) {
        rememberTtsCache(cacheKey, memHit);
        providerSummary = memHit.providerUsed;
        totalBytes += memHit.byteLength;
        totalSpeechSec += memHit.audioBuffer.duration;
        ordered[idx] = {
          text: item.text,
          requestedStartSec: item.requestedStartSec,
          audioBuffer: memHit.audioBuffer,
          byteLength: memHit.byteLength,
          providerUsed: `${memHit.providerUsed} (cache)`,
          voiceUsed: memHit.voiceUsed,
        };
        return;
      }

      // 2. Persistent browser CacheStorage hit (0ms network, local decode)
      const cacheUrl = await hashCacheKeyToUrl(cacheKey);
      if (typeof caches !== 'undefined') {
        try {
          const store = await caches.open(TTS_PERSISTENT_CACHE_NAME);
          const stored = await store.match(cacheUrl);
          if (stored && stored.ok) {
            const arr = await stored.arrayBuffer();
            if (arr.byteLength > 0) {
              const audioBuffer = await decodeCtx.decodeAudioData(arr.slice(0));
              const providerUsed = stored.headers.get('X-TTS-Provider') || config.provider;
              const voiceUsed = stored.headers.get('X-TTS-Voice') || config.voice;
              rememberTtsCache(cacheKey, { audioBuffer, byteLength: arr.byteLength, providerUsed, voiceUsed });
              providerSummary = providerUsed;
              totalBytes += arr.byteLength;
              totalSpeechSec += audioBuffer.duration;
              ordered[idx] = {
                text: item.text,
                requestedStartSec: item.requestedStartSec,
                audioBuffer,
                byteLength: arr.byteLength,
                providerUsed: `${providerUsed} (disk-cache)`,
                voiceUsed,
              };
              return;
            }
          }
        } catch {
          // Ignore CacheStorage read errors and fall through to /api/tts
        }
      }

      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl?.signal,
        body: JSON.stringify({
          text: item.text,
          provider: config.provider,
          voice: config.voice,
          rate: config.rate,
          style: config.stylePrompt,
        }),
      });

      if (!response.ok) {
        let errMsg = `HTTP ${response.status}`;
        try {
          const j = (await response.json()) as { error?: string };
          if (j?.error) errMsg = j.error;
        } catch {
          // Ignore parse error
        }
        throw new Error(errMsg);
      }

      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength === 0) {
        throw new Error('Dịch vụ TTS trả về dữ liệu âm thanh rỗng.');
      }

      const providerUsed = response.headers.get('X-TTS-Provider') || config.provider;
      const voiceUsed = response.headers.get('X-TTS-Voice') || config.voice;

      if (typeof caches !== 'undefined') {
        caches
          .open(TTS_PERSISTENT_CACHE_NAME)
          .then((store) =>
            store.put(
              cacheUrl,
              new Response(arrayBuf.slice(0), {
                headers: {
                  'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
                  'X-TTS-Provider': providerUsed,
                  'X-TTS-Voice': voiceUsed,
                },
              }),
            ),
          )
          .catch(() => {});
      }

      const audioBuffer = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
      rememberTtsCache(cacheKey, { audioBuffer, byteLength: arrayBuf.byteLength, providerUsed, voiceUsed });

      providerSummary = providerUsed;
      totalBytes += arrayBuf.byteLength;
      totalSpeechSec += audioBuffer.duration;

      ordered[idx] = {
        text: item.text,
        requestedStartSec: item.requestedStartSec,
        audioBuffer,
        byteLength: arrayBuf.byteLength,
        providerUsed,
        voiceUsed,
      };
    } catch (err) {
      if (!firstError) {
        firstError = err instanceof Error ? err : new Error(String(err));
      }
      if (!tolerateErrors) {
        throw firstError;
      }
    } finally {
      if (timer !== null) window.clearTimeout(timer);
      completed += 1;
      onProgress?.(completed, lines.length, item.text);
    }
  };

  onProgress?.(0, lines.length, lines[0].text);
  const concurrency = Math.min(5, lines.length);
  let nextIdx = 0;
  const workers: Array<Promise<void>> = [];
  for (let w = 0; w < concurrency; w++) {
    workers.push(
      (async () => {
        while (nextIdx < lines.length) {
          const cur = nextIdx++;
          await fetchOne(cur);
        }
      })(),
    );
  }
  await Promise.all(workers);

  const segments = ordered.filter((s): s is DecodedTtsSegment => s !== null);
  if (segments.length === 0 && firstError && !tolerateErrors) {
    throw firstError;
  }

  onProgress?.(lines.length, lines.length, 'Hoàn tất giải mã giọng đọc');
  return {
    segments,
    totalSpeechSec,
    totalBytes,
    providerSummary,
  };
}

interface PlacedSegment {
  seg: DecodedTtsSegment;
  startSec: number;
  endSec: number;
  playbackRate: number;
}

export function scheduleTtsWithAutoDucking(
  offlineCtx: OfflineAudioContext,
  durationSec: number,
  musicBus: GainNode | null,
  sfxBus: GainNode | null,
  voiceBus: GainNode,
  segments: DecodedTtsSegment[],
  config: OfflineTtsConfig,
  windowStartSec = 0,
  windowDurSec = durationSec,
): { placedCount: number } {
  if (segments.length === 0 || durationSec <= 0.1 || windowDurSec <= 0.02) return { placedCount: 0 };

  const placed: PlacedSegment[] = [];
  let cursor = 0.25;

  // Initial sequential/timestamp placement across full clip timeline
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const desiredStart = seg.requestedStartSec !== null ? Math.max(0.05, seg.requestedStartSec) : cursor;
    if (desiredStart >= durationSec - 0.12) continue;

    const rawDur = seg.audioBuffer.duration;
    let playbackRate = 1.0;
    let effectiveDur = rawDur;

    // Fit cleanly inside remaining video duration if autoFitDuration is enabled
    const remaining = Math.max(0.2, durationSec - 0.08 - desiredStart);
    if (config.autoFitDuration && rawDur > remaining) {
      const ratio = rawDur / remaining;
      playbackRate = Math.min(1.28, Math.max(1.0, ratio));
      effectiveDur = Math.min(remaining, rawDur / playbackRate);
    } else {
      effectiveDur = Math.min(remaining, rawDur);
    }

    const endSec = Math.min(durationSec - 0.02, desiredStart + effectiveDur);
    placed.push({
      seg,
      startSec: desiredStart,
      endSec,
      playbackRate,
    });
    cursor = endSec + 0.26;
  }

  if (placed.length === 0) return { placedCount: 0 };

  const winEndSec = windowStartSec + windowDurSec;
  let localPlacedCount = 0;

  // Schedule each decoded AudioBuffer slice overlapping [windowStartSec, winEndSec]
  for (let i = 0; i < placed.length; i++) {
    const p = placed[i];
    const buf = p.seg.audioBuffer;
    if (!buf || !Number.isFinite(buf.duration) || buf.duration <= 0.02) continue;
    const overlapStart = Math.max(p.startSec, windowStartSec);
    const overlapEnd = Math.min(p.endSec, winEndSec);
    if (overlapEnd - overlapStart <= 0.015) continue;

    const safeRate = Number.isFinite(p.playbackRate) ? Math.max(0.5, Math.min(1.5, p.playbackRate)) : 1.0;
    const localStart = Math.max(0, Math.min(windowDurSec - 0.01, overlapStart - windowStartSec));
    const localEnd = Math.max(localStart + 0.01, Math.min(windowDurSec, overlapEnd - windowStartSec));
    const audioOffset = Math.max(0, Math.min(buf.duration - 0.015, (overlapStart - p.startSec) * safeRate));
    const maxPlaySrcDur = buf.duration - audioOffset;
    if (maxPlaySrcDur <= 0.01) continue;
    const audioPlayDur = Math.min(maxPlaySrcDur, Math.max(0.01, (overlapEnd - overlapStart) * safeRate));

    localPlacedCount++;
    const src = offlineCtx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(safeRate, localStart);

    const lineGain = offlineCtx.createGain();
    lineGain.gain.setValueAtTime(1.0, localStart);
    // Clean tail fade only at true end of the speech segment
    if (overlapEnd >= p.endSec - 0.01 && localEnd - localStart > 0.08) {
      const fadeStart = Math.max(localStart, localEnd - 0.04);
      lineGain.gain.setValueAtTime(1.0, fadeStart);
      lineGain.gain.linearRampToValueAtTime(0.001, Math.max(fadeStart + 0.005, localEnd));
    }

    src.connect(lineGain).connect(voiceBus);
    src.start(localStart, audioOffset, audioPlayDur);
  }

  // Merge adjacent/overlapping speech intervals to avoid pumping ducking curves
  const intervals = placed
    .map((p) => ({ start: Math.max(0, p.startSec - 0.08), end: Math.min(durationSec, p.endSec + 0.22) }))
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const iv of intervals) {
    const last = merged[merged.length - 1];
    if (!last || iv.start > last.end + 0.08) {
      merged.push({ ...iv });
    } else {
      last.end = Math.max(last.end, iv.end);
    }
  }

  const duckStrength = Math.max(0.2, Math.min(0.92, Number.isFinite(config.duckingStrength) ? config.duckingStrength : 0.72));
  const musicDuckGain = Math.max(0.08, 1 - duckStrength);
  const sfxDuckGain = Math.max(0.35, 1 - duckStrength * 0.45);

  const scheduleDuckBus = (bus: GainNode, duckGain: number, padIn: number, rampIn: number, padOut: number, rampOut: number) => {
    bus.gain.setValueAtTime(1.0, 0);
    let lastT = 0;
    for (const w of merged) {
      if (w.end < windowStartSec - 0.2 || w.start > winEndSec + 0.2) continue;
      const ws = w.start - windowStartSec;
      const we = w.end - windowStartSec;
      if (ws < 0 && we > 0) {
        bus.gain.setValueAtTime(duckGain, 0);
      }
      const rampInStart = Math.max(lastT, Math.min(windowDurSec, ws - padIn));
      const holdStart = Math.max(rampInStart, Math.min(windowDurSec, ws + rampIn));
      const holdEnd = Math.max(holdStart, Math.min(windowDurSec, we - padOut));
      const restoreEnd = Math.max(holdEnd, Math.min(windowDurSec, we + rampOut));

      if (ws >= 0 && rampInStart < windowDurSec) {
        bus.gain.setValueAtTime(1.0, rampInStart);
        if (holdStart > rampInStart) {
          bus.gain.linearRampToValueAtTime(duckGain, holdStart);
        } else {
          bus.gain.setValueAtTime(duckGain, holdStart);
        }
      }
      bus.gain.setValueAtTime(duckGain, holdEnd);
      if (we <= windowDurSec) {
        if (restoreEnd > holdEnd) {
          bus.gain.linearRampToValueAtTime(1.0, restoreEnd);
        } else {
          bus.gain.setValueAtTime(1.0, restoreEnd);
        }
        lastT = restoreEnd;
      } else {
        lastT = holdEnd;
      }
    }
  };

  if (musicBus) {
    scheduleDuckBus(musicBus, musicDuckGain, 0.05, 0.07, 0.16, 0.14);
  }

  if (sfxBus) {
    scheduleDuckBus(sfxBus, sfxDuckGain, 0.04, 0.06, 0.12, 0.12);
  }

  return { placedCount: localPlacedCount };
}

export async function previewDecodedSegmentsInSpeaker(segments: DecodedTtsSegment[]): Promise<void> {
  if (segments.length === 0 || typeof AudioContext === 'undefined') return;
  const ctx = new AudioContext();
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    let cursor = ctx.currentTime + 0.04;
    for (const seg of segments) {
      const src = ctx.createBufferSource();
      src.buffer = seg.audioBuffer;
      src.connect(ctx.destination);
      src.start(cursor);
      cursor += seg.audioBuffer.duration + 0.25;
    }
  } catch {
    // Preview is user-initiated; ignore transient audio device errors
  }
}
