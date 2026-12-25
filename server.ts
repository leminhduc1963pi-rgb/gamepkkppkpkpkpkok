import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { GoogleGenAI } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { registerPortalRoutes } from './serverPortal.ts';
import { registerMultiplayerServer } from './serverMultiplayer.ts';
import { registerEconomyRoutes } from './serverEconomy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Module-scope Gemini Audio AI client (v1beta required for gemini-3.8-flash-*-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 12000,
    retryOptions: {
      attempts: 1,
    },
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const EDGE_VOICES: Record<string, { voice: string; label: string }> = {
  'vi-VN-HoaiMyNeural': { voice: 'vi-VN-HoaiMyNeural', label: 'Hoài My (Nữ VN)' },
  'vi-VN-NamMinhNeural': { voice: 'vi-VN-NamMinhNeural', label: 'Nam Minh (Nam VN)' },
  'en-US-AriaNeural': { voice: 'en-US-AriaNeural', label: 'Aria (Nữ EN)' },
  'en-US-GuyNeural': { voice: 'en-US-GuyNeural', label: 'Guy (Nam EN)' },
};

const GEMINI_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
const GEMINI_FEMALE_VOICES = new Set(['Kore', 'Zephyr']);

// Track per-model Gemini TTS cooldown timestamps so we never hammer a rate-limited model
const geminiTtsCooldownUntil = new Map<string, number>();

// Bounded in-memory LRU cache + persistent disk cache for synthesized TTS clips
const TTS_CACHE_MAX = 256;
const ttsDiskCacheDir = path.resolve(__dirname, '.tts_cache');
try {
  fs.mkdirSync(ttsDiskCacheDir, { recursive: true });
} catch {
  // Ignore if read-only fs
}

const ttsAudioCache = new Map<
  string,
  { buffer: Buffer; mimeType: string; providerLabel: string; voiceLabel: string }
>();
const inFlightTtsRequests = new Map<
  string,
  Promise<{ buffer: Buffer; mimeType: string; providerLabel: string; voiceLabel: string }>
>();

function diskCachePaths(key: string) {
  const hash = crypto.createHash('sha256').update(key).digest('hex');
  return {
    meta: path.join(ttsDiskCacheDir, `${hash}.json`),
    bin: path.join(ttsDiskCacheDir, `${hash}.bin`),
  };
}

function getCachedTts(key: string) {
  const entry = ttsAudioCache.get(key);
  if (entry) {
    ttsAudioCache.delete(key);
    ttsAudioCache.set(key, entry);
    return entry;
  }
  try {
    const p = diskCachePaths(key);
    if (fs.existsSync(p.meta) && fs.existsSync(p.bin)) {
      const meta = JSON.parse(fs.readFileSync(p.meta, 'utf8')) as {
        mimeType: string;
        providerLabel: string;
        voiceLabel: string;
      };
      const buffer = fs.readFileSync(p.bin);
      if (buffer.length > 256) {
        const loaded = {
          buffer,
          mimeType: meta.mimeType || 'audio/wav',
          providerLabel: meta.providerLabel || 'cached',
          voiceLabel: meta.voiceLabel || 'default',
        };
        ttsAudioCache.set(key, loaded);
        return loaded;
      }
    }
  } catch {
    // Ignore disk cache read errors
  }
  return null;
}

function setCachedTts(
  key: string,
  entry: { buffer: Buffer; mimeType: string; providerLabel: string; voiceLabel: string },
  persistToDisk = true,
) {
  if (ttsAudioCache.has(key)) ttsAudioCache.delete(key);
  ttsAudioCache.set(key, entry);
  if (ttsAudioCache.size > TTS_CACHE_MAX) {
    const oldest = ttsAudioCache.keys().next().value;
    if (oldest) ttsAudioCache.delete(oldest);
  }
  if (!persistToDisk) return;
  try {
    const p = diskCachePaths(key);
    fs.writeFileSync(p.bin, entry.buffer);
    fs.writeFileSync(
      p.meta,
      JSON.stringify({
        mimeType: entry.mimeType,
        providerLabel: entry.providerLabel,
        voiceLabel: entry.voiceLabel,
      }),
    );
  } catch {
    // Ignore disk cache write errors
  }
}

function extractCleanErrorMessage(err: unknown): string {
  if (!err) return 'Unknown error';
  if (err instanceof Error) return err.message || err.name;
  const obj = err as { message?: string; body?: string; status?: number; code?: string | number };
  if (typeof obj.message === 'string' && obj.message.trim()) return obj.message.trim();
  if (typeof obj.status === 'number') return `HTTP ${obj.status}`;
  if (obj.code !== undefined) return String(obj.code);
  return 'Upstream service error';
}

class GeminiRateLimitError extends Error {
  public readonly retryAfterMs: number;
  constructor(message: string, retryAfterMs: number) {
    super(message);
    this.name = 'GeminiRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

function isGeminiTtsRateLimited(modelId = 'gemini-3.8-flash-lite-tts'): boolean {
  const until = geminiTtsCooldownUntil.get(modelId) ?? 0;
  return Date.now() < until;
}

function parseRetryDelayMs(message: string): number {
  const hmsMatch = /retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/i.exec(message);
  if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
    const hours = Number(hmsMatch[1] || 0);
    const mins = Number(hmsMatch[2] || 0);
    const secs = Number(hmsMatch[3] || 0);
    const totalMs = (hours * 3600 + mins * 60 + secs) * 1000;
    if (Number.isFinite(totalMs) && totalMs > 0) {
      return Math.min(24 * 3600 * 1000, Math.max(60 * 1000, Math.ceil(totalMs)));
    }
  }
  return 15 * 60 * 1000;
}

function isRateLimitError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof GeminiRateLimitError) return true;
  const anyErr = err as { status?: number; code?: string | number; name?: string; message?: string; body?: string };
  if (anyErr.status === 429 || anyErr.code === 429 || anyErr.code === 'too_many_requests') return true;
  if (anyErr.name === 'RateLimitError') return true;
  const hay = `${anyErr.message || ''} ${anyErr.body || ''}`.toLowerCase();
  return hay.includes('429') || hay.includes('rate limit') || hay.includes('too_many_requests') || hay.includes('resource_exhausted');
}

function mapGeminiVoiceToEdge(voice: string, language = 'vi-VN'): string {
  const isFemale = GEMINI_FEMALE_VOICES.has(voice);
  if (language.toLowerCase().startsWith('en')) {
    return isFemale ? 'en-US-AriaNeural' : 'en-US-GuyNeural';
  }
  return isFemale ? 'vi-VN-HoaiMyNeural' : 'vi-VN-NamMinhNeural';
}

function escapeXmlForSsml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipKind = net.isIP(lower);
  if (ipKind === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  }
  if (ipKind === 6) {
    if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

function validateExternalServiceUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsupported URL scheme');
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error('Blocked internal or loopback host');
  }
  return parsed;
}

// Serialize Edge TTS WebSocket sessions + brief cooldown if Microsoft throttles cloud IP handshakes
let edgeQueueTail: Promise<void> = Promise.resolve();
let edgeLastCallEndAt = 0;
let edgeCooldownUntil = 0;

function enqueueEdgeTts<T>(task: () => Promise<T>): Promise<T> {
  const next = edgeQueueTail.then(async () => {
    const gapWait = Math.max(0, 380 - (Date.now() - edgeLastCallEndAt));
    if (gapWait > 0) {
      await new Promise((r) => setTimeout(r, gapWait));
    }
    try {
      return await task();
    } finally {
      edgeLastCallEndAt = Date.now();
    }
  });
  edgeQueueTail = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function attemptEdgeTtsOnce(
  text: string,
  resolved: string,
  rate: number,
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 8000,
    synthesisTimeoutMs: 14000,
  });

  // Clean punctuation & escape XML — use MsEdgeTTS's built-in SSML template (pitch="+0Hz", volume="100")
  // because custom pitch strings like "+0%" or "volume=default" cause Edge WebSocket to close with no turn.end.
  const phrasedText = text
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  const safeNumericRate = Number(Math.max(0.9, Math.min(1.16, rate)).toFixed(2));

  try {
    await tts.setMetadata(resolved, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXmlForSsml(phrasedText), {
      rate: safeNumericRate,
    });

    const audioBuffer = await new Promise<Buffer>((resolve, reject) => {
      const chunks: Buffer[] = [];
      let settled = false;
      const doneResolve = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        resolve(Buffer.concat(chunks));
      };
      const doneReject = (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        reject(err);
      };

      const timeout = setTimeout(() => {
        doneReject(new Error('Edge Neural TTS timed out'));
      }, 15000);

      audioStream.on('data', (chunk: Buffer) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      audioStream.on('end', doneResolve);
      audioStream.on('close', doneResolve);
      audioStream.on('error', doneReject);
    });

    if (audioBuffer.length === 0) {
      throw new Error('Edge Neural TTS returned empty audio stream');
    }
    return audioBuffer;
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore socket close error
    }
  }
}

function splitTextForHttpTts(input: string, maxLen = 175): string[] {
  const cleaned = input.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks: string[] = [];
  let rest = cleaned;
  while (rest.length > maxLen) {
    let splitAt = -1;
    for (let i = maxLen; i >= Math.floor(maxLen * 0.45); i--) {
      if (/[.!?,;:\n]/.test(rest[i])) {
        splitAt = i + 1;
        break;
      }
    }
    if (splitAt < 0) {
      splitAt = rest.lastIndexOf(' ', maxLen);
    }
    if (splitAt <= 0) splitAt = maxLen;
    chunks.push(rest.slice(0, splitAt).trim());
    rest = rest.slice(splitAt).trim();
  }
  if (rest) chunks.push(rest);
  return chunks.filter(Boolean);
}

async function synthesizeGoogleTranslateTts(
  text: string,
  lang = 'vi-VN',
): Promise<{ buffer: Buffer; mimeType: string; providerLabel: string; voiceLabel: string }> {
  const tl = lang.toLowerCase().startsWith('en') ? 'en' : 'vi';
  const parts = splitTextForHttpTts(text, 175);
  if (parts.length === 0) {
    throw new Error('Empty TTS text');
  }

  const buffers: Buffer[] = [];
  for (const part of parts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${tl}&client=tw-ob&q=${encodeURIComponent(part)}`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Referer: 'https://translate.google.com/',
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP TTS fallback status ${res.status}`);
      }
      const arr = await res.arrayBuffer();
      if (arr.byteLength < 64) {
        throw new Error('HTTP TTS fallback returned empty audio');
      }
      buffers.push(Buffer.from(arr));
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    buffer: Buffer.concat(buffers),
    mimeType: 'audio/mpeg',
    providerLabel: 'vi-tts-fallback',
    voiceLabel: tl === 'en' ? 'en-Standard' : 'vi-VN-Standard',
  };
}

function stripVocalTagsForEdge(input: string): string {
  return input
    .replace(/<(breath|laugh|gasp|chuckle|sigh|shout)>/gi, '')
    .replace(/\|[a-zA-Z\s]{1,12}\|/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function resolveProsodyForEdge(
  rate: number,
  pitchPct: number,
  style: string,
  emotion: string,
): { rate: number; pitchPct: number; volumeHint: 'default' | 'loud' | 'x-loud' } {
  const s = `${style} ${emotion}`.toLowerCase();
  // Keep Edge Neural prosody subtle so voices sound natural & human, NEVER chipmunk/robotic
  let outRate = rate;
  let outPitch = pitchPct;

  if (s.includes('mrbeast') || s.includes('hype') || s.includes('excited') || s.includes('năng lượng')) {
    outRate = Math.min(1.12, Math.max(1.06, outRate));
    outPitch = Math.max(-2, Math.min(2, outPitch));
  } else if (s.includes('boss')) {
    outRate = Math.min(1.04, Math.max(0.94, outRate));
    outPitch = Math.max(-7, Math.min(-3, outPitch));
  } else if (s.includes('rage') || s.includes('anger') || s.includes('hatred')) {
    outRate = Math.min(1.11, Math.max(1.04, outRate));
    outPitch = Math.max(-2, Math.min(2, outPitch));
  } else if (s.includes('epic') || s.includes('sử thi')) {
    outRate = Math.min(1.02, Math.max(0.94, outRate));
    outPitch = Math.max(-5, Math.min(-1, outPitch));
  } else {
    outRate = Math.min(1.1, Math.max(0.96, outRate));
    outPitch = Math.max(-4, Math.min(2, outPitch));
  }

  return {
    rate: Math.max(0.92, Math.min(1.14, outRate)),
    pitchPct: Math.max(-7, Math.min(3, Math.round(outPitch))),
    volumeHint: 'default',
  };
}

async function synthesizeEdgeTts(
  text: string,
  voice: string,
  rate: number,
  pitchPct = 0,
  style = '',
  emotion = '',
): Promise<{ buffer: Buffer; mimeType: string; providerLabel: string; voiceLabel: string; persistCache?: boolean }> {
  const cleanText = stripVocalTagsForEdge(text) || text;
  const resolved = EDGE_VOICES[voice] ? EDGE_VOICES[voice].voice : 'vi-VN-HoaiMyNeural';
  const prosody = resolveProsodyForEdge(rate, pitchPct, style, emotion);
  const lang = resolved.startsWith('en-') ? 'en-US' : 'vi-VN';
  let lastErr: unknown = null;

  if (Date.now() >= edgeCooldownUntil) {
    try {
      const buffer = await enqueueEdgeTts(async () => {
        try {
          return await attemptEdgeTtsOnce(cleanText, resolved, prosody.rate);
        } catch {
          // Single spaced retry on transient Edge socket reset
          await new Promise((r) => setTimeout(r, 900));
          return await attemptEdgeTtsOnce(cleanText, resolved, prosody.rate);
        }
      });
      return {
        buffer,
        mimeType: 'audio/mpeg',
        providerLabel: 'edge-neural',
        voiceLabel: resolved,
        persistCache: true,
      };
    } catch (err) {
      lastErr = err;
      // Brief 12s Edge cooldown so rapid game commentary won't hammer a throttled WebSocket
      edgeCooldownUntil = Date.now() + 12_000;
    }
  }

  // Fallback tier 1: Gemini 3.8 Lite TTS if API key is configured & not cooling down from 429
  const fallbackModel = 'gemini-3.8-flash-lite-tts';
  if (process.env.GEMINI_API_KEY && !isGeminiTtsRateLimited(fallbackModel)) {
    try {
      const mappedGeminiVoice =
        resolved === 'vi-VN-NamMinhNeural' || resolved === 'en-US-GuyNeural' ? 'Fenrir' : 'Kore';
      const wavBuffer = await synthesizeGeminiTts(
        text,
        mappedGeminiVoice,
        'Tự nhiên, truyền cảm, phát âm tiếng Việt chuẩn',
        false,
        lang,
      );
      return {
        buffer: wavBuffer,
        mimeType: 'audio/wav',
        providerLabel: 'edge-neural (Gemini 3.8 backup)',
        voiceLabel: `${resolved}->${mappedGeminiVoice}`,
        persistCache: true,
      };
    } catch (geminiErr) {
      if (!isRateLimitError(geminiErr)) {
        lastErr = geminiErr;
      }
    }
  }

  // Fallback tier 2: Reliable HTTP chunked TTS so browser/export never stalls or fails on 502
  try {
    const httpRes = await synthesizeGoogleTranslateTts(cleanText, lang);
    return {
      ...httpRes,
      persistCache: false,
    };
  } catch (httpErr) {
    lastErr = lastErr || httpErr;
  }

  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

async function synthesizeGeminiTts(
  text: string,
  voice: string,
  style: string,
  useVoiceDesignModel: boolean,
  language = 'vi-VN',
): Promise<Buffer> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  const safeVoice = GEMINI_VOICES.has(voice) ? voice : 'Kore';
  const safeLang = language === 'en-US' ? 'en-US' : 'vi-VN';
  const modelId = useVoiceDesignModel ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

  if (isGeminiTtsRateLimited(modelId)) {
    const remainingMs = Math.max(1000, (geminiTtsCooldownUntil.get(modelId) ?? Date.now()) - Date.now());
    throw new GeminiRateLimitError(
      `Gemini TTS model ${modelId} is cooling down after reaching its rate limit.`,
      remainingMs,
    );
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: modelId,
      input: [
        {
          type: 'text',
          text,
          annotations: style
            ? [
                {
                  type: 'speech_metadata',
                  style,
                },
              ]
            : undefined,
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: safeLang,
            voice: safeVoice,
          },
        ],
      },
        store: false,
      },
      {
        timeout_ms: 12000,
        retries: { strategy: 'none' },
      },
    );

    const audioData = interaction.output_audio?.data;
    if (!audioData) {
      throw new Error('Gemini TTS did not return audio data');
    }
    return Buffer.from(audioData, 'base64');
  } catch (err) {
    if (isRateLimitError(err)) {
      const msg = err instanceof Error ? err.message : String(err);
      const retryMs = parseRetryDelayMs(msg);
      geminiTtsCooldownUntil.set(modelId, Date.now() + retryMs);
      console.warn(
        `[TTS] ${modelId} rate-limited (429). Cooling down for ~${Math.round(retryMs / 60000)}m and routing to Edge Neural fallback.`,
      );
      throw new GeminiRateLimitError(msg, retryMs);
    }
    throw err;
  }
}

async function synthesizeOmniVoiceTts(
  text: string,
  voice: string,
  rate: number,
  style: string,
  language = 'vi-VN',
): Promise<{ buffer: Buffer; mimeType: string; actualBackend: string }> {
  const endpoint = process.env.OMNIVOICE_API_URL?.trim();
  if (endpoint) {
    const validatedUrl = validateExternalServiceUrl(endpoint);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (process.env.OMNIVOICE_API_KEY) {
        headers.Authorization = `Bearer ${process.env.OMNIVOICE_API_KEY}`;
      }
      const res = await fetch(validatedUrl.toString(), {
        method: 'POST',
        headers,
        body: JSON.stringify({ text, voice, rate, style, language, format: 'wav' }),
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`OmniVoice endpoint returned HTTP ${res.status}`);
      }
      const arr = await res.arrayBuffer();
      const ct = res.headers.get('content-type') || 'audio/wav';
      return {
        buffer: Buffer.from(arr),
        mimeType: ct.includes('mpeg') ? 'audio/mpeg' : 'audio/wav',
        actualBackend: 'omnivoice-remote',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // Flagship Gemini 3.8 Flash TTS (Voice Design, human prosody, breath/laugh/gasp bursts)
  const designVoice = GEMINI_VOICES.has(voice) ? voice : 'Puck';
  const designStyle =
    style ||
    'Giọng nam YouTuber Việt Nam trẻ trung phong cách MrBeast bản tiếng Việt: cực kỳ tự nhiên như người thật, giàu cảm xúc, nhấn nhá sống động, có nhịp thở tự nhiên, không đọc đều như robot.';
  const wavBuf = await synthesizeGeminiTts(text, designVoice, designStyle, true, language);
  return {
    buffer: wavBuf,
    mimeType: 'audio/wav',
    actualBackend: 'gemini-3.8-flash-tts',
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers (no X-Frame-Options so iframe preview remains functional)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Zero-dependency Gzip compression for /api/* JSON payloads > 1KB
  app.use('/api', (req, res, next) => {
    const acceptEnc = String(req.headers['accept-encoding'] || '');
    if (!acceptEnc.includes('gzip')) {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      try {
        const jsonStr = JSON.stringify(body);
        if (jsonStr && Buffer.byteLength(jsonStr, 'utf8') > 1024) {
          const gz = zlib.gzipSync(Buffer.from(jsonStr, 'utf8'), { level: 6 });
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Content-Length', String(gz.byteLength));
          return res.send(gz);
        }
      } catch {
        // Fallback to standard JSON response
      }
      return origJson(body);
    }) as typeof res.json;
    next();
  });

  app.use(express.json({ limit: '160kb' }));

  // Serve generated & verified CC0 audio library directly from /AUDIO
  const audioDir = path.resolve(__dirname, 'AUDIO');
  if (fs.existsSync(audioDir)) {
    app.use(
      '/AUDIO',
      express.static(audioDir, {
        maxAge: isProduction ? '7d' : '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.ogg')) res.setHeader('Content-Type', 'audio/ogg');
          else if (filePath.endsWith('.wav')) res.setHeader('Content-Type', 'audio/wav');
          else if (filePath.endsWith('.json')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
        },
      }),
    );
  }

  // Serve 21,500+ Battle Voice Dialogue Library from /DIALOGUE
  const dialogueDir = path.resolve(__dirname, 'DIALOGUE');
  const overridesPath = path.join(dialogueDir, 'user_overrides.json');
  if (fs.existsSync(dialogueDir)) {
    app.use(
      '/DIALOGUE',
      express.static(dialogueDir, {
        maxAge: '10m',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.json')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
        },
      }),
    );
  }

  interface DialogueLineRecord {
    id: string;
    text: string;
    language: 'vi' | 'en';
    voiceId: string;
    gender: 'male' | 'female';
    personality: string;
    triggerEvent: string;
    category: string;
    emotion: string;
    profanityLevel: number;
    urgency: number;
    priority: number;
    cooldownSec: number;
    subtitle: string;
    contextTags?: string[];
    variationGroup?: string;
    isCustom?: boolean;
  }

  interface DialogueOverrides {
    added: DialogueLineRecord[];
    edited: Record<string, Partial<DialogueLineRecord>>;
    deleted: string[];
  }

  const readOverrides = (): DialogueOverrides => {
    try {
      if (fs.existsSync(overridesPath)) {
        const parsed = JSON.parse(fs.readFileSync(overridesPath, 'utf8')) as Partial<DialogueOverrides>;
        return {
          added: Array.isArray(parsed.added) ? parsed.added : [],
          edited: parsed.edited && typeof parsed.edited === 'object' ? parsed.edited : {},
          deleted: Array.isArray(parsed.deleted) ? parsed.deleted : [],
        };
      }
    } catch {
      // Ignore corrupt override file and start clean
    }
    return { added: [], edited: {}, deleted: [] };
  };

  const writeOverrides = (ov: DialogueOverrides) => {
    fs.mkdirSync(dialogueDir, { recursive: true });
    fs.writeFileSync(overridesPath, JSON.stringify(ov, null, 2), 'utf8');
  };

  let cachedAllDialogue: DialogueLineRecord[] | null = null;
  const loadBaseDialogue = (): DialogueLineRecord[] => {
    if (cachedAllDialogue) return cachedAllDialogue;
    const all: DialogueLineRecord[] = [];
    for (const subDir of ['categories', 'categories_en']) {
      const catsDir = path.join(dialogueDir, subDir);
      if (!fs.existsSync(catsDir)) continue;
      for (const f of fs.readdirSync(catsDir)) {
        if (!f.endsWith('.json')) continue;
        try {
          const rows = JSON.parse(fs.readFileSync(path.join(catsDir, f), 'utf8'));
          if (Array.isArray(rows)) all.push(...rows);
        } catch {
          // Skip invalid chunk
        }
      }
    }
    cachedAllDialogue = all;
    return all;
  };

  app.get('/api/dialogue/manifest', (_req, res) => {
    try {
      const manifestPath = path.join(dialogueDir, 'dialogue_manifest.json');
      if (!fs.existsSync(manifestPath)) {
        res.status(404).json({ error: 'Chưa tìm thấy dialogue_manifest.json' });
        return;
      }
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const ov = readOverrides();
      res.json({
        ...manifest,
        overrides: {
          added: ov.added.length,
          edited: Object.keys(ov.edited).length,
          deleted: ov.deleted.length,
        },
      });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.get('/api/dialogue/search', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const language = typeof req.query.language === 'string' ? req.query.language.trim() : '';
    const gender = typeof req.query.gender === 'string' ? req.query.gender.trim() : '';
    const triggerEvent = typeof req.query.event === 'string' ? req.query.event.trim() : '';
    const profRaw = typeof req.query.profanity === 'string' ? req.query.profanity.trim() : '';
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 40));
    const offset = Math.max(0, Number(req.query.offset) || 0);

    const ov = readOverrides();
    const deletedSet = new Set(ov.deleted);
    const base = loadBaseDialogue();

    const matches: DialogueLineRecord[] = [];
    const consider = (raw: DialogueLineRecord) => {
      if (deletedSet.has(raw.id)) return;
      const item = ov.edited[raw.id] ? { ...raw, ...ov.edited[raw.id] } : raw;
      if (category && category !== 'ALL' && item.category !== category) return;
      if (language && language !== 'ALL' && item.language !== language) return;
      if (gender && gender !== 'ALL' && item.gender !== gender) return;
      if (triggerEvent && triggerEvent !== 'ALL' && item.triggerEvent !== triggerEvent) return;
      if (profRaw !== '' && profRaw !== 'ALL' && item.profanityLevel !== Number(profRaw)) return;
      if (q && !item.text.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q) && !item.voiceId.toLowerCase().includes(q)) return;
      matches.push(item);
    };

    for (const row of ov.added) consider(row);
    for (const row of base) consider(row);

    res.json({
      total: matches.length,
      offset,
      limit,
      items: matches.slice(offset, offset + limit),
    });
  });

  app.post('/api/dialogue/lines', (req, res) => {
    const body = req.body as Partial<DialogueLineRecord> | undefined;
    if (!body || typeof body.text !== 'string' || !body.text.trim()) {
      res.status(400).json({ error: 'Nội dung câu thoại không được để trống.' });
      return;
    }
    const cleanText = body.text.trim().slice(0, 320);
    const ov = readOverrides();
    const newItem: DialogueLineRecord = {
      id: `DLG_CUSTOM_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      text: cleanText,
      subtitle: (body.subtitle || cleanText).trim().slice(0, 320),
      language: body.language === 'en' ? 'en' : 'vi',
      voiceId: typeof body.voiceId === 'string' && /^v[mf]_\d{2}$/.test(body.voiceId) ? body.voiceId : 'vm_01',
      gender: body.gender === 'female' ? 'female' : 'male',
      personality: typeof body.personality === 'string' ? body.personality.slice(0, 40) : 'giang_ho',
      triggerEvent: typeof body.triggerEvent === 'string' ? body.triggerEvent.slice(0, 40) : 'PLAYER_SEE_ENEMY',
      category: typeof body.category === 'string' ? body.category.slice(0, 40) : 'taunt_insult',
      emotion: typeof body.emotion === 'string' ? body.emotion.slice(0, 30) : 'anger',
      profanityLevel: Math.max(0, Math.min(3, Number(body.profanityLevel) || 0)),
      urgency: Math.max(1, Math.min(5, Number(body.urgency) || 3)),
      priority: Math.max(1, Math.min(7, Number(body.priority) || 4)),
      cooldownSec: Math.max(0.5, Math.min(30, Number(body.cooldownSec) || 3)),
      contextTags: ['custom'],
      variationGroup: 'custom',
      isCustom: true,
    };
    ov.added.unshift(newItem);
    writeOverrides(ov);
    res.status(201).json(newItem);
  });

  app.put('/api/dialogue/lines/:id', (req, res) => {
    const id = String(req.params.id || '').trim();
    const body = req.body as Partial<DialogueLineRecord> | undefined;
    if (!id || !body || typeof body !== 'object') {
      res.status(400).json({ error: 'Dữ liệu cập nhật không hợp lệ.' });
      return;
    }
    const ov = readOverrides();
    const patch: Partial<DialogueLineRecord> = {};
    if (typeof body.text === 'string' && body.text.trim()) {
      patch.text = body.text.trim().slice(0, 320);
      patch.subtitle = typeof body.subtitle === 'string' && body.subtitle.trim() ? body.subtitle.trim().slice(0, 320) : patch.text;
    }
    if (body.language === 'vi' || body.language === 'en') patch.language = body.language;
    if (body.gender === 'male' || body.gender === 'female') patch.gender = body.gender;
    if (typeof body.emotion === 'string') patch.emotion = body.emotion.slice(0, 30);
    if (typeof body.triggerEvent === 'string') patch.triggerEvent = body.triggerEvent.slice(0, 40);
    if (typeof body.profanityLevel === 'number') patch.profanityLevel = Math.max(0, Math.min(3, Math.round(body.profanityLevel)));

    const customIdx = ov.added.findIndex((x) => x.id === id);
    if (customIdx >= 0) {
      ov.added[customIdx] = { ...ov.added[customIdx], ...patch };
    } else {
      ov.edited[id] = { ...(ov.edited[id] || {}), ...patch };
    }
    writeOverrides(ov);
    res.json({ ok: true, id, patch });
  });

  app.delete('/api/dialogue/lines/:id', (req, res) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Thiếu Dialogue ID.' });
      return;
    }
    const ov = readOverrides();
    const customIdx = ov.added.findIndex((x) => x.id === id);
    if (customIdx >= 0) {
      ov.added.splice(customIdx, 1);
    } else if (!ov.deleted.includes(id)) {
      ov.deleted.push(id);
    }
    delete ov.edited[id];
    writeOverrides(ov);
    res.json({ ok: true, id });
  });

  const getTtsStatusPayload = () => {
    const liteLimited = isGeminiTtsRateLimited('gemini-3.8-flash-lite-tts');
    const flashLimited = isGeminiTtsRateLimited('gemini-3.8-flash-tts');
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY);
    return {
      edgeReady: true,
      geminiReady: hasGeminiKey && !liteLimited,
      geminiFlashReady: hasGeminiKey && !flashLimited,
      geminiRateLimited: liteLimited,
      geminiFlashRateLimited: flashLimited,
      omniVoiceReady: Boolean(process.env.OMNIVOICE_API_URL || (hasGeminiKey && !flashLimited)),
      omniVoiceCustomEndpoint: Boolean(process.env.OMNIVOICE_API_URL),
    };
  };

  app.get('/api/tts/status', (_req, res) => {
    res.json(getTtsStatusPayload());
  });

  const portalBridge = registerPortalRoutes(app, __dirname, getTtsStatusPayload);
  let onMatchRewardBridge: ((payload: Parameters<typeof economyBridge.handleMatchReward>[0]) => void) | null = null;
  const mpServer = registerMultiplayerServer(app, httpServer, __dirname, portalBridge, (payload) => {
    onMatchRewardBridge?.(payload);
  });
  const economyBridge = registerEconomyRoutes(app, __dirname, portalBridge, () => mpServer.getMultiplayerLiveStats());
  onMatchRewardBridge = economyBridge.handleMatchReward;

  app.post('/api/tts', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Yêu cầu JSON không hợp lệ.' });
        return;
      }

      const rawText = typeof body.text === 'string' ? body.text.trim() : '';
      if (!rawText || rawText.length > 2500) {
        res.status(400).json({ error: 'Nội dung lời thoại phải từ 1 đến 2500 ký tự.' });
        return;
      }

      const rawProvider = typeof body.provider === 'string' ? body.provider : 'edge';
      const provider =
        rawProvider === 'gemini' || rawProvider === 'omnivoice' ? rawProvider : 'edge';

      const rawVoice = typeof body.voice === 'string' ? body.voice.trim() : 'vi-VN-HoaiMyNeural';
      const safeVoice = /^[A-Za-z0-9_-]{2,48}$/.test(rawVoice) ? rawVoice : 'vi-VN-HoaiMyNeural';

      const rawRate = typeof body.rate === 'number' && Number.isFinite(body.rate) ? body.rate : 1.0;
      const safeRate = Math.max(0.65, Math.min(1.5, rawRate));

      const rawStyle = typeof body.style === 'string' ? body.style.trim().slice(0, 160) : '';
      const rawEmotion = typeof body.emotion === 'string' ? body.emotion.trim().slice(0, 40) : '';
      const rawPitch = typeof body.pitch === 'number' && Number.isFinite(body.pitch) ? body.pitch : 0;
      const safePitch = Math.max(-18, Math.min(18, Math.round(rawPitch)));
      const rawLang = typeof body.language === 'string' && body.language.toLowerCase().startsWith('en') ? 'en-US' : 'vi-VN';

      const cacheKey = `${provider}:${safeVoice}:${rawLang}:${safeRate.toFixed(2)}:${safePitch}:${rawEmotion}:${rawText}`;
      const cached = getCachedTts(cacheKey);
      if (cached) {
        res.setHeader('Content-Type', cached.mimeType);
        res.setHeader('X-TTS-Provider', `${cached.providerLabel} (cached)`);
        res.setHeader('X-TTS-Voice', cached.voiceLabel);
        res.send(cached.buffer);
        return;
      }

      const synthesizeAndRespond = async (): Promise<{
        buffer: Buffer;
        mimeType: string;
        providerLabel: string;
        voiceLabel: string;
      }> => {
        if (provider === 'edge') {
          const edgeRes = await synthesizeEdgeTts(rawText, safeVoice, safeRate, safePitch, rawStyle, rawEmotion);
          const entry = {
            buffer: edgeRes.buffer,
            mimeType: edgeRes.mimeType,
            providerLabel: edgeRes.providerLabel,
            voiceLabel: edgeRes.voiceLabel,
          };
          setCachedTts(cacheKey, entry, edgeRes.persistCache !== false);
          return entry;
        }

        if (provider === 'gemini') {
          try {
            const wavBuffer = await synthesizeGeminiTts(rawText, safeVoice, rawStyle, false, rawLang);
            const entry = {
              buffer: wavBuffer,
              mimeType: 'audio/wav',
              providerLabel: 'gemini-3.8-flash-lite-tts',
              voiceLabel: GEMINI_VOICES.has(safeVoice) ? safeVoice : 'Kore',
            };
            setCachedTts(cacheKey, entry, true);
            return entry;
          } catch (geminiErr) {
            const isLimit = isRateLimitError(geminiErr);
            const fallbackVoice = mapGeminiVoiceToEdge(safeVoice, rawLang);
            const edgeRes = await synthesizeEdgeTts(rawText, fallbackVoice, safeRate, safePitch, rawStyle, rawEmotion);
            const entry = {
              buffer: edgeRes.buffer,
              mimeType: edgeRes.mimeType,
              providerLabel: isLimit
                ? `${edgeRes.providerLabel} (gemini-quota-fallback)`
                : `${edgeRes.providerLabel} (gemini-error-fallback)`,
              voiceLabel: edgeRes.voiceLabel,
            };
            setCachedTts(cacheKey, entry, false);
            return entry;
          }
        }

        try {
          const omniResult = await synthesizeOmniVoiceTts(rawText, safeVoice, safeRate, rawStyle, rawLang);
          const entry = {
            buffer: omniResult.buffer,
            mimeType: omniResult.mimeType,
            providerLabel: omniResult.actualBackend,
            voiceLabel: safeVoice,
          };
          setCachedTts(cacheKey, entry, true);
          return entry;
        } catch (omniErr) {
          const isLimit = isRateLimitError(omniErr);
          const fallbackVoice = mapGeminiVoiceToEdge(safeVoice, rawLang);
          const edgeRes = await synthesizeEdgeTts(rawText, fallbackVoice, safeRate, safePitch, rawStyle, rawEmotion);
          const entry = {
            buffer: edgeRes.buffer,
            mimeType: edgeRes.mimeType,
            providerLabel: isLimit
              ? `${edgeRes.providerLabel} (gemini-flash-quota-fallback)`
              : `${edgeRes.providerLabel} (gemini-flash-error-fallback)`,
            voiceLabel: edgeRes.voiceLabel,
          };
          setCachedTts(cacheKey, entry, false);
          return entry;
        }
      };

      const existingFlight = inFlightTtsRequests.get(cacheKey);
      const flight =
        existingFlight ||
        synthesizeAndRespond().finally(() => {
          inFlightTtsRequests.delete(cacheKey);
        });
      if (!existingFlight) {
        inFlightTtsRequests.set(cacheKey, flight);
      }

      const result = await flight;
      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('X-TTS-Provider', result.providerLabel);
      res.setHeader('X-TTS-Voice', result.voiceLabel);
      res.send(result.buffer);
      return;
    } catch (err) {
      const msg = extractCleanErrorMessage(err);
      if (msg === 'MISSING_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets. Vui lòng thiết lập khóa hoặc dùng Microsoft Edge Neural TTS mặc định.',
        });
        return;
      }
      if (err instanceof GeminiRateLimitError || isRateLimitError(err)) {
        const retrySec = err instanceof GeminiRateLimitError ? Math.ceil(err.retryAfterMs / 1000) : 900;
        res.setHeader('Retry-After', String(retrySec));
        res.status(429).json({
          error: 'Đã đạt giới hạn lượt gọi Gemini TTS trong ngày; vui lòng thử lại sau hoặc dùng Microsoft Edge Neural TTS.',
        });
        return;
      }
      console.warn('[TTS API Error]:', msg);
      res.status(502).json({
        error: `Lỗi dịch vụ chuyển văn bản thành giọng nói: ${msg}`,
      });
    }
  });

  // Safe scoped JSON error handler for /api/* (never leaks stack traces)
  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 400;
    const msg =
      status === 413
        ? 'Dung lượng dữ liệu gửi lên vượt quá giới hạn cho phép.'
        : 'Yêu cầu JSON không hợp lệ hoặc máy chủ đang bận.';
    if (!res.headersSent) {
      res.status(status >= 400 && status < 600 ? status : 400).json({ error: msg });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: process.env.DISABLE_HMR !== 'true' ? {} : false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    if (process.env.DISABLE_HMR === 'true') {
      app.use((req, res, next) => {
        if (req.path !== '/@vite/client') {
          next();
          return;
        }
        const origEnd = res.end.bind(res);
        const chunks: Buffer[] = [];
        res.write = ((chunk: unknown, encoding?: BufferEncoding, cb?: (err?: Error | null) => void) => {
          if (chunk !== undefined && chunk !== null) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding || 'utf8'));
          }
          if (typeof cb === 'function') cb();
          return true;
        }) as typeof res.write;
        res.end = ((chunk?: unknown, encoding?: BufferEncoding | (() => void), cb?: () => void) => {
          const enc = typeof encoding === 'string' ? encoding : 'utf8';
          const doneCb = typeof encoding === 'function' ? encoding : cb;
          if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
          }
          let body = Buffer.concat(chunks).toString('utf8');
          body = body
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR disabled in server middlewareMode */',
            )
            .replace(
              'setupForwardConsoleHandler(transport, forwardConsole);',
              '/* Forward console disabled with HMR */',
            )
            .replace(
              'else throw new SendBeforeConnectError("send was called before connect");',
              'else return;',
            )
            .replace(
              'else throw new SendBeforeConnectError("invoke was called before connect");',
              'else return;',
            );
          res.removeHeader('Content-Length');
          res.removeHeader('ETag');
          const buf = Buffer.from(body, 'utf8');
          res.setHeader('Content-Length', String(buf.byteLength));
          return origEnd(buf, doneCb);
        }) as typeof res.end;
        next();
      });
    }
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Omega Realm Server] HTTP + WebSocket (/ws/battle) listening on http://0.0.0.0:${PORT} (${isProduction ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('[Omega Realm Server] Fatal startup error:', err);
  process.exit(1);
});
