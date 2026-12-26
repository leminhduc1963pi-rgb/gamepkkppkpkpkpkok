export type DspPresetId =
  | 'cinema_atmos'
  | 'competitive_crisp'
  | 'youtube_lufs'
  | 'subwoofer_theater'
  | 'headphone_binaural';

export interface DspMasteringSettings {
  presetId: DspPresetId;
  lowBandDb: number;       // -6 .. +6 dB
  midBandDb: number;       // -6 .. +6 dB
  highBandDb: number;      // -6 .. +6 dB
  stereoWidthPct: number;  // 0 .. 150 %
  subExciterPct: number;   // 0 .. 100 %
  tapeWarmthDrive: number; // 0 .. 100 %
  lufsStabilizer: boolean;
  dynamicSpeechEq: boolean;
  multibandEnabled: boolean;
  workletEnabled: boolean;
}

export interface DspPresetDefinition {
  id: DspPresetId;
  name: string;
  shortDesc: string;
  settings: Omit<DspMasteringSettings, 'presetId'>;
}

export interface DspTelemetrySnapshot {
  engineMode: 'worklet' | 'native_dsp';
  workletSupported: boolean;
  workletActive: boolean;
  truePeakDb: number;
  rmsLufs: number;
  gainReductionDb: number;
  stereoCorrelation: number; // -1 .. +1
  leftPeakDb: number;
  rightPeakDb: number;
  agcGainDb: number;
  speechCarveDb: number;
  mudNotchDb: number;
  antiClipEvents: number;
}

// Bumped to v3 so audio starts in 100% transparent Reference Pure mode matching the reference repo.
const STORAGE_KEY = 'omega_audio_dsp_studio_v3';

export const DSP_MASTERING_PRESETS: DspPresetDefinition[] = [
  {
    id: 'cinema_atmos',
    name: 'Reference Pure',
    shortDesc: 'Giữ nguyên 100% chất âm gốc trong trẻo, uy lực',
    settings: {
      lowBandDb: 0.0,
      midBandDb: 0.0,
      highBandDb: 0.0,
      stereoWidthPct: 100,
      subExciterPct: 0,
      tapeWarmthDrive: 0,
      lufsStabilizer: false,
      dynamicSpeechEq: false,
      multibandEnabled: false,
      workletEnabled: false,
    },
  },
  {
    id: 'competitive_crisp',
    name: 'Competitive Crisp',
    shortDesc: 'Tăng nhẹ độ nét tiếng đánh & thoại, gọn trầm',
    settings: {
      lowBandDb: -1.4,
      midBandDb: 1.2,
      highBandDb: 2.0,
      stereoWidthPct: 105,
      subExciterPct: 0,
      tapeWarmthDrive: 0,
      lufsStabilizer: false,
      dynamicSpeechEq: true,
      multibandEnabled: true,
      workletEnabled: false,
    },
  },
  {
    id: 'youtube_lufs',
    name: 'YouTube -14 LUFS',
    shortDesc: 'Cân bằng quay video, giữ thoáng & rõ chi tiết',
    settings: {
      lowBandDb: -0.2,
      midBandDb: 0.6,
      highBandDb: 1.2,
      stereoWidthPct: 100,
      subExciterPct: 0,
      tapeWarmthDrive: 0,
      lufsStabilizer: true,
      dynamicSpeechEq: true,
      multibandEnabled: true,
      workletEnabled: true,
    },
  },
  {
    id: 'subwoofer_theater',
    name: 'Punchy Sub',
    shortDesc: 'Nhấn lực dậm đất gọn chắc & giữ tiếng nổ sáng',
    settings: {
      lowBandDb: 1.2,
      midBandDb: 0.2,
      highBandDb: 1.4,
      stereoWidthPct: 106,
      subExciterPct: 28,
      tapeWarmthDrive: 8,
      lufsStabilizer: false,
      dynamicSpeechEq: true,
      multibandEnabled: true,
      workletEnabled: false,
    },
  },
  {
    id: 'headphone_binaural',
    name: 'Headphone Binaural',
    shortDesc: 'Trường âm tai nghe rộng 124%, sắc nét',
    settings: {
      lowBandDb: 0.0,
      midBandDb: 0.4,
      highBandDb: 1.6,
      stereoWidthPct: 124,
      subExciterPct: 0,
      tapeWarmthDrive: 0,
      lufsStabilizer: false,
      dynamicSpeechEq: true,
      multibandEnabled: true,
      workletEnabled: false,
    },
  },
];

export const DEFAULT_DSP_SETTINGS: DspMasteringSettings = {
  presetId: 'cinema_atmos',
  ...DSP_MASTERING_PRESETS[0].settings,
};

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function dbToGain(db: number): number {
  return Math.pow(10, clamp(db, -36, 18) / 20);
}

function gainToDb(g: number): number {
  if (!Number.isFinite(g) || g <= 0.00001) return -60;
  return clamp(20 * Math.log10(g), -60, 12);
}

/**
 * Self-contained AudioWorkletProcessor registered via Blob URL on the dedicated audio thread.
 * Transparent mastering stage: fast DC offset blocker, subtle soft-knee saturation (only when drive > 1),
 * fast-release true-peak ceiling guard (-1.0 dBFS), and stereo L/R RMS, Peak, GR & correlation metering.
 */
const WORKLET_PROCESSOR_CODE = `
class OmegaMasterDspProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'drive', defaultValue: 1.04, minValue: 1.0, maxValue: 1.6, automationRate: 'k-rate' },
      { name: 'ceiling', defaultValue: 0.891, minValue: 0.5, maxValue: 0.98, automationRate: 'k-rate' },
      { name: 'enabled', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.dcX0 = 0; this.dcY0 = 0;
    this.dcX1 = 0; this.dcY1 = 0;
    this.envPeak = 1.0;
    this.sumL2 = 0; this.sumR2 = 0; this.sumLR = 0;
    this.peakL = 0; this.peakR = 0;
    this.maxGrDb = 0;
    this.samplesAcc = 0;
    this.reportInterval = Math.max(1024, Math.floor(sampleRate * 0.06));
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const n = output[0].length;
    if (!input || input.length === 0) {
      for (let ch = 0; ch < output.length; ch++) output[ch].fill(0);
      return true;
    }

    const inL = input[0];
    const inR = input.length > 1 ? input[1] : input[0];
    const outL = output[0];
    const outR = output.length > 1 ? output[1] : output[0];

    const drive = parameters.drive[0];
    const ceiling = parameters.ceiling[0];
    const active = parameters.enabled[0] > 0.5;
    const norm = Math.tanh(drive);
    const dcR = 0.995;
    // Fast 38ms release so transient explosions never duck or smear the next hit!
    const releaseCoeff = Math.exp(-1 / (sampleRate * 0.038));

    for (let i = 0; i < n; i++) {
      let l = inL[i];
      let r = inR[i];
      if (!Number.isFinite(l)) l = 0;
      if (!Number.isFinite(r)) r = 0;

      if (active) {
        // 1. Clean DC Offset Blocker
        const dl = l - this.dcX0 + dcR * this.dcY0;
        this.dcX0 = l; this.dcY0 = dl; l = dl;
        const dr = r - this.dcX1 + dcR * this.dcY1;
        this.dcX1 = r; this.dcY1 = dr; r = dr;

        // 2. Subtle analog warmth only when user raises drive
        if (drive > 1.015) {
          l = Math.tanh(l * drive) / norm;
          r = Math.tanh(r * drive) / norm;
        }

        // 3. Fast-release True-Peak ceiling guard (-1.0 dBFS)
        const absMax = Math.max(Math.abs(l), Math.abs(r));
        const targetGain = absMax > ceiling ? ceiling / absMax : 1.0;
        if (targetGain < this.envPeak) {
          this.envPeak = targetGain;
        } else {
          this.envPeak = releaseCoeff * this.envPeak + (1 - releaseCoeff) * targetGain;
        }
        l *= this.envPeak;
        r *= this.envPeak;
        const grDb = this.envPeak < 0.999 ? -20 * Math.log10(Math.max(0.05, this.envPeak)) : 0;
        if (grDb > this.maxGrDb) this.maxGrDb = grDb;
      }

      if (l > 0.98) l = 0.98; else if (l < -0.98) l = -0.98;
      if (r > 0.98) r = 0.98; else if (r < -0.98) r = -0.98;

      outL[i] = l;
      if (outR !== outL) outR[i] = r;

      const al = Math.abs(l);
      const ar = Math.abs(r);
      if (al > this.peakL) this.peakL = al;
      if (ar > this.peakR) this.peakR = ar;
      this.sumL2 += l * l;
      this.sumR2 += r * r;
      this.sumLR += l * r;
    }

    this.samplesAcc += n;
    if (this.samplesAcc >= this.reportInterval) {
      const inv = 1 / this.samplesAcc;
      const rmsL = Math.sqrt(this.sumL2 * inv);
      const rmsR = Math.sqrt(this.sumR2 * inv);
      const denom = Math.sqrt(Math.max(1e-12, this.sumL2 * this.sumR2));
      const corr = this.sumL2 + this.sumR2 > 1e-8 ? Math.max(-1, Math.min(1, this.sumLR / denom)) : 1;
      this.port.postMessage({
        peakL: this.peakL,
        peakR: this.peakR,
        rms: (rmsL + rmsR) * 0.5,
        corr,
        grDb: this.maxGrDb,
      });
      this.sumL2 = 0; this.sumR2 = 0; this.sumLR = 0;
      this.peakL = 0; this.peakR = 0; this.maxGrDb = 0;
      this.samplesAcc = 0;
    }
    return true;
  }
}
registerProcessor('omega-master-dsp-worklet', OmegaMasterDspProcessor);
`;

export class AudioDspStudio {
  private settings: DspMasteringSettings;
  private ctx: AudioContext | null = null;
  private workletSupported = false;
  private workletActive = false;
  private workletLoadedCtx = new WeakSet<AudioContext>();
  private workletNode: AudioWorkletNode | null = null;
  private workletFallbackShaper: WaveShaperNode | null = null;
  private workletUrl: string | null = null;

  // Dynamic Anti-Mud Notch (205 Hz) & Speech/Vocal Priority EQ (1.85 kHz)
  private mudNotchEq: BiquadFilterNode | null = null;
  private speechCarveEq: BiquadFilterNode | null = null;

  // Tight Sub-Bass Focus (58 Hz) & Transient Presence Clarity (3.3 kHz)
  private subExciterLow: BiquadFilterNode | null = null;
  private clarityPresenceEq: BiquadFilterNode | null = null;

  // Phase-Coherent Series 3-Band Mastering EQ (zero crossover comb-filtering or phase boom!)
  private lowBandEq: BiquadFilterNode | null = null;
  private midBandEq: BiquadFilterNode | null = null;
  private highBandEq: BiquadFilterNode | null = null;

  // Mid/Side Stereo Imaging Matrix
  private msMidGain: GainNode | null = null;
  private msSideGainL: GainNode | null = null;
  private msSideGainR: GainNode | null = null;

  // Gentle -14 LUFS Loudness Stabilizer (AGC, never pumps quiet tails up)
  private agcGain: GainNode | null = null;
  private currentAgcDb = 0;
  private currentSpeechCarveDb = 0;
  private currentMudNotchDb = 0;

  // Real-time Metering Analysers (always active fallback + visualizer source)
  private vizAnalyser: AnalyserNode | null = null;
  private meterAnalyserL: AnalyserNode | null = null;
  private meterAnalyserR: AnalyserNode | null = null;
  private meterBufL: Float32Array<ArrayBuffer> | null = null;
  private meterBufR: Float32Array<ArrayBuffer> | null = null;

  private telemetry: DspTelemetrySnapshot = {
    engineMode: 'native_dsp',
    workletSupported: false,
    workletActive: false,
    truePeakDb: -60,
    rmsLufs: -60,
    gainReductionDb: 0,
    stereoCorrelation: 1,
    leftPeakDb: -60,
    rightPeakDb: -60,
    agcGainDb: 0,
    speechCarveDb: 0,
    mudNotchDb: 0,
    antiClipEvents: 0,
  };
  private lastWorkletMsgMs = 0;
  private disposed = false;

  constructor() {
    this.settings = this.loadSettings();
    this.workletSupported =
      typeof window !== 'undefined' &&
      typeof AudioWorkletNode !== 'undefined' &&
      typeof Blob !== 'undefined' &&
      typeof URL !== 'undefined';
    this.telemetry.workletSupported = this.workletSupported;
  }

  private loadSettings(): DspMasteringSettings {
    try {
      if (typeof localStorage === 'undefined') return { ...DEFAULT_DSP_SETTINGS };
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_DSP_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<DspMasteringSettings>;
      return {
        ...DEFAULT_DSP_SETTINGS,
        ...parsed,
        lowBandDb: clamp(Number(parsed.lowBandDb ?? DEFAULT_DSP_SETTINGS.lowBandDb), -6, 6),
        midBandDb: clamp(Number(parsed.midBandDb ?? DEFAULT_DSP_SETTINGS.midBandDb), -6, 6),
        highBandDb: clamp(Number(parsed.highBandDb ?? DEFAULT_DSP_SETTINGS.highBandDb), -6, 6),
        stereoWidthPct: clamp(Number(parsed.stereoWidthPct ?? DEFAULT_DSP_SETTINGS.stereoWidthPct), 0, 150),
        subExciterPct: clamp(Number(parsed.subExciterPct ?? DEFAULT_DSP_SETTINGS.subExciterPct), 0, 100),
        tapeWarmthDrive: clamp(Number(parsed.tapeWarmthDrive ?? DEFAULT_DSP_SETTINGS.tapeWarmthDrive), 0, 100),
        lufsStabilizer: Boolean(parsed.lufsStabilizer ?? DEFAULT_DSP_SETTINGS.lufsStabilizer),
        dynamicSpeechEq: Boolean(parsed.dynamicSpeechEq ?? DEFAULT_DSP_SETTINGS.dynamicSpeechEq),
        multibandEnabled: Boolean(parsed.multibandEnabled ?? DEFAULT_DSP_SETTINGS.multibandEnabled),
        workletEnabled: Boolean(parsed.workletEnabled ?? DEFAULT_DSP_SETTINGS.workletEnabled),
      };
    } catch {
      return { ...DEFAULT_DSP_SETTINGS };
    }
  }

  private saveSettings() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  public getSettings(): DspMasteringSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<DspMasteringSettings>): DspMasteringSettings {
    this.settings = {
      ...this.settings,
      ...patch,
    };
    this.settings.lowBandDb = clamp(this.settings.lowBandDb, -6, 6);
    this.settings.midBandDb = clamp(this.settings.midBandDb, -6, 6);
    this.settings.highBandDb = clamp(this.settings.highBandDb, -6, 6);
    this.settings.stereoWidthPct = clamp(this.settings.stereoWidthPct, 0, 150);
    this.settings.subExciterPct = clamp(this.settings.subExciterPct, 0, 100);
    this.settings.tapeWarmthDrive = clamp(this.settings.tapeWarmthDrive, 0, 100);
    this.saveSettings();
    this.applySettingsToGraph();
    return this.getSettings();
  }

  public applyPreset(presetId: DspPresetId): DspMasteringSettings {
    const preset = DSP_MASTERING_PRESETS.find((p) => p.id === presetId) ?? DSP_MASTERING_PRESETS[0];
    this.settings = {
      presetId: preset.id,
      ...preset.settings,
    };
    this.saveSettings();
    this.applySettingsToGraph();
    return this.getSettings();
  }

  private makeWarmthCurve(drivePct: number): Float32Array<ArrayBuffer> {
    const len = 1024;
    const buf = new ArrayBuffer(len * 4);
    const curve = new Float32Array(buf);
    const drive = 1.0 + clamp(drivePct, 0, 100) * 0.0045;
    const norm = Math.tanh(drive);
    for (let i = 0; i < len; i++) {
      const x = (i * 2) / (len - 1) - 1;
      curve[i] = drive <= 1.015 ? x : Math.tanh(x * drive) / norm;
    }
    return curve;
  }

  /**
   * Builds a transparent, phase-coherent mastering chain with ZERO parallel crossover phase distortion
   * or stacked mud boom, keeping every explosion's transient punch crisp and distinct.
   */
  public attachGraph(ctx: AudioContext, input: AudioNode, output: AudioNode): AudioNode {
    this.disposed = false;
    this.ctx = ctx;
    this.workletActive = false;
    this.workletNode = null;
    const now = ctx.currentTime;

    let tail: AudioNode = input;

    // Stage 1: Dynamic Anti-Mud Cleanup (205 Hz) & Vocal/Dialogue Clarity Carve (1.85 kHz)
    if (typeof ctx.createBiquadFilter === 'function') {
      try {
        const mudNotch = ctx.createBiquadFilter();
        mudNotch.type = 'peaking';
        mudNotch.frequency.setValueAtTime(205, now);
        mudNotch.Q.setValueAtTime(1.15, now);
        mudNotch.gain.setValueAtTime(0, now);

        const speechCarve = ctx.createBiquadFilter();
        speechCarve.type = 'peaking';
        speechCarve.frequency.setValueAtTime(1850, now);
        speechCarve.Q.setValueAtTime(1.0, now);
        speechCarve.gain.setValueAtTime(0, now);

        tail.connect(mudNotch);
        mudNotch.connect(speechCarve);
        tail = speechCarve;
        this.mudNotchEq = mudNotch;
        this.speechCarveEq = speechCarve;
      } catch {
        this.mudNotchEq = null;
        this.speechCarveEq = null;
      }
    }

    // Stage 2: Tight Sub-Bass Focus (58 Hz) & Explosion Transient Presence Lift (3.3 kHz)
    if (typeof ctx.createBiquadFilter === 'function') {
      try {
        const subShelf = ctx.createBiquadFilter();
        subShelf.type = 'lowshelf';
        subShelf.frequency.setValueAtTime(58, now);
        subShelf.gain.setValueAtTime(0, now);

        const clarity = ctx.createBiquadFilter();
        clarity.type = 'peaking';
        clarity.frequency.setValueAtTime(3300, now);
        clarity.Q.setValueAtTime(0.85, now);
        clarity.gain.setValueAtTime(0, now);

        tail.connect(subShelf);
        subShelf.connect(clarity);
        tail = clarity;
        this.subExciterLow = subShelf;
        this.clarityPresenceEq = clarity;
      } catch {
        this.subExciterLow = null;
        this.clarityPresenceEq = null;
      }
    }

    // Stage 3: Phase-Coherent Series 3-Band Mastering EQ (NO parallel crossover comb filtering!)
    if (typeof ctx.createBiquadFilter === 'function') {
      try {
        const lowEq = ctx.createBiquadFilter();
        lowEq.type = 'lowshelf';
        lowEq.frequency.setValueAtTime(105, now);
        lowEq.gain.setValueAtTime(0, now);

        const midEq = ctx.createBiquadFilter();
        midEq.type = 'peaking';
        midEq.frequency.setValueAtTime(1450, now);
        midEq.Q.setValueAtTime(0.8, now);
        midEq.gain.setValueAtTime(0, now);

        const highEq = ctx.createBiquadFilter();
        highEq.type = 'highshelf';
        highEq.frequency.setValueAtTime(4600, now);
        highEq.gain.setValueAtTime(0, now);

        tail.connect(lowEq).connect(midEq).connect(highEq);
        tail = highEq;
        this.lowBandEq = lowEq;
        this.midBandEq = midEq;
        this.highBandEq = highEq;
      } catch {
        this.lowBandEq = this.midBandEq = this.highBandEq = null;
      }
    }

    // Stage 4: Mid/Side Stereo Imaging Matrix
    if (
      typeof ctx.createChannelSplitter === 'function' &&
      typeof ctx.createChannelMerger === 'function'
    ) {
      try {
        const splitter = ctx.createChannelSplitter(2);
        const merger = ctx.createChannelMerger(2);

        const gLL = ctx.createGain();
        const gLR = ctx.createGain();
        const gRL = ctx.createGain();
        const gRR = ctx.createGain();

        tail.connect(splitter);
        splitter.connect(gLL, 0);
        splitter.connect(gRL, 0);
        splitter.connect(gLR, 1);
        splitter.connect(gRR, 1);

        gLL.connect(merger, 0, 0);
        gLR.connect(merger, 0, 0);
        gRL.connect(merger, 0, 1);
        gRR.connect(merger, 0, 1);

        this.msMidGain = gLL;
        this.msSideGainL = gLR;
        this.msSideGainR = gRL;
        (gLL as GainNode & { _pair?: GainNode })._pair = gRR;
        tail = merger;
      } catch {
        this.msMidGain = this.msSideGainL = this.msSideGainR = null;
      }
    }

    // Stage 5: Gentle Loudness Stabilizer (AGC)
    const agc = ctx.createGain();
    agc.gain.setValueAtTime(1.0, now);
    tail.connect(agc);
    tail = agc;
    this.agcGain = agc;

    // Stage 6: Native Soft-Clipper Fallback -> swapped seamlessly if AudioWorklet attaches
    const stageOut = ctx.createGain();
    stageOut.gain.setValueAtTime(1.0, now);
    if (typeof ctx.createWaveShaper === 'function') {
      try {
        const shaper = ctx.createWaveShaper();
        shaper.curve = this.makeWarmthCurve(this.settings.tapeWarmthDrive);
        shaper.oversample = '2x';
        tail.connect(shaper).connect(stageOut);
        this.workletFallbackShaper = shaper;
      } catch {
        tail.connect(stageOut);
        this.workletFallbackShaper = null;
      }
    } else {
      tail.connect(stageOut);
      this.workletFallbackShaper = null;
    }

    // Visualizer & stereo L/R metering taps
    if (typeof ctx.createAnalyser === 'function') {
      try {
        const viz = ctx.createAnalyser();
        viz.fftSize = 1024;
        viz.smoothingTimeConstant = 0.68;
        stageOut.connect(viz);
        this.vizAnalyser = viz;

        if (typeof ctx.createChannelSplitter === 'function') {
          const sp = ctx.createChannelSplitter(2);
          const aL = ctx.createAnalyser();
          const aR = ctx.createAnalyser();
          aL.fftSize = 256;
          aR.fftSize = 256;
          stageOut.connect(sp);
          sp.connect(aL, 0);
          sp.connect(aR, 1);
          this.meterAnalyserL = aL;
          this.meterAnalyserR = aR;
          this.meterBufL = new Float32Array(new ArrayBuffer(aL.fftSize * 4));
          this.meterBufR = new Float32Array(new ArrayBuffer(aR.fftSize * 4));
        }
      } catch {
        this.vizAnalyser = null;
        this.meterAnalyserL = null;
        this.meterAnalyserR = null;
      }
    }

    stageOut.connect(output);
    this.applySettingsToGraph();

    if (this.workletSupported && this.settings.workletEnabled) {
      void this.tryAttachWorklet(ctx, tail, stageOut);
    }

    return stageOut;
  }

  private async tryAttachWorklet(ctx: AudioContext, preNode: AudioNode, stageOut: AudioNode) {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return;
    try {
      if (!this.workletLoadedCtx.has(ctx)) {
        if (!this.workletUrl) {
          const blob = new Blob([WORKLET_PROCESSOR_CODE], { type: 'application/javascript' });
          this.workletUrl = URL.createObjectURL(blob);
        }
        await ctx.audioWorklet.addModule(this.workletUrl);
        this.workletLoadedCtx.add(ctx);
      }
      if (this.disposed || this.ctx !== ctx || ctx.state === 'closed') return;

      const node = new AudioWorkletNode(ctx, 'omega-master-dsp-worklet', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      node.port.onmessage = (ev) => {
        const d = ev.data as {
          peakL?: number;
          peakR?: number;
          rms?: number;
          corr?: number;
          grDb?: number;
        };
        if (!d) return;
        this.lastWorkletMsgMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const peakL = clamp(Number(d.peakL ?? 0), 0, 2);
        const peakR = clamp(Number(d.peakR ?? 0), 0, 2);
        const truePeak = Math.max(peakL, peakR);
        this.telemetry.leftPeakDb = Math.round(gainToDb(peakL) * 10) / 10;
        this.telemetry.rightPeakDb = Math.round(gainToDb(peakR) * 10) / 10;
        this.telemetry.truePeakDb = Math.round(gainToDb(truePeak) * 10) / 10;
        this.telemetry.rmsLufs = Math.round((gainToDb(Number(d.rms ?? 0)) - 0.691) * 10) / 10;
        this.telemetry.stereoCorrelation = Math.round(clamp(Number(d.corr ?? 1), -1, 1) * 100) / 100;
        this.telemetry.gainReductionDb = Math.round(clamp(Number(d.grDb ?? 0), 0, 24) * 10) / 10;
      };

      preNode.connect(node);
      node.connect(stageOut);
      if (this.workletFallbackShaper) {
        try {
          preNode.disconnect(this.workletFallbackShaper);
          this.workletFallbackShaper.disconnect(stageOut);
        } catch {
          // Ignore disconnect errors
        }
      }

      this.workletNode = node;
      this.workletActive = true;
      this.telemetry.workletActive = true;
      this.telemetry.engineMode = 'worklet';
      this.applySettingsToGraph();
    } catch {
      this.workletActive = false;
      this.telemetry.workletActive = false;
      this.telemetry.engineMode = 'native_dsp';
    }
  }

  private applySettingsToGraph() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const s = this.settings;

    // Phase-coherent Series 3-Band EQ & Transient Clarity
    if (this.lowBandEq) this.lowBandEq.gain.setTargetAtTime(s.multibandEnabled ? s.lowBandDb : 0, now, 0.04);
    if (this.midBandEq) this.midBandEq.gain.setTargetAtTime(s.multibandEnabled ? s.midBandDb : 0, now, 0.04);
    if (this.highBandEq) this.highBandEq.gain.setTargetAtTime(s.multibandEnabled ? s.highBandDb : 0, now, 0.04);
    if (this.clarityPresenceEq) {
      this.clarityPresenceEq.gain.setTargetAtTime(s.multibandEnabled ? 1.4 : 0, now, 0.05);
    }

    // Mid/Side width matrix (keep modest so explosions stay focused & punchy)
    const w = clamp(s.stereoWidthPct / 100, 0, 1.5);
    const a = (1 + w) * 0.5;
    const b = (1 - w) * 0.5;
    if (this.msMidGain) {
      this.msMidGain.gain.setTargetAtTime(a, now, 0.04);
      const pair = (this.msMidGain as GainNode & { _pair?: GainNode })._pair;
      if (pair) pair.gain.setTargetAtTime(a, now, 0.04);
    }
    if (this.msSideGainL) this.msSideGainL.gain.setTargetAtTime(b, now, 0.04);
    if (this.msSideGainR) this.msSideGainR.gain.setTargetAtTime(b, now, 0.04);

    // Subtle tight Sub-Bass Focus (max +2.0 dB @ 58 Hz, zero mud bloat)
    const subAmt = clamp(s.subExciterPct / 100, 0, 1);
    if (this.subExciterLow) this.subExciterLow.gain.setTargetAtTime(subAmt * 2.0, now, 0.06);

    // Clean analog warmth (subtle tanh only above 0%)
    const drive = 1.0 + clamp(s.tapeWarmthDrive, 0, 100) * 0.0045;
    if (this.workletFallbackShaper) {
      try {
        this.workletFallbackShaper.curve = this.makeWarmthCurve(s.tapeWarmthDrive);
      } catch {
        // Ignore curve update errors
      }
    }
    if (this.workletNode) {
      try {
        const dParam = this.workletNode.parameters.get('drive');
        const cParam = this.workletNode.parameters.get('ceiling');
        const eParam = this.workletNode.parameters.get('enabled');
        if (dParam) dParam.setValueAtTime(drive, now);
        if (cParam) cParam.setValueAtTime(0.891, now); // -1.0 dBFS true-peak guard
        if (eParam) eParam.setValueAtTime(s.workletEnabled ? 1 : 0, now);
      } catch {
        // Ignore param errors
      }
    }
  }

  public update(dt: number, hints?: { speechActive?: boolean; intenseCombat?: boolean }) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const step = clamp(dt, 0.001, 0.15);

    // Dynamic Anti-Mud Notch (only active when user enables EQ 3-Band & Clarity)
    const targetSpeechCarve = this.settings.dynamicSpeechEq && hints?.speechActive ? -3.0 : 0;
    const targetMudNotch = this.settings.multibandEnabled ? (hints?.intenseCombat ? -3.8 : -1.8) : 0;

    this.currentSpeechCarveDb += (targetSpeechCarve - this.currentSpeechCarveDb) * Math.min(1, step * 7);
    this.currentMudNotchDb += (targetMudNotch - this.currentMudNotchDb) * Math.min(1, step * 4.0);

    if (this.speechCarveEq) {
      this.speechCarveEq.gain.setTargetAtTime(this.currentSpeechCarveDb, now, 0.05);
    }
    if (this.mudNotchEq) {
      this.mudNotchEq.gain.setTargetAtTime(this.currentMudNotchDb, now, 0.06);
    }

    // Native L/R metering fallback
    const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const workletFresh = this.workletActive && perfNow - this.lastWorkletMsgMs < 350;
    if (!workletFresh && this.meterAnalyserL && this.meterAnalyserR && this.meterBufL && this.meterBufR) {
      try {
        this.meterAnalyserL.getFloatTimeDomainData(this.meterBufL);
        this.meterAnalyserR.getFloatTimeDomainData(this.meterBufR);
        let pL = 0;
        let pR = 0;
        let sL2 = 0;
        let sR2 = 0;
        let sLR = 0;
        const n = this.meterBufL.length;
        for (let i = 0; i < n; i++) {
          const l = this.meterBufL[i];
          const r = this.meterBufR[i];
          const al = Math.abs(l);
          const ar = Math.abs(r);
          if (al > pL) pL = al;
          if (ar > pR) pR = ar;
          sL2 += l * l;
          sR2 += r * r;
          sLR += l * r;
        }
        const rms = (Math.sqrt(sL2 / n) + Math.sqrt(sR2 / n)) * 0.5;
        const denom = Math.sqrt(Math.max(1e-12, sL2 * sR2));
        const corr = sL2 + sR2 > 1e-8 ? clamp(sLR / denom, -1, 1) : 1;
        this.telemetry.leftPeakDb = Math.round(gainToDb(pL) * 10) / 10;
        this.telemetry.rightPeakDb = Math.round(gainToDb(pR) * 10) / 10;
        this.telemetry.truePeakDb = Math.round(gainToDb(Math.max(pL, pR)) * 10) / 10;
        this.telemetry.rmsLufs = Math.round((gainToDb(rms) - 0.691) * 10) / 10;
        this.telemetry.stereoCorrelation = Math.round(corr * 100) / 100;
        const grEst = Math.max(0, this.telemetry.truePeakDb + 1.6);
        this.telemetry.gainReductionDb = Math.round(clamp(grEst, 0, 18) * 10) / 10;
      } catch {
        // Ignore transient analyser error
      }
    }

    // Gentle AGC (caps positive boost at +0.8 dB so it never pulls up muddy rumble tails!)
    let targetAgcDb = 0;
    if (this.settings.lufsStabilizer && this.telemetry.rmsLufs > -40) {
      const errorDb = -14.0 - this.telemetry.rmsLufs;
      targetAgcDb = clamp(errorDb * 0.28, -2.8, 0.8);
    }
    this.currentAgcDb += (targetAgcDb - this.currentAgcDb) * Math.min(1, step * 0.6);
    if (this.agcGain) {
      this.agcGain.gain.setTargetAtTime(dbToGain(this.currentAgcDb), now, 0.25);
    }

    this.telemetry.agcGainDb = Math.round(this.currentAgcDb * 10) / 10;
    this.telemetry.speechCarveDb = Math.round(this.currentSpeechCarveDb * 10) / 10;
    this.telemetry.mudNotchDb = Math.round(this.currentMudNotchDb * 10) / 10;
    if (this.telemetry.truePeakDb >= -1.9) {
      this.telemetry.antiClipEvents += 1;
    }
    this.telemetry.workletActive = this.workletActive;
    this.telemetry.engineMode = this.workletActive && this.settings.workletEnabled ? 'worklet' : 'native_dsp';
  }

  public getTelemetry(): DspTelemetrySnapshot {
    return { ...this.telemetry };
  }

  public readVisualizerData(freqOut: Uint8Array<ArrayBuffer>, waveOut: Uint8Array<ArrayBuffer>): boolean {
    if (!this.vizAnalyser || !this.ctx || this.ctx.state !== 'running') return false;
    try {
      this.vizAnalyser.getByteFrequencyData(freqOut);
      this.vizAnalyser.getByteTimeDomainData(waveOut);
      return true;
    } catch {
      return false;
    }
  }

  public dispose() {
    this.disposed = true;
    if (this.workletNode) {
      try {
        this.workletNode.port.onmessage = null;
        this.workletNode.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.workletNode = null;
    }
    this.workletFallbackShaper = null;
    this.mudNotchEq = null;
    this.speechCarveEq = null;
    this.subExciterLow = null;
    this.clarityPresenceEq = null;
    this.lowBandEq = this.midBandEq = this.highBandEq = null;
    this.msMidGain = this.msSideGainL = this.msSideGainR = null;
    this.agcGain = null;
    this.vizAnalyser = null;
    this.meterAnalyserL = this.meterAnalyserR = null;
    this.meterBufL = this.meterBufR = null;
    this.workletActive = false;
    this.telemetry.workletActive = false;
    this.telemetry.engineMode = 'native_dsp';
    this.ctx = null;
    if (this.workletUrl && typeof URL !== 'undefined') {
      try {
        URL.revokeObjectURL(this.workletUrl);
      } catch {
        // Ignore revoke error
      }
      this.workletUrl = null;
    }
  }
}
