import crypto from 'crypto';
import { execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const AUDIO_ROOT = path.join(ROOT, 'AUDIO');
const OPEN_SFX_ROOT = '/tmp/audio_repos_audit/open-game-sfx-index/audio';
const SR = 48000;
const AUDIT_DATE = '2026-12-19';

const AUDIO_DIRS = [
  'MUSIC',
  'BASS',
  'KICK',
  'COMBAT',
  'WEAPONS',
  'MOVEMENT',
  'JUMP',
  'FLIGHT',
  'DASH',
  'MAGIC',
  'MONSTERS',
  'BOSSES',
  'FOOTSTEPS',
  'IMPACTS',
  'EXPLOSIONS',
  'ENVIRONMENT',
  'WEATHER',
  'VOICE',
  'UI',
  'CINEMATIC',
  'GENERATED',
  'METADATA',
  'LICENSES',
  'PREVIEWS',
];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

// Deterministic seeded PRNG (Mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hashFile(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

// One-pole lowpass / highpass helpers for fast DSP
function createLP(cutoffHz) {
  let y = 0;
  const setFreq = (hz) => {
    const c = clamp(hz, 20, SR * 0.45);
    return 1 - Math.exp((-2 * Math.PI * c) / SR);
  };
  let alpha = setFreq(cutoffHz);
  return {
    set(hz) {
      alpha = setFreq(hz);
    },
    process(x) {
      y += alpha * (x - y);
      return y;
    },
  };
}

function createHP(cutoffHz) {
  let prevX = 0;
  let prevY = 0;
  const setR = (hz) => Math.exp((-2 * Math.PI * clamp(hz, 15, SR * 0.42)) / SR);
  let r = setR(cutoffHz);
  return {
    set(hz) {
      r = setR(hz);
    },
    process(x) {
      const y = r * (prevY + x - prevX);
      prevX = x;
      prevY = y;
      return y;
    },
  };
}

// State-variable resonant filter (great for 303 Acid, Wobble, Growl)
function createSVF(cutoffHz, q = 1.5) {
  let low = 0;
  let band = 0;
  return {
    process(x, hz = cutoffHz, res = q) {
      const f = clamp(2 * Math.sin((Math.PI * clamp(hz, 30, SR * 0.36)) / SR), 0.001, 0.92);
      const damp = clamp(1 / Math.max(0.55, res), 0.08, 1.8);
      low += f * band;
      const high = x - low - damp * band;
      band += f * high;
      // Soft clamp to prevent resonant blowup
      low = clamp(low, -4, 4);
      band = clamp(band, -4, 4);
      return { low, band, high };
    },
  };
}

// Post-process stereo buffers: remove DC, mono-lock low end, apply click-free fades, peak-normalize to -1 dBFS
function finalizeStereo(L, R, opts = {}) {
  const n = L.length;
  const targetPeak = opts.targetPeak ?? 0.891; // -1.0 dBFS
  const fadeIn = Math.min(n >> 2, Math.floor((opts.fadeInMs ?? 1.5) * 0.001 * SR));
  const fadeOut = Math.min(n >> 2, Math.floor((opts.fadeOutMs ?? 12) * 0.001 * SR));

  // DC removal
  let sumL = 0;
  let sumR = 0;
  for (let i = 0; i < n; i++) {
    sumL += L[i];
    sumR += R[i];
  }
  const dcL = sumL / n;
  const dcR = sumR / n;
  for (let i = 0; i < n; i++) {
    L[i] -= dcL;
    R[i] -= dcR;
  }

  // Mono-lock sub frequencies below ~120 Hz for safe club/cinema phase correlation
  if (!opts.skipMonoSub) {
    const lpL = createLP(120);
    const lpR = createLP(120);
    for (let i = 0; i < n; i++) {
      const subL = lpL.process(L[i]);
      const subR = lpR.process(R[i]);
      const subM = 0.5 * (subL + subR);
      L[i] = L[i] - subL + subM;
      R[i] = R[i] - subR + subM;
    }
  }

  // Smooth fade-in and fade-out
  for (let i = 0; i < fadeIn; i++) {
    const g = i / fadeIn;
    L[i] *= g;
    R[i] *= g;
  }
  for (let i = 0; i < fadeOut; i++) {
    const g = Math.cos((i / fadeOut) * Math.PI * 0.5);
    const idx = n - 1 - i;
    L[idx] *= g;
    R[idx] *= g;
  }

  // Compute peak, RMS, and mono phase correlation
  let maxAbs = 0;
  for (let i = 0; i < n; i++) {
    const aL = Math.abs(L[i]);
    const aR = Math.abs(R[i]);
    if (aL > maxAbs) maxAbs = aL;
    if (aR > maxAbs) maxAbs = aR;
  }
  const scale = maxAbs > 1e-6 ? targetPeak / maxAbs : 0;
  let sqSum = 0;
  let dotLR = 0;
  let sqL = 0;
  let sqR = 0;
  let peakOut = 0;
  for (let i = 0; i < n; i++) {
    const vl = clamp(L[i] * scale, -0.98, 0.98);
    const vr = clamp(R[i] * scale, -0.98, 0.98);
    L[i] = vl;
    R[i] = vr;
    peakOut = Math.max(peakOut, Math.abs(vl), Math.abs(vr));
    sqSum += vl * vl + vr * vr;
    dotLR += vl * vr;
    sqL += vl * vl;
    sqR += vr * vr;
  }
  const rms = Math.sqrt(sqSum / Math.max(1, n * 2));
  const peakDb = peakOut > 1e-8 ? Number((20 * Math.log10(peakOut)).toFixed(2)) : -96;
  const rmsDb = rms > 1e-8 ? Number((20 * Math.log10(rms)).toFixed(2)) : -96;
  const lufsApprox = Number((rmsDb - 0.69).toFixed(2));
  const phaseCorr = sqL * sqR > 1e-12 ? Number((dotLR / Math.sqrt(sqL * sqR)).toFixed(3)) : 1.0;

  return { peakDb, rmsDb, lufsApprox, phaseCorr, durationSec: Number((n / SR).toFixed(3)) };
}

// Write stereo 48 kHz 24-bit PCM WAV directly (zero ffmpeg overhead for WAV!)
function writeWav24(filePath, L, R) {
  const n = L.length;
  const channels = 2;
  const bytesPerSample = 3;
  const dataSize = n * channels * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM
  buf.writeUInt16LE(1, 20); // linear PCM
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * channels * bytesPerSample, 28);
  buf.writeUInt16LE(channels * bytesPerSample, 32);
  buf.writeUInt16LE(24, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let off = 44;
  for (let i = 0; i < n; i++) {
    const sL = Math.round(clamp(L[i], -1, 1) * 8388607);
    const sR = Math.round(clamp(R[i], -1, 1) * 8388607);
    buf.writeIntLE(sL, off, 3);
    buf.writeIntLE(sR, off + 3, 3);
    off += 6;
  }
  fs.writeFileSync(filePath, buf);
}

// =========================================================================
// 1. 150 KICK SYNTHESIS ENGINE (15 categories x 10 distinct recipes)
// =========================================================================
const KICK_CATEGORIES = [
  { slug: 'deep_techno', label: 'Deep Techno Kick', baseDur: 0.46, fStart: 165, fEnd: 42, drive: 1.5, click: 0.25, subMix: 0.85, tailDecay: 4.5, mode: 'deep' },
  { slug: 'industrial', label: 'Industrial Kick', baseDur: 0.56, fStart: 240, fEnd: 38, drive: 4.8, click: 0.6, subMix: 0.72, tailDecay: 3.8, mode: 'industrial' },
  { slug: 'hard_techno', label: 'Hard Techno Kick', baseDur: 0.44, fStart: 290, fEnd: 48, drive: 5.5, click: 0.55, subMix: 0.8, tailDecay: 4.2, mode: 'hard' },
  { slug: 'cinematic_impact', label: 'Cinematic Impact Kick', baseDur: 0.92, fStart: 145, fEnd: 29, drive: 2.3, click: 0.45, subMix: 0.92, tailDecay: 2.5, mode: 'cinematic' },
  { slug: 'epic_war', label: 'Epic War Kick', baseDur: 0.78, fStart: 132, fEnd: 36, drive: 2.0, click: 0.5, subMix: 0.88, tailDecay: 2.9, mode: 'taiko' },
  { slug: 'sub_bass', label: 'Sub Bass Kick', baseDur: 0.72, fStart: 118, fEnd: 30, drive: 1.15, click: 0.14, subMix: 1.0, tailDecay: 2.8, mode: 'sub' },
  { slug: 'distorted', label: 'Distorted Kick', baseDur: 0.52, fStart: 225, fEnd: 44, drive: 7.4, click: 0.48, subMix: 0.65, tailDecay: 3.9, mode: 'wavefold' },
  { slug: 'metallic', label: 'Metallic Kick', baseDur: 0.58, fStart: 210, fEnd: 45, drive: 2.8, click: 0.65, subMix: 0.68, tailDecay: 3.4, mode: 'metal' },
  { slug: 'punchy_club', label: 'Punchy Club Kick', baseDur: 0.34, fStart: 235, fEnd: 52, drive: 1.85, click: 0.62, subMix: 0.76, tailDecay: 6.2, mode: 'punch' },
  { slug: 'hybrid_electronic', label: 'Hybrid Electronic Kick', baseDur: 0.55, fStart: 260, fEnd: 40, drive: 3.1, click: 0.52, subMix: 0.82, tailDecay: 3.6, mode: 'fm' },
  { slug: 'dark_ritual', label: 'Dark Ritual Kick', baseDur: 0.88, fStart: 122, fEnd: 31, drive: 2.5, click: 0.38, subMix: 0.9, tailDecay: 2.3, mode: 'ritual' },
  { slug: 'massive_boss', label: 'Massive Boss Impact Kick', baseDur: 1.15, fStart: 140, fEnd: 26, drive: 3.9, click: 0.7, subMix: 0.95, tailDecay: 2.0, mode: 'boss' },
  { slug: 'explosive_trailer', label: 'Explosive Trailer Kick', baseDur: 1.05, fStart: 175, fEnd: 28, drive: 4.1, click: 0.82, subMix: 0.9, tailDecay: 2.2, mode: 'trailer' },
  { slug: 'mechanical_war', label: 'Mechanical War Kick', baseDur: 0.54, fStart: 280, fEnd: 42, drive: 3.6, click: 0.75, subMix: 0.7, tailDecay: 3.7, mode: 'mech' },
  { slug: 'experimental', label: 'Experimental Kick', baseDur: 0.64, fStart: 320, fEnd: 34, drive: 3.2, click: 0.58, subMix: 0.62, tailDecay: 3.1, mode: 'exp' },
];

function synthesizeKick(cat, variantIdx, globalIdx) {
  const rng = makeRng(100000 + globalIdx * 7919);
  const v = variantIdx / 9; // 0..1 across 10 variations
  // Ensure clearly distinct duration, pitch sweep, harmonic timbre & distortion per variant
  const dur = clamp(cat.baseDur * (0.76 + v * 0.54) + (rng() - 0.5) * 0.06, 0.24, 1.38);
  const n = Math.floor(dur * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const fStart = cat.fStart * (0.68 + v * 0.86) + (rng() - 0.5) * 32;
  const fEnd = clamp(cat.fEnd * (0.76 + ((variantIdx * 3) % 10) * 0.056), 24, 74);
  const pitchDecay = 0.02 + v * 0.082 + rng() * 0.022;
  const drive = cat.drive * (0.64 + ((variantIdx * 7) % 10) * 0.16);
  const clickAmt = cat.click * (0.5 + ((variantIdx * 5) % 10) * 0.13);
  const bodyDecay = cat.tailDecay * (0.64 + ((10 - variantIdx) % 10) * 0.095);
  const metalHz = 280 + variantIdx * 135 + rng() * 90;
  const fmRatio = 1.41 + variantIdx * 0.37;
  const lpPost = createLP(cat.mode === 'sub' ? 320 + variantIdx * 45 : 2200 + variantIdx * 650);
  const lpPostR = createLP(cat.mode === 'sub' ? 320 + variantIdx * 45 : 2200 + variantIdx * 650);
  const bpClick = createSVF(1600 + variantIdx * 340, 1.4 + v * 2.2);

  let phase = 0;
  let phase2 = 0;
  let phaseMetal = 0;
  let reverbBuf = new Float32Array(Math.floor(SR * 0.12));
  let revIdx = 0;
  const bitSteps = 8 + (variantIdx % 4) * 6;
  const eqTilt = 0.65 + (variantIdx % 5) * 0.16;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const normT = i / n;
    // Two-stage pitch envelope for tight punch + deep weight
    const sweepShape = Math.exp(-t / pitchDecay);
    const secondSweep = Math.exp(-t / (pitchDecay * 3.4));
    const freq = fEnd + (fStart - fEnd) * (0.76 * sweepShape + 0.24 * secondSweep);
    phase += (2 * Math.PI * freq) / SR;
    phase2 += (2 * Math.PI * freq * (cat.mode === 'taiko' ? 1.5 : fmRatio)) / SR;
    phaseMetal += (2 * Math.PI * (metalHz * (1 - 0.18 * normT))) / SR;

    const ampEnv = Math.pow(1 - Math.exp(-t * 950), 1) * Math.exp(-t * bodyDecay);
    let body = Math.sin(phase) * cat.subMix;

    // Mode-specific distinct acoustic signature
    if (cat.mode === 'deep') {
      body += Math.sin(phase * 2) * (0.14 + v * 0.16) * Math.exp(-t * bodyDecay * 1.8);
    } else if (cat.mode === 'industrial') {
      const rumble = (rng() * 2 - 1) * Math.exp(-t * 2.8) * (0.28 + 0.2 * v);
      body = Math.tanh((body + Math.sin(phase2) * 0.35 + rumble) * drive);
    } else if (cat.mode === 'hard') {
      const crunch = Math.sin(phase + Math.sin(phase * 2) * (0.5 + v * 0.9));
      body = Math.tanh((body + crunch * 0.55) * drive);
    } else if (cat.mode === 'cinematic') {
      const subBoom = Math.sin(phase * 0.5) * 0.35 * Math.exp(-t * 1.8);
      const airBlast = (rng() * 2 - 1) * Math.exp(-t * 3.5) * 0.42;
      body = body + subBoom + bpClick.process(airBlast, 420 + 1800 * Math.exp(-t * 7), 1.1).low * 0.85;
    } else if (cat.mode === 'taiko') {
      const skin = Math.sin(phase2) * 0.42 * Math.exp(-t * 4.5);
      const stick = (rng() * 2 - 1) * Math.exp(-t * 45) * 0.6;
      body = Math.tanh((body + skin + stick) * drive);
    } else if (cat.mode === 'sub') {
      body = Math.sin(phase + 0.15 * Math.sin(phase * 2)) * 1.05;
    } else if (cat.mode === 'wavefold') {
      const pre = (body + Math.sin(phase * (1.5 + v)) * 0.25) * drive * 0.65;
      body = Math.sin(pre * 1.55); // Classic wavefolder harmonics
    } else if (cat.mode === 'metal') {
      const clang = (Math.sin(phaseMetal) + 0.6 * Math.sin(phaseMetal * 2.71) + 0.35 * Math.sin(phaseMetal * 4.13)) * Math.exp(-t * (5 + v * 6));
      body = Math.tanh((body + clang * (0.35 + v * 0.25)) * drive);
    } else if (cat.mode === 'punch') {
      const beater = Math.sin(2 * Math.PI * (320 + variantIdx * 28) * t) * Math.exp(-t * 58);
      body = Math.tanh((body + beater * 0.72) * drive);
    } else if (cat.mode === 'fm') {
      const fmIdx = (1.6 + v * 3.8) * Math.exp(-t * 14);
      body = Math.tanh(Math.sin(phase + Math.sin(phase2) * fmIdx) * drive * 0.85);
    } else if (cat.mode === 'ritual') {
      const chant = Math.sin(2 * Math.PI * (78 + variantIdx * 7) * t) * Math.exp(-t * 2.0) * 0.25;
      const roomNoise = (rng() * 2 - 1) * Math.exp(-t * 2.4) * 0.32;
      body = Math.tanh((body + chant + roomNoise * 0.45) * drive);
    } else if (cat.mode === 'boss') {
      const megaSub = Math.sin(phase * 0.5) * 0.48;
      const quake = (rng() * 2 - 1) * Math.exp(-t * 2.0) * 0.55;
      const roar = Math.sin(2 * Math.PI * (62 + 12 * Math.sin(2 * Math.PI * 19 * t)) * t) * Math.exp(-t * 2.4) * 0.35;
      body = Math.tanh((body + megaSub + quake * 0.6 + roar) * drive * 0.8);
    } else if (cat.mode === 'trailer') {
      const crack = (rng() * 2 - 1) * Math.exp(-t * 16) * 0.85;
      const slam = Math.sin(phase) * 0.9 + Math.sin(phase * 2) * 0.42;
      body = Math.tanh((slam + crack) * drive * 0.75);
    } else if (cat.mode === 'mech') {
      const gear = Math.sign(Math.sin(phaseMetal * 0.5)) * 0.22 * Math.exp(-t * 9);
      const qVal = Math.round((body + gear) * bitSteps) / bitSteps;
      body = Math.tanh(qVal * drive);
    } else {
      // experimental: pitch wobble + granular crack + stereo comb
      const wob = Math.sin(phase + Math.sin(2 * Math.PI * (14 + variantIdx * 5) * t) * 1.4);
      const chirp = Math.sin(2 * Math.PI * (900 * Math.exp(-t * 12) + 80) * t) * Math.exp(-t * 14) * 0.35;
      body = Math.tanh((wob * 0.8 + chirp) * drive * 0.85);
    }

    // Transient click layer
    const clickEnv = Math.exp(-t / (0.002 + v * 0.0065));
    const rawClick = (rng() * 2 - 1) * clickEnv;
    const clickSig = bpClick.process(rawClick, 1200 + variantIdx * 360, 1.8).band * clickAmt * eqTilt;

    let sampleL = body * ampEnv + clickSig;
    let sampleR = body * ampEnv + clickSig * (0.94 + (variantIdx % 3) * 0.03);

    // Subtle stereo room tail for cinematic/boss/ritual/industrial/trailer/metal kicks
    if (['cinematic', 'boss', 'ritual', 'trailer', 'industrial', 'metal', 'taiko'].includes(cat.mode)) {
      const rev = reverbBuf[revIdx];
      const wet = cat.mode === 'cinematic' || cat.mode === 'boss' ? 0.34 : 0.2;
      reverbBuf[revIdx] = sampleL * 0.55 + rev * 0.42 + (rng() * 2 - 1) * 0.01 * ampEnv;
      const revR = reverbBuf[(revIdx + 371) % reverbBuf.length];
      revIdx = (revIdx + 1) % reverbBuf.length;
      sampleL += rev * wet;
      sampleR += revR * wet;
    }

    // Post contour filter + soft limiter
    L[i] = Math.tanh(lpPost.process(sampleL) * 1.15);
    R[i] = Math.tanh(lpPostR.process(sampleR) * 1.15);
  }

  const stats = finalizeStereo(L, R, { fadeInMs: 0.8, fadeOutMs: 18 });
  return { L, R, stats, freqHint: `${Math.round(fEnd)}-${Math.round(fStart)} Hz` };
}

// =========================================================================
// 2. 150 BASS SYNTHESIS ENGINE (15 categories x 10 distinct recipes)
// =========================================================================
const BASS_NOTES_HZ = [32.7, 36.71, 41.2, 43.65, 49.0, 55.0, 61.74, 38.89, 46.25, 51.91]; // C1..B1 dark keys

const BASS_CATEGORIES = [
  { slug: 'deep_sub', label: 'Deep Sub Bass', baseDur: 1.05, mode: 'sub', cutoff: 180, drive: 1.2 },
  { slug: 'techno_rolling', label: 'Techno Rolling Bass', baseDur: 0.72, mode: 'rolling', cutoff: 420, drive: 1.8 },
  { slug: 'hard_techno', label: 'Hard Techno Bass', baseDur: 0.68, mode: 'hard', cutoff: 820, drive: 3.8 },
  { slug: 'industrial', label: 'Industrial Bass', baseDur: 0.88, mode: 'industrial', cutoff: 1200, drive: 4.5 },
  { slug: 'distorted', label: 'Distorted Bass', baseDur: 0.78, mode: 'distorted', cutoff: 1450, drive: 6.2 },
  { slug: 'reece', label: 'Reece Bass', baseDur: 1.18, mode: 'reece', cutoff: 980, drive: 2.3 },
  { slug: 'growling', label: 'Growling Bass', baseDur: 0.96, mode: 'growl', cutoff: 1100, drive: 3.2 },
  { slug: 'wobble', label: 'Wobble Bass', baseDur: 1.15, mode: 'wobble', cutoff: 920, drive: 2.4 },
  { slug: 'acid', label: 'Acid Bass', baseDur: 0.65, mode: 'acid', cutoff: 1350, drive: 2.9 },
  { slug: 'cinematic_dark', label: 'Cinematic Dark Bass', baseDur: 1.35, mode: 'cine', cutoff: 520, drive: 1.9 },
  { slug: 'hybrid_orchestral', label: 'Hybrid Orchestral Bass', baseDur: 1.25, mode: 'orch', cutoff: 760, drive: 1.65 },
  { slug: 'monster', label: 'Monster Bass', baseDur: 1.12, mode: 'monster', cutoff: 860, drive: 3.5 },
  { slug: 'dragon', label: 'Dragon Bass', baseDur: 1.28, mode: 'dragon', cutoff: 1250, drive: 3.7 },
  { slug: 'energy_surge', label: 'Energy Surge Bass', baseDur: 1.1, mode: 'surge', cutoff: 1600, drive: 2.6 },
  { slug: 'massive_impact', label: 'Massive Impact Bass', baseDur: 1.15, mode: 'impact', cutoff: 700, drive: 3.9 },
];

function saw(ph) {
  const frac = (ph / (2 * Math.PI)) % 1;
  return (frac < 0 ? frac + 1 : frac) * 2 - 1;
}

function sq(ph, pw = 0.5) {
  const frac = (ph / (2 * Math.PI)) % 1;
  return (frac < 0 ? frac + 1 : frac) < pw ? 1 : -1;
}

function synthesizeBass(cat, variantIdx, globalIdx) {
  const rng = makeRng(200000 + globalIdx * 6271);
  const v = variantIdx / 9;
  const dur = clamp(cat.baseDur * (0.78 + v * 0.42), 0.45, 1.65);
  const n = Math.floor(dur * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);

  const rootHz = BASS_NOTES_HZ[variantIdx % BASS_NOTES_HZ.length] * (1 + (cat.mode === 'surge' ? 0.12 : 0));
  const drive = cat.drive * (0.75 + ((variantIdx * 3) % 10) * 0.09);
  const svfL = createSVF(cat.cutoff, 1.6 + v * 3.0);
  const svfR = createSVF(cat.cutoff, 1.6 + v * 3.0);
  const formantL = createSVF(420 + variantIdx * 75, 4.5);
  const formantR = createSVF(460 + variantIdx * 75, 4.5);
  const lfoRate = [2.0, 3.0, 4.0, 5.33, 6.0, 8.0, 2.67, 4.5, 7.0, 3.5][variantIdx];
  const detune = 0.004 + v * 0.018;

  let p1 = 0, p2 = 0, p3 = 0, pSub = 0, pMod = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const nt = i / n;
    let freq = rootHz;
    if (cat.mode === 'impact') {
      freq = rootHz * (1 + 2.6 * Math.exp(-t * 14));
    } else if (cat.mode === 'surge') {
      freq = rootHz * (0.75 + 1.1 * Math.pow(nt, 1.4));
    } else if (cat.mode === 'dragon') {
      freq = rootHz * (1.28 - 0.36 * nt + 0.05 * Math.sin(2 * Math.PI * (8 + variantIdx) * t));
    } else if (cat.mode === 'monster') {
      freq = rootHz * (0.94 + 0.12 * Math.sin(2 * Math.PI * (5.5 + v * 8) * t));
    }

    pSub += (2 * Math.PI * freq) / SR;
    p1 += (2 * Math.PI * freq * (1 - detune)) / SR;
    p2 += (2 * Math.PI * freq * (1 + detune)) / SR;
    p3 += (2 * Math.PI * freq * (cat.mode === 'orch' ? 1.5 : 2.003)) / SR;
    pMod += (2 * Math.PI * freq * (1.5 + (variantIdx % 5) * 0.5)) / SR;

    const lfo = 0.5 + 0.5 * Math.sin(2 * Math.PI * lfoRate * t);
    const atk = Math.min(1, t / (cat.mode === 'orch' || cat.mode === 'cine' ? 0.065 : 0.008));
    const dec = cat.mode === 'rolling'
      ? 0.45 + 0.55 * Math.pow(Math.max(0, Math.sin(Math.PI * ((t * 6.5) % 1))), 1.5)
      : Math.exp(-t * (cat.mode === 'impact' ? 2.1 : cat.mode === 'acid' ? 3.4 : 1.05 + (variantIdx % 4) * 0.25));
    const env = atk * dec * (cat.mode === 'surge' ? 0.35 + 0.65 * Math.sin(nt * Math.PI * 0.92) : 1.0);

    let sL = 0;
    let sR = 0;
    const sub = Math.sin(pSub);

    switch (cat.mode) {
      case 'sub': {
        sL = sub * 0.9 + Math.sin(pSub * 2) * (0.08 + 0.18 * v);
        sR = sL;
        break;
      }
      case 'rolling': {
        const w = saw(p1) * 0.6 + sub * 0.55;
        const cut = 180 + (cat.cutoff + variantIdx * 110) * Math.pow(lfo, 1.3);
        sL = svfL.process(w, cut, 2.2).low;
        sR = svfR.process(saw(p2) * 0.6 + sub * 0.55, cut * 1.04, 2.2).low;
        break;
      }
      case 'hard': {
        const raw = saw(p1) * 0.55 + sq(p2, 0.3 + v * 0.3) * 0.45 + sub * 0.5;
        sL = Math.tanh(svfL.process(raw, cat.cutoff * (0.5 + lfo * 0.8), 2.5).low * drive);
        sR = Math.tanh(svfR.process(raw, cat.cutoff * (0.55 + lfo * 0.8), 2.5).low * drive);
        break;
      }
      case 'industrial': {
        const grit = (rng() * 2 - 1) * 0.18;
        const clang = Math.sin(pMod + Math.sin(pSub * 3) * 1.8) * 0.45;
        sL = Math.tanh((sub * 0.55 + clang + grit + saw(p1) * 0.3) * drive);
        sR = Math.tanh((sub * 0.55 + clang * 0.92 - grit + saw(p2) * 0.3) * drive);
        break;
      }
      case 'distorted': {
        const pre = (saw(p1) * 0.5 + sq(p3, 0.4) * 0.3 + sub * 0.6) * drive * 0.55;
        sL = Math.sin(pre * 1.4) * 0.6 + Math.tanh(pre) * 0.4;
        sR = Math.sin((pre + 0.08 * saw(p2)) * 1.4) * 0.6 + Math.tanh(pre) * 0.4;
        break;
      }
      case 'reece': {
        const stackL = (saw(p1) + saw(p3) * 0.45 + sub * 0.5) * 0.5;
        const stackR = (saw(p2) + saw(p3 + 0.4) * 0.45 + sub * 0.5) * 0.5;
        const cut = 220 + (cat.cutoff + variantIdx * 85) * (0.35 + 0.65 * lfo);
        sL = Math.tanh(svfL.process(stackL, cut, 2.0 + v * 2.0).low * drive);
        sR = Math.tanh(svfR.process(stackR, cut * 1.08, 2.0 + v * 2.0).low * drive);
        break;
      }
      case 'growl': {
        const fm = Math.sin(pSub + Math.sin(pMod) * (1.8 + 2.8 * lfo));
        const fHz = 300 + 850 * lfo + variantIdx * 45;
        sL = Math.tanh((sub * 0.42 + formantL.process(fm, fHz, 4.2).band * 1.35) * drive * 0.8);
        sR = Math.tanh((sub * 0.42 + formantR.process(fm, fHz * 1.12, 4.2).band * 1.35) * drive * 0.8);
        break;
      }
      case 'wobble': {
        const rawL = saw(p1) * 0.55 + sq(pSub, 0.5) * 0.45;
        const rawR = saw(p2) * 0.55 + sq(pSub, 0.5) * 0.45;
        const cut = 130 + 1850 * Math.pow(lfo, 2.1);
        sL = Math.tanh(svfL.process(rawL, cut, 3.8).low * drive * 0.85);
        sR = Math.tanh(svfR.process(rawR, cut * 1.05, 3.8).low * drive * 0.85);
        break;
      }
      case 'acid': {
        const raw = variantIdx % 2 === 0 ? saw(p1) : sq(p1, 0.5);
        const cut = 160 + 2400 * Math.exp(-t * (5 + v * 5));
        sL = Math.tanh(svfL.process(raw, cut, 5.2 + v * 3.0).low * drive);
        sR = sL * 0.96 + Math.tanh(svfR.process(raw, cut * 1.03, 5.2).low * drive) * 0.04;
        break;
      }
      case 'cine': {
        const brass = saw(p1) * 0.35 + saw(p2) * 0.35 + Math.sin(p3) * 0.3 + sub * 0.6;
        const cut = 160 + 780 * Math.sin(nt * Math.PI * 0.95);
        sL = Math.tanh(svfL.process(brass, cut, 1.4).low * drive);
        sR = Math.tanh(svfR.process(brass + 0.05 * (rng() * 2 - 1), cut * 1.06, 1.4).low * drive);
        break;
      }
      case 'orch': {
        const bow = (rng() * 2 - 1) * 0.06;
        const cello = (saw(p1) * 0.4 + saw(p2) * 0.4 + saw(p3) * 0.28 + sub * 0.55) + bow;
        const cut = 260 + 950 * (0.4 + 0.6 * Math.sin(nt * Math.PI));
        sL = svfL.process(cello, cut, 1.6).low;
        sR = svfR.process(cello * 0.98 + 0.04 * saw(p3), cut * 1.05, 1.6).low;
        break;
      }
      case 'monster': {
        const roarNoise = (rng() * 2 - 1) * 0.28;
        const guttural = Math.sin(pSub + Math.sin(pMod * 0.5) * (2.2 + v)) + roarNoise;
        sL = Math.tanh(formantL.process(guttural, 220 + 280 * lfo, 3.6).low * drive * 0.9 + sub * 0.45);
        sR = Math.tanh(formantR.process(guttural, 250 + 300 * lfo, 3.6).low * drive * 0.9 + sub * 0.45);
        break;
      }
      case 'dragon': {
        const flame = (rng() * 2 - 1) * 0.34 * Math.exp(-Math.abs(nt - 0.35) * 2.5);
        const wingMod = 0.6 + 0.4 * Math.sin(2 * Math.PI * (12 + variantIdx * 2) * t);
        const growl = (saw(p1) * 0.45 + Math.sin(pSub + Math.sin(pMod) * 2.6) * 0.55 + flame) * wingMod;
        sL = Math.tanh(svfL.process(growl, 320 + 1100 * (1 - nt * 0.5), 2.4).low * drive * 0.8 + sub * 0.45);
        sR = Math.tanh(svfR.process(growl, 360 + 1150 * (1 - nt * 0.5), 2.4).low * drive * 0.8 + sub * 0.45);
        break;
      }
      case 'surge': {
        const rise = saw(p1) * 0.4 + saw(p2) * 0.4 + Math.sin(p3) * 0.35 + (rng() * 2 - 1) * 0.14 * nt;
        const cut = 200 + 2800 * Math.pow(nt, 1.6);
        sL = Math.tanh(svfL.process(rise, cut, 2.8).low * drive * 0.85);
        sR = Math.tanh(svfR.process(rise, cut * 1.07, 2.8).low * drive * 0.85);
        break;
      }
      default: {
        // massive_impact
        const air = (rng() * 2 - 1) * Math.exp(-t * 3.0) * 0.48;
        const slam = sub * 0.85 + saw(p1) * 0.35 + Math.sin(pSub * 0.5) * 0.4 + air;
        const cut = 180 + 1800 * Math.exp(-t * 4.5);
        sL = Math.tanh(svfL.process(slam, cut, 1.5).low * drive * 0.8);
        sR = Math.tanh(svfR.process(slam + air * 0.15, cut * 1.05, 1.5).low * drive * 0.8);
        break;
      }
    }

    L[i] = sL * env;
    R[i] = sR * env;
  }

  const stats = finalizeStereo(L, R, { fadeInMs: 2.0, fadeOutMs: 28 });
  return { L, R, stats, freqHint: `${Math.round(rootHz)} Hz root` };
}

// =========================================================================
// 3. PROCEDURAL FANTASY SFX GENERATOR (Movement, Jump, Flight, Dash, Magic, Bosses, Weather, Environment, Cinematic, Music Loops)
// =========================================================================
function synthesizeSfxRecipe(kind, idx) {
  const rng = makeRng(300000 + idx * 9173);
  const v = (idx % 6) / 5;
  let dur = 0.65;
  if (kind.startsWith('weather_') || kind.startsWith('env_')) dur = 2.6;
  else if (kind.startsWith('boss_roar') || kind.startsWith('boss_awake') || kind.startsWith('boss_enrage')) dur = 1.65;
  else if (kind.startsWith('music_loop')) dur = 2.0;
  else if (kind.startsWith('jump_') || kind.startsWith('dash_')) dur = 0.42;
  else if (kind.startsWith('move_')) dur = 0.35;
  else if (kind.startsWith('flight_')) dur = 0.72;
  else if (kind.startsWith('cinematic_')) dur = 1.4;
  else if (kind.startsWith('magic_')) dur = 0.95;

  const n = Math.floor(dur * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const svfL = createSVF(800, 1.5);
  const svfR = createSVF(840, 1.5);
  const hp = createHP(90);

  let ph = 0;
  let ph2 = 0;

  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const nt = i / n;
    const rawWL = rng() * 2 - 1;
    const rawWR = rng() * 2 - 1;
    // Correlated Mid/Side stereo noise preserves wide spatial feel AND mono phase safety (corr > 0.7)
    const wL = rawWL * 0.86 + rawWR * 0.14;
    const wR = rawWL * 0.76 + rawWR * 0.24;
    let sL = 0;
    let sR = 0;

    if (kind === 'boss_roar') {
      const f = (72 + 24 * v) * (1.2 - 0.35 * nt + 0.08 * Math.sin(2 * Math.PI * (14 + idx * 2) * t));
      ph += (2 * Math.PI * f) / SR;
      ph2 += (2 * Math.PI * f * 2.53) / SR;
      const env = Math.sin(Math.pow(nt, 0.55) * Math.PI);
      const throat = Math.tanh((saw(ph) * 0.6 + Math.sin(ph + Math.sin(ph2) * 2.1) * 0.6 + wL * 0.45) * 3.2);
      sL = svfL.process(throat, 260 + 950 * env, 2.8).low * env;
      sR = svfR.process(throat + wR * 0.14, 300 + 980 * env, 2.8).low * env;
    } else if (kind === 'boss_stomp') {
      const f = 115 * Math.exp(-t * 14) + 28;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.exp(-t * 2.8);
      sL = Math.tanh((Math.sin(ph) * 1.1 + svfL.process(wL, 420 * env + 90, 1.1).low * 0.75) * 2.4) * env;
      sR = sL * 0.94 + wR * 0.08 * env;
    } else if (kind === 'boss_awake') {
      const hornHz = 82.41 * (idx % 2 === 0 ? 1 : 0.89);
      ph += (2 * Math.PI * hornHz) / SR;
      ph2 += (2 * Math.PI * hornHz * 1.498) / SR;
      const env = Math.sin(Math.min(1, nt * 1.2) * Math.PI);
      const horn = Math.tanh((saw(ph) * 0.5 + saw(ph2) * 0.42 + wL * 0.15) * 2.8);
      sL = svfL.process(horn, 220 + 1400 * env, 1.8).low * env;
      sR = svfR.process(horn, 250 + 1460 * env, 1.8).low * env;
    } else if (kind === 'boss_enrage') {
      const f = 140 + 120 * Math.exp(-Math.abs(nt - 0.25) * 4);
      ph += (2 * Math.PI * f) / SR;
      ph2 += (2 * Math.PI * 19 * t) / SR;
      const env = Math.sin(Math.pow(nt, 0.5) * Math.PI);
      const screech = Math.tanh((saw(ph) * 0.5 + Math.sin(ph * 3 + Math.sin(ph2) * 2) * 0.4 + wL * 0.5) * 3.8);
      sL = svfL.process(screech, 450 + 1800 * env, 2.5).low * env;
      sR = svfR.process(screech, 490 + 1880 * env, 2.5).low * env;
    } else if (kind === 'jump_launch' || kind === 'jump_double' || kind === 'jump_spin') {
      const mul = kind === 'jump_double' ? 1.4 : kind === 'jump_spin' ? 1.8 : 1.0;
      const f = (120 + 360 * Math.pow(nt, 0.7)) * mul;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.sin(nt * Math.PI) * Math.exp(-t * 1.6);
      const spinMod = kind === 'jump_spin' ? 0.65 + 0.35 * Math.sin(2 * Math.PI * 14 * t) : 1.0;
      sL = (Math.sin(ph) * 0.45 + svfL.process(wL, 500 + 2200 * nt, 2.0).band * 0.65) * env * spinMod;
      sR = (Math.sin(ph) * 0.45 + svfR.process(wR, 560 + 2200 * nt, 2.0).band * 0.65) * env * spinMod;
    } else if (kind === 'jump_land_heavy') {
      const f = 140 * Math.exp(-t * 20) + 34;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.exp(-t * 6.5);
      sL = Math.tanh((Math.sin(ph) * 0.9 + svfL.process(wL, 650, 1.0).low * 0.7) * 2.1) * env;
      sR = sL * 0.95 + wR * 0.06 * env;
    } else if (kind === 'flight_wing' || kind === 'flight_whoosh' || kind === 'flight_spiral' || kind === 'flight_dive') {
      const env = Math.sin(nt * Math.PI);
      const cut = kind === 'flight_dive' ? 280 + 2400 * Math.pow(nt, 1.2) : kind === 'flight_wing' ? 160 + 480 * Math.sin(nt * Math.PI) : 340 + 1800 * env;
      const panMod = kind === 'flight_spiral' ? Math.sin(2 * Math.PI * 6 * t) * 0.4 : 0;
      const nL = svfL.process(wL, cut, kind === 'flight_spiral' ? 3.0 : 1.2).band;
      const nR = svfR.process(wR, cut * 1.08, kind === 'flight_spiral' ? 3.0 : 1.2).band;
      ph += (2 * Math.PI * (kind === 'flight_dive' ? 260 * (1 - 0.6 * nt) : 95)) / SR;
      sL = (nL * (1 - panMod) + Math.sin(ph) * 0.28) * env;
      sR = (nR * (1 + panMod) + Math.sin(ph) * 0.28) * env;
    } else if (kind === 'dash_flash' || kind === 'dash_teleport' || kind === 'dash_pursuit') {
      const env = Math.exp(-t * 6.8) * Math.min(1, t * 180);
      const f = kind === 'dash_teleport' ? 980 * Math.exp(-t * 8) + 180 : 280 + 1600 * Math.exp(-t * 10);
      ph += (2 * Math.PI * f) / SR;
      sL = (Math.sin(ph) * 0.5 + svfL.process(wL, 1200 + 2400 * (1 - nt), 2.2).band * 0.75) * env;
      sR = (Math.sin(ph * 1.01) * 0.5 + svfR.process(wR, 1280 + 2400 * (1 - nt), 2.2).band * 0.75) * env;
    } else if (kind === 'move_slide' || kind === 'move_sprint' || kind === 'move_armor') {
      const env = Math.sin(nt * Math.PI);
      const cut = kind === 'move_armor' ? 2200 : kind === 'move_slide' ? 1400 : 880;
      const nL = svfL.process(wL, cut * (0.7 + 0.5 * v), kind === 'move_armor' ? 3.6 : 1.4).band;
      const nR = svfR.process(wR, cut * (0.75 + 0.5 * v), kind === 'move_armor' ? 3.6 : 1.4).band;
      sL = nL * env;
      sR = nR * env;
    } else if (kind.startsWith('magic_')) {
      const env = Math.sin(Math.pow(nt, 0.45) * Math.PI);
      if (kind === 'magic_fire') {
        sL = svfL.process(wL, 380 + 1200 * env, 1.8).band * env + Math.sin(2 * Math.PI * (68 + 20 * Math.sin(14 * t)) * t) * 0.25 * env;
        sR = svfR.process(wR, 420 + 1280 * env, 1.8).band * env + Math.sin(2 * Math.PI * (68 + 20 * Math.sin(14 * t)) * t) * 0.25 * env;
      } else if (kind === 'magic_ice') {
        const bell = Math.sin(2 * Math.PI * (1480 + idx * 140) * t) * 0.35 + Math.sin(2 * Math.PI * (2240 + idx * 120) * t) * 0.25;
        sL = (bell + hp.process(wL) * 0.3) * env;
        sR = (bell * 0.9 + hp.process(wR) * 0.3) * env;
      } else if (kind === 'magic_lightning') {
        const crack = Math.pow(Math.abs(wL), 0.6) * Math.sign(wL) * Math.exp(-t * 4.5);
        ph += (2 * Math.PI * (140 * Math.exp(-t * 10) + 42)) / SR;
        sL = Math.tanh((crack * 1.4 + Math.sin(ph) * 0.65) * 2.2) * env;
        sR = Math.tanh((wR * Math.exp(-t * 4.5) * 1.1 + Math.sin(ph) * 0.65) * 2.2) * env;
      } else if (kind === 'magic_void') {
        ph += (2 * Math.PI * (52 + 18 * Math.sin(2 * Math.PI * 3.5 * t))) / SR;
        ph2 += (2 * Math.PI * 103.8) / SR;
        const core = Math.sin(ph + Math.sin(ph2) * 2.4);
        sL = svfL.process(core + wL * 0.2, 240 + 700 * env, 4.0).low * env;
        sR = svfR.process(core + wR * 0.2, 275 + 750 * env, 4.0).low * env;
      } else if (kind === 'magic_time') {
        const pitchShift = 0.78 + (idx % 5) * 0.14;
        const chime =
          Math.sin(2 * Math.PI * (880 * pitchShift * (1 - 0.5 * nt)) * t) +
          0.5 * Math.sin(2 * Math.PI * (1320 * pitchShift * (1 - 0.5 * nt)) * t) +
          0.25 * Math.sin(2 * Math.PI * (1760 * pitchShift * (1 - 0.4 * nt)) * t);
        const pulse = 0.7 + 0.3 * Math.sin(2 * Math.PI * (6 + (idx % 4) * 3) * t);
        sL = chime * 0.45 * env * pulse;
        sR = (chime * 0.4 + Math.sin(2 * Math.PI * (660 * pitchShift * (1 - 0.5 * nt)) * t) * 0.2) * env * pulse;
      } else {
        // holy / plasma / meteor (mono-safe stereo shimmer)
        ph += (2 * Math.PI * (440 * Math.pow(0.5, nt))) / SR;
        const tone = Math.sin(ph) * 0.5 + Math.sin(ph * 1.5) * 0.32;
        sL = (tone + svfL.process(wL, 1200 + 800 * env, 2.0).band * 0.32) * env;
        sR = (tone * 0.96 + svfR.process(wR, 1260 + 800 * env, 2.0).band * 0.32) * env;
      }
    } else if (kind === 'weather_rain') {
      const drop = rng() > 0.996 ? (rng() * 0.65) : 0;
      sL = svfL.process(wL * 0.45 + drop, 2200 + 600 * Math.sin(t * 2), 0.7).band;
      sR = svfR.process(wR * 0.45 + drop * 0.8, 2400 + 600 * Math.cos(t * 2), 0.7).band;
    } else if (kind === 'weather_wind') {
      const sweep = 240 + 480 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.35 * t + idx));
      sL = svfL.process(wL, sweep, 2.4).band;
      sR = svfR.process(wR, sweep * 1.12, 2.4).band;
    } else if (kind === 'weather_thunder') {
      const env = Math.pow(1 - nt, 1.5) * Math.min(1, t * 24);
      const roll = 0.65 + 0.35 * Math.sin(2 * Math.PI * 3.1 * t);
      sL = Math.tanh(svfL.process(wL, 180 + 1800 * Math.exp(-t * 4.5), 1.0).low * 2.2) * env * roll;
      sR = Math.tanh(svfR.process(wR, 210 + 1800 * Math.exp(-t * 4.5), 1.0).low * 2.2) * env * roll;
    } else if (kind === 'env_lava') {
      const bubble = rng() > 0.992 ? Math.sin(2 * Math.PI * (120 + rng() * 140) * t) * 0.7 : 0;
      sL = svfL.process(wL * 0.4, 180, 1.2).low + bubble;
      sR = svfR.process(wR * 0.4, 210, 1.2).low + bubble * 0.8;
    } else if (kind === 'env_cave') {
      const drip = Math.abs((t % 1.15) - 0.1) < 0.04 ? Math.sin(2 * Math.PI * (1100 + 800 * ((t % 1.15) * 20)) * t) * Math.exp(-((t % 1.15) * 35)) : 0;
      sL = svfL.process(wL * 0.25, 220, 2.2).low + drip * 0.6;
      sR = svfR.process(wR * 0.25, 250, 2.2).low + drip * 0.45;
    } else if (kind === 'env_river') {
      sL = svfL.process(wL, 760 + 260 * Math.sin(t * 1.9), 0.9).low;
      sR = svfR.process(wR, 820 + 260 * Math.cos(t * 1.7), 0.9).low;
    } else if (kind === 'env_crumble') {
      const env = Math.exp(-t * 1.9);
      const hit = rng() > 0.985 ? (rng() * 0.8) : 0;
      sL = svfL.process(wL * 0.6 + hit, 360 + 600 * env, 1.1).low * env;
      sR = svfR.process(wR * 0.6 + hit, 400 + 600 * env, 1.1).low * env;
    } else if (kind === 'cinematic_riser') {
      const cut = 180 + 3200 * Math.pow(nt, 2.2);
      ph += (2 * Math.PI * (55 + 220 * nt * nt)) / SR;
      sL = (svfL.process(wL, cut, 2.5).band * 0.65 + saw(ph) * 0.35) * Math.pow(nt, 1.1);
      sR = (svfR.process(wR, cut * 1.06, 2.5).band * 0.65 + saw(ph * 1.006) * 0.35) * Math.pow(nt, 1.1);
    } else if (kind === 'cinematic_drop') {
      const f = 180 * Math.exp(-t * 5.2) + 29;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.exp(-t * 1.7);
      sL = Math.tanh((Math.sin(ph) * 1.1 + svfL.process(wL, 1200 * env + 80, 1.0).low * 0.6) * 2.5) * env;
      sR = Math.tanh((Math.sin(ph) * 1.1 + svfR.process(wR, 1250 * env + 80, 1.0).low * 0.6) * 2.5) * env;
    } else if (kind === 'music_loop') {
      // 120 BPM 4-beat seamless dark epic techno-war loop preview (2.0 s)
      const beatT = t % 0.5;
      const kF = 180 * Math.exp(-beatT * 28) + 42;
      const kEnv = Math.exp(-beatT * 9.5);
      ph += (2 * Math.PI * kF) / SR;
      const stepIdx = Math.floor(t / 0.125) % 4;
      const bassHz = idx % 2 === 0 ? 41.2 : 49.0; // E1 / G1
      const bEnv = stepIdx === 0 ? 0.12 : 0.78 * Math.exp(-((t % 0.125) * 8));
      ph2 += (2 * Math.PI * bassHz) / SR;
      const bass = svfL.process(saw(ph2), 280 + 520 * bEnv, 2.2).low * bEnv;
      const hat = stepIdx === 2 ? wL * Math.exp(-((t % 0.125) * 45)) * 0.25 : 0;
      sL = Math.tanh((Math.sin(ph) * kEnv * 0.95 + bass * 0.65 + hat) * 1.6);
      sR = Math.tanh((Math.sin(ph) * kEnv * 0.95 + bass * 0.65 - hat * 0.6) * 1.6);
    }

    L[i] = clamp(sL, -1, 1);
    R[i] = clamp(sR, -1, 1);
  }

  const isLoop = kind.startsWith('weather_rain') || kind.startsWith('weather_wind') || kind.startsWith('env_river') || kind.startsWith('env_lava') || kind.startsWith('env_cave') || kind === 'music_loop';
  const stats = finalizeStereo(L, R, { fadeInMs: isLoop ? 18 : 2, fadeOutMs: isLoop ? 24 : 25 });
  return { L, R, stats };
}

// =========================================================================
// 4. FFMPEG CONVERSION HELPER (parallel worker pool)
// =========================================================================
async function convertToOgg(inPath, outPath, quality = '5') {
  ensureDir(path.dirname(outPath));
  await execFileAsync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    inPath,
    '-ar',
    String(SR),
    '-ac',
    '2',
    '-c:a',
    'libvorbis',
    '-q:a',
    String(quality),
    outPath,
  ]);
}

async function runPool(items, concurrency, worker) {
  let next = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (next < items.length) {
      const i = next++;
      await worker(items[i], i);
    }
  });
  await Promise.all(workers);
}

// =========================================================================
// 5. MAIN BUILD PIPELINE
// =========================================================================
async function main() {
  const startTime = Date.now();
  console.log('[AudioBuilder] Creating AUDIO/ folder hierarchy...');
  for (const d of AUDIO_DIRS) ensureDir(path.join(AUDIO_ROOT, d));

  const manifest = [];
  const licenseEntries = [];
  const oggJobs = [];

  // A. Generate 150 KICK samples (48 kHz 24-bit WAV + OGG)
  console.log('[AudioBuilder] Synthesizing 150 distinct KICK samples (48 kHz 24-bit WAV)...');
  let kickCount = 0;
  for (const cat of KICK_CATEGORIES) {
    const catDir = path.join(AUDIO_ROOT, 'KICK', cat.slug);
    ensureDir(catDir);
    for (let v = 0; v < 10; v++) {
      kickCount++;
      const id = `kick_${String(kickCount).padStart(3, '0')}`;
      const baseName = `${id}_${cat.slug}_v${String(v + 1).padStart(2, '0')}`;
      const wavRel = `AUDIO/KICK/${cat.slug}/${baseName}.wav`;
      const oggRel = `AUDIO/KICK/${cat.slug}/${baseName}.ogg`;
      const wavAbs = path.join(ROOT, wavRel);
      const oggAbs = path.join(ROOT, oggRel);

      const { L, R, stats, freqHint } = synthesizeKick(cat, v, kickCount);
      writeWav24(wavAbs, L, R);

      const entry = {
        id,
        name: `${cat.label} #${v + 1}`,
        category: 'KICK',
        subCategory: cat.slug,
        tags: ['kick', cat.slug, 'percussion', 'low_end', cat.mode],
        wavPath: wavRel,
        oggPath: oggRel,
        sampleRate: SR,
        bitDepth: 24,
        channels: 2,
        durationSec: stats.durationSec,
        peakDb: stats.peakDb,
        rmsDb: stats.rmsDb,
        lufsApprox: stats.lufsApprox,
        phaseCorr: stats.phaseCorr,
        freqRange: freqHint,
        source: 'Procedural 48kHz DSP Engine (Original)',
        license: 'CC0 1.0 Universal (Original Synthesis)',
        commercialRights: true,
        priority: cat.slug === 'massive_boss' || cat.slug === 'explosive_trailer' ? 9 : 7,
        sha256: hashFile(wavAbs),
      };
      manifest.push(entry);
      licenseEntries.push({
        assetId: id,
        filename: `${baseName}.wav / .ogg`,
        source: entry.source,
        sourceUrl: 'local://scripts/build_audio_library.mjs',
        author: 'Omega Realm Audio DSP Pipeline',
        license: entry.license,
        commercialRights: true,
        attributionRequired: false,
        auditDate: AUDIT_DATE,
        sha256: entry.sha256,
      });
      oggJobs.push({ inPath: wavAbs, outPath: oggAbs, quality: '5' });
    }
  }

  // B. Generate 150 BASS samples (48 kHz 24-bit WAV + OGG)
  console.log('[AudioBuilder] Synthesizing 150 distinct BASS samples (48 kHz 24-bit WAV)...');
  let bassCount = 0;
  for (const cat of BASS_CATEGORIES) {
    const catDir = path.join(AUDIO_ROOT, 'BASS', cat.slug);
    ensureDir(catDir);
    for (let v = 0; v < 10; v++) {
      bassCount++;
      const id = `bass_${String(bassCount).padStart(3, '0')}`;
      const baseName = `${id}_${cat.slug}_v${String(v + 1).padStart(2, '0')}`;
      const wavRel = `AUDIO/BASS/${cat.slug}/${baseName}.wav`;
      const oggRel = `AUDIO/BASS/${cat.slug}/${baseName}.ogg`;
      const wavAbs = path.join(ROOT, wavRel);
      const oggAbs = path.join(ROOT, oggRel);

      const { L, R, stats, freqHint } = synthesizeBass(cat, v, bassCount);
      writeWav24(wavAbs, L, R);

      const entry = {
        id,
        name: `${cat.label} #${v + 1}`,
        category: 'BASS',
        subCategory: cat.slug,
        tags: ['bass', cat.slug, 'low_end', cat.mode],
        wavPath: wavRel,
        oggPath: oggRel,
        sampleRate: SR,
        bitDepth: 24,
        channels: 2,
        durationSec: stats.durationSec,
        peakDb: stats.peakDb,
        rmsDb: stats.rmsDb,
        lufsApprox: stats.lufsApprox,
        phaseCorr: stats.phaseCorr,
        freqRange: freqHint,
        source: 'Procedural 48kHz DSP Engine (Original)',
        license: 'CC0 1.0 Universal (Original Synthesis)',
        commercialRights: true,
        priority: cat.slug === 'dragon' || cat.slug === 'massive_impact' ? 9 : 7,
        sha256: hashFile(wavAbs),
      };
      manifest.push(entry);
      licenseEntries.push({
        assetId: id,
        filename: `${baseName}.wav / .ogg`,
        source: entry.source,
        sourceUrl: 'local://scripts/build_audio_library.mjs',
        author: 'Omega Realm Audio DSP Pipeline',
        license: entry.license,
        commercialRights: true,
        attributionRequired: false,
        auditDate: AUDIT_DATE,
        sha256: entry.sha256,
      });
      oggJobs.push({ inPath: wavAbs, outPath: oggAbs, quality: '5' });
    }
  }

  // C. Generate Procedural Fantasy SFX Pack (covering Movement, Jump, Flight, Dash, Magic, Bosses, Environment, Weather, Cinematic, Music Loops)
  console.log('[AudioBuilder] Synthesizing categorized procedural fantasy SFX...');
  const procSfxSpecs = [
    { cat: 'BOSSES', kind: 'boss_roar', count: 5, prefix: 'boss_roar', tags: ['boss', 'roar', 'monster'] },
    { cat: 'BOSSES', kind: 'boss_stomp', count: 4, prefix: 'boss_stomp', tags: ['boss', 'stomp', 'impact'] },
    { cat: 'BOSSES', kind: 'boss_awake', count: 3, prefix: 'boss_awake', tags: ['boss', 'awakening', 'horn'] },
    { cat: 'BOSSES', kind: 'boss_enrage', count: 3, prefix: 'boss_enrage', tags: ['boss', 'enrage', 'phase'] },
    { cat: 'JUMP', kind: 'jump_launch', count: 3, prefix: 'jump_launch', tags: ['jump', 'takeoff'] },
    { cat: 'JUMP', kind: 'jump_double', count: 3, prefix: 'jump_double', tags: ['jump', 'double_jump', 'air'] },
    { cat: 'JUMP', kind: 'jump_spin', count: 2, prefix: 'jump_spin', tags: ['jump', 'spin'] },
    { cat: 'JUMP', kind: 'jump_land_heavy', count: 3, prefix: 'land_heavy', tags: ['landing', 'heavy', 'shockwave'] },
    { cat: 'FLIGHT', kind: 'flight_wing', count: 3, prefix: 'wing_flap', tags: ['flight', 'wings'] },
    { cat: 'FLIGHT', kind: 'flight_whoosh', count: 3, prefix: 'flight_whoosh', tags: ['flight', 'wind', 'speed'] },
    { cat: 'FLIGHT', kind: 'flight_spiral', count: 2, prefix: 'flight_spiral', tags: ['flight', 'spiral', 'vortex'] },
    { cat: 'FLIGHT', kind: 'flight_dive', count: 2, prefix: 'flight_dive', tags: ['flight', 'dive', 'sonic'] },
    { cat: 'DASH', kind: 'dash_flash', count: 3, prefix: 'dash_flash', tags: ['dash', 'speed'] },
    { cat: 'DASH', kind: 'dash_teleport', count: 3, prefix: 'dash_teleport', tags: ['dash', 'teleport', 'blink'] },
    { cat: 'DASH', kind: 'dash_pursuit', count: 2, prefix: 'dash_pursuit', tags: ['dash', 'pursuit'] },
    { cat: 'MOVEMENT', kind: 'move_slide', count: 2, prefix: 'move_slide', tags: ['movement', 'slide'] },
    { cat: 'MOVEMENT', kind: 'move_sprint', count: 2, prefix: 'move_sprint', tags: ['movement', 'sprint', 'wind'] },
    { cat: 'MOVEMENT', kind: 'move_armor', count: 2, prefix: 'move_armor', tags: ['movement', 'armor', 'foley'] },
    { cat: 'MAGIC', kind: 'magic_fire', count: 3, prefix: 'magic_fire', tags: ['magic', 'fire', 'elemental'] },
    { cat: 'MAGIC', kind: 'magic_ice', count: 3, prefix: 'magic_ice', tags: ['magic', 'ice', 'crystal'] },
    { cat: 'MAGIC', kind: 'magic_lightning', count: 3, prefix: 'magic_lightning', tags: ['magic', 'lightning', 'storm'] },
    { cat: 'MAGIC', kind: 'magic_void', count: 2, prefix: 'magic_void', tags: ['magic', 'void', 'black_hole'] },
    { cat: 'MAGIC', kind: 'magic_time', count: 2, prefix: 'magic_time', tags: ['magic', 'time', 'crystal'] },
    { cat: 'MAGIC', kind: 'magic_holy', count: 2, prefix: 'magic_holy', tags: ['magic', 'holy', 'beam'] },
    { cat: 'WEATHER', kind: 'weather_rain', count: 2, prefix: 'weather_rain', tags: ['weather', 'rain', 'loop'] },
    { cat: 'WEATHER', kind: 'weather_wind', count: 3, prefix: 'weather_wind', tags: ['weather', 'wind', 'loop'] },
    { cat: 'WEATHER', kind: 'weather_thunder', count: 3, prefix: 'weather_thunder', tags: ['weather', 'thunder', 'storm'] },
    { cat: 'ENVIRONMENT', kind: 'env_lava', count: 2, prefix: 'env_lava', tags: ['environment', 'lava', 'loop'] },
    { cat: 'ENVIRONMENT', kind: 'env_cave', count: 2, prefix: 'env_cave', tags: ['environment', 'cave', 'loop'] },
    { cat: 'ENVIRONMENT', kind: 'env_river', count: 2, prefix: 'env_river', tags: ['environment', 'river', 'loop'] },
    { cat: 'ENVIRONMENT', kind: 'env_crumble', count: 2, prefix: 'env_crumble', tags: ['environment', 'crumble', 'debris'] },
    { cat: 'CINEMATIC', kind: 'cinematic_riser', count: 2, prefix: 'cine_riser', tags: ['cinematic', 'riser'] },
    { cat: 'CINEMATIC', kind: 'cinematic_drop', count: 2, prefix: 'cine_drop', tags: ['cinematic', 'drop', 'impact'] },
    { cat: 'MUSIC', kind: 'music_loop', count: 2, prefix: 'battle_stem', tags: ['music', 'loop', 'techno_war'] },
  ];

  let procSfxCount = 0;
  for (const spec of procSfxSpecs) {
    for (let i = 0; i < spec.count; i++) {
      procSfxCount++;
      const id = `${spec.prefix}_${String(i + 1).padStart(2, '0')}`;
      const wavRel = `AUDIO/GENERATED/${id}.wav`;
      const oggRel = `AUDIO/${spec.cat}/${id}.ogg`;
      const wavAbs = path.join(ROOT, wavRel);
      const oggAbs = path.join(ROOT, oggRel);

      const { L, R, stats } = synthesizeSfxRecipe(spec.kind, procSfxCount * 3 + i);
      writeWav24(wavAbs, L, R);

      const entry = {
        id,
        name: `${spec.prefix.replace(/_/g, ' ').toUpperCase()} #${i + 1}`,
        category: spec.cat,
        subCategory: spec.kind,
        tags: spec.tags,
        wavPath: wavRel,
        oggPath: oggRel,
        sampleRate: SR,
        bitDepth: 24,
        channels: 2,
        durationSec: stats.durationSec,
        peakDb: stats.peakDb,
        rmsDb: stats.rmsDb,
        lufsApprox: stats.lufsApprox,
        phaseCorr: stats.phaseCorr,
        source: 'Procedural 48kHz DSP Engine (Original)',
        license: 'CC0 1.0 Universal (Original Synthesis)',
        commercialRights: true,
        priority: spec.cat === 'BOSSES' || spec.cat === 'CINEMATIC' ? 9 : 6,
        sha256: hashFile(wavAbs),
      };
      manifest.push(entry);
      licenseEntries.push({
        assetId: id,
        filename: `${id}.ogg`,
        source: entry.source,
        sourceUrl: 'local://scripts/build_audio_library.mjs',
        author: 'Omega Realm Audio DSP Pipeline',
        license: entry.license,
        commercialRights: true,
        attributionRequired: false,
        auditDate: AUDIT_DATE,
        sha256: entry.sha256,
      });
      oggJobs.push({ inPath: wavAbs, outPath: oggAbs, quality: '5' });
    }
  }

  // D. Import curated VERIFIED CC0 audio files from Mcamento8/open-game-sfx-index
  console.log('[AudioBuilder] Importing curated verified CC0 SFX from GitHub (open-game-sfx-index)...');
  const cc0ImportRules = [
    {
      cat: 'FOOTSTEPS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'impact-sounds'),
      match: /^footstep_(grass|snow|concrete|wood|carpet)_00[0-2]\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney Impact Sounds (CC0)',
      url: 'https://kenney.nl/assets/impact-sounds',
      tags: ['footsteps', 'kenney', 'cc0'],
      limit: 15,
    },
    {
      cat: 'FOOTSTEPS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-footsteps'),
      match: /\.(ogg|wav)$/i,
      author: 'TinyWorlds (OpenGameArt)',
      pack: 'Different Steps (CC0)',
      url: 'https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud',
      tags: ['footsteps', 'oga', 'cc0'],
      limit: 8,
    },
    {
      cat: 'IMPACTS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'impact-sounds'),
      match: /^impact(Plate_heavy|Metal_heavy|Bell_heavy|Mining|Punch_heavy|Soft_heavy|Wood_heavy)_00[0-2]\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney Impact Sounds (CC0)',
      url: 'https://kenney.nl/assets/impact-sounds',
      tags: ['impact', 'armor', 'metal', 'kenney', 'cc0'],
      limit: 21,
    },
    {
      cat: 'COMBAT',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-hits-punches'),
      match: /\.(flac|wav|ogg)$/i,
      author: 'qubodup (OpenGameArt)',
      pack: '37 Hits/Punches (CC0)',
      url: 'https://opengameart.org/content/37-hitspunches',
      tags: ['combat', 'punch', 'hit', 'oga', 'cc0'],
      limit: 18,
    },
    {
      cat: 'COMBAT',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-battle', 'battle_sound_effects'),
      match: /\.(wav|ogg)$/i,
      author: 'Ogrebane (OpenGameArt)',
      pack: 'Battle Sound Effects (CC0)',
      url: 'https://opengameart.org/content/battle-sound-effects',
      tags: ['combat', 'swish', 'bow', 'oga', 'cc0'],
      limit: 4,
    },
    {
      cat: 'WEAPONS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'rpg-audio'),
      match: /^(knifeSlice|chop|metalClick|metalLatch|cloth[1-2]|beltHandle1)\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney RPG Audio (CC0)',
      url: 'https://kenney.nl/assets/rpg-audio',
      tags: ['weapons', 'blade', 'armor', 'kenney', 'cc0'],
      limit: 8,
    },
    {
      cat: 'WEAPONS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-rpg-pack', 'RPG Sound Pack', 'battle'),
      match: /\.(wav|ogg)$/i,
      author: 'artisticdude (OpenGameArt)',
      pack: 'RPG Sound Pack (CC0)',
      url: 'https://opengameart.org/content/rpg-sound-pack',
      tags: ['weapons', 'sword', 'battle', 'oga', 'cc0'],
      limit: 12,
    },
    {
      cat: 'MONSTERS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-rpg-pack', 'RPG Sound Pack', 'NPC', 'giant'),
      match: /\.(wav|ogg)$/i,
      author: 'artisticdude (OpenGameArt)',
      pack: 'RPG Sound Pack — Giant (CC0)',
      url: 'https://opengameart.org/content/rpg-sound-pack',
      tags: ['monster', 'giant', 'boss', 'roar', 'cc0'],
      limit: 5,
    },
    {
      cat: 'MONSTERS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-rpg-pack', 'RPG Sound Pack', 'NPC', 'gutteral beast'),
      match: /\.(wav|ogg)$/i,
      author: 'artisticdude (OpenGameArt)',
      pack: 'RPG Sound Pack — Gutteral Beast (CC0)',
      url: 'https://opengameart.org/content/rpg-sound-pack',
      tags: ['monster', 'beast', 'growl', 'cc0'],
      limit: 10,
    },
    {
      cat: 'MONSTERS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-rpg-pack', 'RPG Sound Pack', 'NPC', 'ogre'),
      match: /\.(wav|ogg)$/i,
      author: 'artisticdude (OpenGameArt)',
      pack: 'RPG Sound Pack — Ogre (CC0)',
      url: 'https://opengameart.org/content/rpg-sound-pack',
      tags: ['monster', 'ogre', 'roar', 'cc0'],
      limit: 5,
    },
    {
      cat: 'MONSTERS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-zombies', 'zombies'),
      match: /^zombie-([1-8])\.wav$/i,
      author: 'artisticdude (OpenGameArt)',
      pack: 'Zombies Sound Pack (CC0)',
      url: 'https://opengameart.org/content/zombies-sound-pack',
      tags: ['monster', 'undead', 'growl', 'cc0'],
      limit: 8,
    },
    {
      cat: 'EXPLOSIONS',
      sourceDir: path.join(OPEN_SFX_ROOT, 'sci-fi-sounds'),
      match: /^(explosionCrunch|lowFrequency_explosion)_00[0-4]\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney Sci-Fi Sounds (CC0)',
      url: 'https://kenney.nl/assets/sci-fi-sounds',
      tags: ['explosion', 'boom', 'kenney', 'cc0'],
      limit: 10,
    },
    {
      cat: 'MAGIC',
      sourceDir: path.join(OPEN_SFX_ROOT, 'sci-fi-sounds'),
      match: /^(forceField|laserLarge|thrusterFire)_00[0-2]\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney Sci-Fi Sounds (CC0)',
      url: 'https://kenney.nl/assets/sci-fi-sounds',
      tags: ['magic', 'energy', 'laser', 'kenney', 'cc0'],
      limit: 9,
    },
    {
      cat: 'UI',
      sourceDir: path.join(OPEN_SFX_ROOT, 'ui-audio'),
      match: /^(click[1-3]|switch[1-2]|rollover[1-2])\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney UI Audio (CC0)',
      url: 'https://kenney.nl/assets/ui-audio',
      tags: ['ui', 'click', 'kenney', 'cc0'],
      limit: 7,
    },
    {
      cat: 'UI',
      sourceDir: path.join(OPEN_SFX_ROOT, 'oga-levelup-powerup'),
      match: /\.(wav|ogg)$/i,
      author: 'wobbleboxx (OpenGameArt)',
      pack: 'Level Up / Power Up (CC0)',
      url: 'https://opengameart.org/content/level-up-power-up-coin-get-13-sounds',
      tags: ['ui', 'level_up', 'powerup', 'cc0'],
      limit: 6,
    },
    {
      cat: 'VOICE',
      sourceDir: path.join(OPEN_SFX_ROOT, 'voiceover-pack-fighter'),
      match: /(fight|round|ko|winner|you_win|you_lose|power_up|critical|combo|ready|begin|battle_mode)\.ogg$/i,
      author: 'Kenney (kenney.nl)',
      pack: 'Kenney Voiceover Pack Fighter (CC0)',
      url: 'https://kenney.nl/assets/voiceover-pack-fighter',
      tags: ['voice', 'announcer', 'kenney', 'cc0'],
      limit: 10,
    },
  ];

  const seenImportedSha = new Set();
  let importedCount = 0;
  let skippedDupCount = 0;
  for (const rule of cc0ImportRules) {
    if (!fs.existsSync(rule.sourceDir)) {
      console.warn(`[AudioBuilder] Skip missing CC0 dir: ${rule.sourceDir}`);
      continue;
    }
    const files = fs
      .readdirSync(rule.sourceDir)
      .filter((f) => rule.match.test(f))
      .sort()
      .slice(0, rule.limit);

    for (const file of files) {
      const srcAbs = path.join(rule.sourceDir, file);
      const fileSha = hashFile(srcAbs);
      if (seenImportedSha.has(fileSha)) {
        skippedDupCount++;
        continue;
      }
      seenImportedSha.add(fileSha);
      importedCount++;
      const safeSlug = file
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const id = `cc0_${rule.cat.toLowerCase()}_${safeSlug}`;
      const oggRel = `AUDIO/${rule.cat}/${id}.ogg`;
      const oggAbs = path.join(ROOT, oggRel);

      const entry = {
        id,
        name: `[CC0] ${file.replace(/\.[^.]+$/, '')}`,
        category: rule.cat,
        subCategory: rule.pack,
        tags: rule.tags,
        oggPath: oggRel,
        sampleRate: SR,
        channels: 2,
        source: `open-game-sfx-index / ${rule.pack}`,
        license: 'CC0 1.0 Universal',
        commercialRights: true,
        priority: rule.cat === 'MONSTERS' || rule.cat === 'EXPLOSIONS' ? 8 : 5,
        sha256: fileSha,
      };
      manifest.push(entry);
      licenseEntries.push({
        assetId: id,
        filename: `${id}.ogg`,
        originalFile: file,
        source: entry.source,
        sourceUrl: rule.url,
        author: rule.author,
        license: 'CC0 1.0 Universal',
        commercialRights: true,
        attributionRequired: false,
        auditDate: AUDIT_DATE,
        sha256: entry.sha256,
      });
      oggJobs.push({ inPath: srcAbs, outPath: oggAbs, quality: '5' });
    }
  }

  // E. Convert all WAV/CC0 assets to 48 kHz OGG Vorbis in parallel using ffmpeg
  console.log(`[AudioBuilder] Encoding ${oggJobs.length} OGG Vorbis runtime files (48 kHz, parallel x8)...`);
  await runPool(oggJobs, 8, async (job) => {
    await convertToOgg(job.inPath, job.outPath, job.quality);
  });

  // Update preview copy of top 3 showcase assets in AUDIO/PREVIEWS/
  const previewPicks = ['kick_001', 'kick_111', 'bass_051', 'bass_121', 'boss_roar_01', 'cine_drop_01'];
  for (const pid of previewPicks) {
    const found = manifest.find((m) => m.id === pid);
    if (found && fs.existsSync(path.join(ROOT, found.oggPath))) {
      fs.copyFileSync(path.join(ROOT, found.oggPath), path.join(AUDIO_ROOT, 'PREVIEWS', `${pid}.ogg`));
    }
  }

  // F. Write searchable manifest JSON + compact browser index + license manifests
  const summary = {
    generatedAt: new Date().toISOString(),
    sampleRate: SR,
    masterFormat: '48kHz 24-bit PCM WAV (pcm_s24le)',
    runtimeFormat: '48kHz OGG Vorbis (libvorbis q5)',
    counts: {
      totalAssets: manifest.length,
      kicks: kickCount,
      basses: bassCount,
      proceduralSfx: procSfxCount,
      importedCc0Sfx: importedCount,
    },
    kickCategories: KICK_CATEGORIES.map((c) => ({ slug: c.slug, label: c.label, count: 10 })),
    bassCategories: BASS_CATEGORIES.map((c) => ({ slug: c.slug, label: c.label, count: 10 })),
  };

  fs.writeFileSync(
    path.join(AUDIO_ROOT, 'METADATA', 'audio_manifest.json'),
    JSON.stringify({ summary, assets: manifest }, null, 2),
  );

  // Compact runtime bank index for instant browser loading
  const compactAssets = manifest.map((a) => ({
    id: a.id,
    name: a.name,
    category: a.category,
    subCategory: a.subCategory,
    tags: a.tags,
    oggUrl: `/${a.oggPath}`,
    wavUrl: a.wavPath ? `/${a.wavPath}` : undefined,
    durationSec: a.durationSec,
    peakDb: a.peakDb,
    rmsDb: a.rmsDb,
    license: a.license,
    priority: a.priority,
  }));
  fs.writeFileSync(
    path.join(AUDIO_ROOT, 'METADATA', 'audio_bank_index.json'),
    JSON.stringify({ summary, assets: compactAssets }),
  );

  // License manifest JSON + Markdown
  const verifiedRepos = [
    {
      repo: 'Mcamento8/open-game-sfx-index',
      url: 'https://github.com/Mcamento8/open-game-sfx-index',
      license: 'MIT (index/code) + CC0 1.0 Universal (1,451 mirrored Kenney/OGA audio files)',
      usedInBuild: true,
      importedCount,
      notes: 'Verified ATTRIBUTION.md & SOURCES.md; Sonniss GDC & Freesound excluded by repo policy.',
    },
    {
      repo: 'maximilianfeix/plinkfx',
      url: 'https://github.com/maximilianfeix/plinkfx',
      license: 'MIT (code) + CC0 1.0 Universal (LICENSE-SOUNDS for 303 procedural sounds)',
      usedInBuild: false,
      importedCount: 0,
      notes: 'Verified CC0 sound definitions; kept documented as optional retro/SFX expansion reference.',
    },
    {
      repo: 'rudqlsdla/foleykit',
      url: 'https://github.com/rudqlsdla/foleykit',
      license: 'MIT (code) + CC0 1.0 Universal (335 procedural sounds)',
      usedInBuild: false,
      importedCount: 0,
      notes: 'Verified CC0 licence for generated sounds; documented as expansion reference.',
    },
    {
      repo: 'sindriax/blip8-sounds',
      url: 'https://github.com/sindriax/blip8-sounds',
      license: 'CC0 1.0 Universal (generator & outputs; brand/ art excluded)',
      usedInBuild: false,
      importedCount: 0,
      notes: 'Verified CC0; chiptune aesthetic not selected for realistic AAA fantasy war mix.',
    },
    {
      repo: 'GeorgeQLe/assets-sfx-combat',
      url: 'https://github.com/GeorgeQLe/assets-sfx-combat',
      license: 'Bundles Kenney Impact Sounds & RPG Audio (CC0)',
      usedInBuild: false,
      importedCount: 0,
      notes: 'Overlaps with open-game-sfx-index Kenney packs; skipped to avoid duplicates.',
    },
  ];

  fs.writeFileSync(
    path.join(AUDIO_ROOT, 'LICENSES', 'ASSET_LICENSE_MANIFEST.json'),
    JSON.stringify({ auditDate: AUDIT_DATE, verifiedRepos, assets: licenseEntries }, null, 2),
  );

  const mdLines = [
    '# ASSET LICENSE MANIFEST',
    '',
    `Audit Date: ${AUDIT_DATE}`,
    '',
    '## Verified Open-Source GitHub Repositories',
    '| Repository | License | Used | Imported Files | Notes |',
    '|---|---|---:|---:|---|',
    ...verifiedRepos.map((r) => `| [${r.repo}](${r.url}) | ${r.license} | ${r.usedInBuild ? 'YES' : 'Audited'} | ${r.importedCount} | ${r.notes} |`),
    '',
    '## Summary Counts',
    `- **Total Manifested Assets**: ${manifest.length}`,
    `- **Kicks (48 kHz 24-bit WAV + OGG)**: ${kickCount}`,
    `- **Basses (48 kHz 24-bit WAV + OGG)**: ${bassCount}`,
    `- **Procedural Fantasy SFX (48 kHz 24-bit WAV + OGG)**: ${procSfxCount}`,
    `- **Imported Verified CC0 SFX (48 kHz OGG)**: ${importedCount}`,
    '',
    'All included assets are **CC0 1.0 Universal / public-domain dedicated** with commercial rights permitted and no mandatory attribution.',
  ];
  fs.writeFileSync(path.join(AUDIO_ROOT, 'LICENSES', 'ASSET_LICENSE_MANIFEST.md'), mdLines.join('\n'));

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[AudioBuilder] DONE in ${elapsed}s!`);
  console.log(JSON.stringify(summary.counts, null, 2));
}

main().catch((err) => {
  console.error('[AudioBuilder] FATAL:', err);
  process.exit(1);
});
