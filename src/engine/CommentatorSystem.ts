import { AudioDirector } from './AudioDirector';

export type CommentatorEventType =
  | 'match_start'
  | 'faction_intro'
  | 'boss_intro'
  | 'boss_spawn'
  | 'boss_low_hp'
  | 'player_low_hp'
  | 'aerial_flip'
  | 'kill_streak'
  | 'army_clash'
  | 'objective_captured'
  | 'gate_broken'
  | 'counterattack'
  | 'ultimate_skill'
  | 'leader_killed'
  | 'scenario_end';

export type CommentatorStyle = 'mrbeast' | 'esports' | 'epic' | 'tactical';
export type CommentatorGender = 'male' | 'female';
export type CommentatorFrequency = 'low' | 'medium' | 'high';
export type CommentatorVoiceEngine = 'auto' | 'gemini' | 'edge';

export interface CommentatorSettings {
  enabled: boolean;
  style: CommentatorStyle;
  mainGender: CommentatorGender;
  coHostEnabled: boolean;
  coHostGender: CommentatorGender;
  volume: number; // 0 .. 1
  frequency: CommentatorFrequency;
  voiceEngine: CommentatorVoiceEngine;
}

export interface CommentatorLine {
  id: number;
  speaker: string;
  role: 'main' | 'cohost';
  text: string;
  event: CommentatorEventType;
  style: CommentatorStyle;
  timestampMs: number;
}

interface QueuedComment {
  event: CommentatorEventType;
  role: 'main' | 'cohost';
  priority: number;
  text: string;
  createdAt: number;
}

const STORAGE_KEY = 'omega_commentator_settings_v1';
const COMMENTATOR_SEEN_KEY = 'omega_commentator_seen_texts_v2';
const MAX_PERSISTED_COMMENTATOR_SEEN = 300;

export const DEFAULT_COMMENTATOR_SETTINGS: CommentatorSettings = {
  enabled: true,
  style: 'mrbeast',
  mainGender: 'male',
  coHostEnabled: true,
  coHostGender: 'female',
  volume: 0.88,
  frequency: 'medium',
  voiceEngine: 'auto',
};

const PRIORITY_BY_EVENT: Record<CommentatorEventType, number> = {
  scenario_end: 10,
  boss_intro: 9,
  boss_spawn: 9,
  boss_low_hp: 9,
  player_low_hp: 8,
  gate_broken: 8,
  kill_streak: 8,
  ultimate_skill: 7,
  aerial_flip: 7,
  objective_captured: 7,
  counterattack: 6,
  leader_killed: 6,
  army_clash: 5,
  match_start: 8,
  faction_intro: 5,
};

const COOLDOWN_BY_EVENT_MS: Record<CommentatorEventType, number> = {
  match_start: 24000,
  faction_intro: 22000,
  boss_intro: 28000,
  boss_spawn: 24000,
  boss_low_hp: 20000,
  player_low_hp: 16000,
  aerial_flip: 10000,
  kill_streak: 12000,
  army_clash: 18000,
  objective_captured: 15000,
  gate_broken: 18000,
  counterattack: 12000,
  ultimate_skill: 12000,
  leader_killed: 10000,
  scenario_end: 12000,
};

function normalizeLineKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cryptoRand(): number {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] / 0x100000000;
    }
  } catch {
    // Fallback
  }
  return Math.random();
}

function pickFreshLine(items: string[], recentNorms: string[]): string {
  if (items.length === 0) return '';
  const fresh = items.filter((item) => !recentNorms.includes(normalizeLineKey(item)));
  const pool = fresh.length > 0 ? fresh : items;
  return pool[Math.floor(cryptoRand() * pool.length)] || pool[0] || '';
}

export class CommentatorSystem {
  private settings: CommentatorSettings = { ...DEFAULT_COMMENTATOR_SETTINGS };
  private director: AudioDirector | null = null;
  private queue: QueuedComment[] = [];
  private lastPlayedAt = 0;
  private busyUntil = 0;
  private inFlightTts = false;
  private lastEventAt = new Map<CommentatorEventType, number>();
  private recentTexts: string[] = [];
  private history: CommentatorLine[] = [];
  private lineSeq = 1;
  private activeLine: CommentatorLine | null = null;
  private onLineUpdate?: (line: CommentatorLine | null) => void;
  private externalSpeakerCheck?: () => boolean;
  private clearTimer: number | null = null;

  // Real neural TTS audio playback state (routed into WebAudio dialogue bus -> captured in video exports!)
  private ttsCache = new Map<string, AudioBuffer>();
  private activeSource: AudioBufferSourceNode | null = null;
  private playbackToken = 0;
  private geminiReady: boolean | null = null;
  private geminiFlashReady: boolean | null = null;

  constructor() {
    this.settings = this.loadSettings();
    this.loadSeenTexts();
  }

  private loadSeenTexts() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(COMMENTATOR_SEEN_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.recentTexts = parsed.slice(-MAX_PERSISTED_COMMENTATOR_SEEN).map(String);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private saveSeenTexts() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(
        COMMENTATOR_SEEN_KEY,
        JSON.stringify(this.recentTexts.slice(-MAX_PERSISTED_COMMENTATOR_SEEN)),
      );
    } catch {
      // Ignore storage errors
    }
  }

  public reshuffle(clearPersisted = false) {
    this.lastEventAt.clear();
    if (clearPersisted) {
      this.recentTexts = [];
      this.saveSeenTexts();
    }
  }

  private loadSettings(): CommentatorSettings {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_COMMENTATOR_SETTINGS };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_COMMENTATOR_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<CommentatorSettings>;
      return { ...DEFAULT_COMMENTATOR_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_COMMENTATOR_SETTINGS };
    }
  }

  private saveSettings() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage errors
    }
  }

  public attachDirector(director: AudioDirector) {
    this.director = director;
  }

  public setOnLineUpdate(cb: (line: CommentatorLine | null) => void) {
    this.onLineUpdate = cb;
  }

  public setExternalSpeakerCheck(cb: () => boolean) {
    this.externalSpeakerCheck = cb;
  }

  public isSpeaking(): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return Boolean(this.activeSource) || this.inFlightTts || now < this.busyUntil;
  }

  public getSettings(): CommentatorSettings {
    return { ...this.settings };
  }

  public updateSettings(patch: Partial<CommentatorSettings>) {
    const wasEnabled = this.settings.enabled;
    this.settings = { ...this.settings, ...patch };
    this.saveSettings();
    if (wasEnabled && !this.settings.enabled) {
      this.stopImmediately();
    }
  }

  public stopImmediately() {
    this.playbackToken++;
    this.queue.length = 0;
    this.busyUntil = 0;
    this.inFlightTts = false;
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.activeSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation error
      }
    }
    if (this.clearTimer !== null) {
      window.clearTimeout(this.clearTimer);
      this.clearTimer = null;
    }
    if (this.activeLine) {
      this.activeLine = null;
      this.onLineUpdate?.(null);
    }
  }

  public getActiveLine(): CommentatorLine | null {
    return this.activeLine;
  }

  public getHistory(): CommentatorLine[] {
    return [...this.history];
  }

  public notifyEvent(
    event: CommentatorEventType,
    context?: {
      actorName?: string;
      targetName?: string;
      skillName?: string;
      scenarioName?: string;
      factionName?: string;
      count?: number;
      hpPct?: number;
    },
  ): CommentatorLine | null {
    if (!this.settings.enabled) return null;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    // Respect global speaking lock: don't even generate/queue stale lines while busy unless it's a finale
    const freqGapMs =
      this.settings.frequency === 'high' ? 2200 : this.settings.frequency === 'low' ? 5800 : 3600;
    const isFinale = event === 'scenario_end';
    if (!isFinale && (this.isSpeaking() || this.externalSpeakerCheck?.() || now - this.lastPlayedAt < freqGapMs)) {
      return null;
    }

    const freqMult =
      this.settings.frequency === 'high' ? 0.78 : this.settings.frequency === 'low' ? 1.65 : 1.0;
    const prevEvent = this.lastEventAt.get(event);
    if (!isFinale && prevEvent !== undefined && now - prevEvent < COOLDOWN_BY_EVENT_MS[event] * freqMult) {
      return null;
    }

    const mainText = this.formatLine(event, 'main', context);
    if (!mainText || this.isDuplicateRecent(mainText)) {
      return null;
    }

    this.lastEventAt.set(event, now);
    const prio = PRIORITY_BY_EVENT[event];
    this.enqueue({ event, role: 'main', priority: prio, text: mainText, createdAt: now });

    // Alternate to co-host occasionally on major moments instead of stacking back-to-back sentences
    if (this.settings.coHostEnabled && this.history.length > 0 && this.history[0]?.role === 'main' && prio >= 7 && Math.random() < 0.45) {
      const coText = this.formatLine(event, 'cohost', context);
      if (coText && !this.isDuplicateRecent(coText)) {
        this.queue = [{ event, role: 'cohost', priority: prio, text: coText, createdAt: now }];
      }
    }

    return this.flushQueue(now);
  }

  public step(nowMs?: number) {
    if (!this.settings.enabled || this.queue.length === 0) return;
    const now = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    this.flushQueue(now);
  }

  private enqueue(item: QueuedComment) {
    // Keep queue strictly fresh (max 1 pending line) so old moments are never read late
    const cutoff = item.createdAt - 2200;
    this.queue = this.queue.filter((q) => q.createdAt >= cutoff);
    if (this.queue.length === 0 || item.priority >= this.queue[0].priority) {
      this.queue = [item];
    }
  }

  private isDuplicateRecent(text: string): boolean {
    const norm = normalizeLineKey(text);
    return this.recentTexts.includes(norm);
  }

  private flushQueue(now: number): CommentatorLine | null {
    if (this.queue.length === 0) return null;
    // Drop stale lines so commentary always matches the current frame
    this.queue = this.queue.filter((q) => now - q.createdAt <= 2600);
    if (this.queue.length === 0) return null;

    const top = this.queue[0];
    const isFinale = top.event === 'scenario_end';
    // Never interrupt an active commentator line or character line mid-sentence
    if (!isFinale && (this.isSpeaking() || this.externalSpeakerCheck?.())) {
      return null;
    }

    this.queue.shift();
    this.lastPlayedAt = now;

    const words = Math.max(3, top.text.split(/\s+/).length);
    const estDurationMs = Math.max(1800, Math.min(3600, words * 220));
    this.busyUntil = now + estDurationMs + 900;

    const norm = normalizeLineKey(top.text);
    if (!this.recentTexts.includes(norm)) {
      this.recentTexts.push(norm);
      if (this.recentTexts.length > MAX_PERSISTED_COMMENTATOR_SEEN) {
        this.recentTexts.splice(0, this.recentTexts.length - MAX_PERSISTED_COMMENTATOR_SEEN);
      }
      this.saveSeenTexts();
    }

    const speaker =
      top.role === 'main'
        ? this.settings.style === 'mrbeast'
          ? this.settings.mainGender === 'female'
            ? 'MC Hype · Linh Nhi'
            : 'MC Hype · Phong Beast'
          : this.settings.mainGender === 'female'
            ? 'BLV Chính · Linh Chi'
            : 'BLV Chính · Minh Quân'
        : this.settings.coHostGender === 'female'
          ? 'Đồng Hành · Thảo Vy'
          : 'Đồng Hành · Hoàng Long';

    const line: CommentatorLine = {
      id: this.lineSeq++,
      speaker,
      role: top.role,
      text: top.text,
      event: top.event,
      style: this.settings.style,
      timestampMs: now,
    };

    this.activeLine = line;
    this.history.unshift(line);
    if (this.history.length > 30) this.history.length = 30;
    this.onLineUpdate?.(line);

    if (typeof window !== 'undefined') {
      if (this.clearTimer !== null) window.clearTimeout(this.clearTimer);
      this.clearTimer = window.setTimeout(() => {
        if (this.activeLine?.id === line.id) {
          this.activeLine = null;
          this.onLineUpdate?.(null);
        }
      }, estDurationMs + 900);
    }

    void this.speakNeuralBroadcastAudio(line);
    return line;
  }

  private async ensureGeminiStatus(): Promise<{ flash: boolean; lite: boolean }> {
    if (this.geminiFlashReady !== null && this.geminiReady !== null) {
      return { flash: this.geminiFlashReady, lite: this.geminiReady };
    }
    try {
      const res = await fetch('/api/tts/status');
      if (res.ok) {
        const data = (await res.json()) as { geminiReady?: boolean; geminiFlashReady?: boolean };
        this.geminiReady = Boolean(data.geminiReady);
        this.geminiFlashReady = Boolean(data.geminiFlashReady ?? data.geminiReady);
        return { flash: this.geminiFlashReady, lite: this.geminiReady };
      }
    } catch {
      // Ignore network probe failure
    }
    this.geminiReady = false;
    this.geminiFlashReady = false;
    return { flash: false, lite: false };
  }

  private getStylePromptForLine(line: CommentatorLine): string {
    if (line.style === 'mrbeast') {
      return line.role === 'main'
        ? 'YouTuber Việt Nam kiểu MrBeast cực kỳ năng lượng, hào hứng bùng nổ, nói nhanh dứt khoát'
        : 'Giọng đồng hành Việt Nam trẻ trung, bất ngờ phấn khích, tung hứng tự nhiên kiểu video MrBeast';
    }
    if (line.style === 'epic') {
      return 'Giọng bình luận viên sử thi Việt Nam trầm hùng, giàu cảm xúc, đầy uy lực điện ảnh';
    }
    if (line.style === 'tactical') {
      return 'Giọng bình luận viên Esports Việt Nam sắc sảo, rõ ràng, chuyên nghiệp và cuốn hút';
    }
    return 'Giọng bình luận viên Esports Việt Nam sôi động, máu lửa, tăng tốc kịch tính khi giao tranh';
  }

  private async fetchNeuralBuffer(
    ctx: AudioContext,
    line: CommentatorLine,
    provider: 'omnivoice' | 'gemini' | 'edge',
  ): Promise<AudioBuffer | null> {
    const gender = line.role === 'main' ? this.settings.mainGender : this.settings.coHostGender;
    const voice =
      provider === 'edge'
        ? gender === 'female'
          ? 'vi-VN-HoaiMyNeural'
          : 'vi-VN-NamMinhNeural'
        : gender === 'female'
          ? 'Kore'
          : line.style === 'mrbeast'
            ? 'Puck'
            : 'Fenrir';
    const rate = line.style === 'mrbeast' ? 1.1 : line.style === 'esports' ? 1.08 : line.style === 'epic' ? 1.0 : 1.04;
    const pitch = line.style === 'mrbeast' ? 1 : line.style === 'epic' ? -3 : 0;
    const cacheKey = `${provider}:${voice}:${line.style}:${line.role}:${line.text}`;
    const cached = this.ttsCache.get(cacheKey);
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: line.text,
        provider,
        voice,
        language: 'vi-VN',
        rate,
        pitch,
        emotion: line.style === 'mrbeast' ? 'mrbeast hype excited' : line.style,
        style: this.getStylePromptForLine(line),
      }),
    });
    if (!res.ok) return null;
    const usedProvider = res.headers.get('X-TTS-Provider') || '';
    if (provider === 'omnivoice' && usedProvider.includes('quota-fallback')) {
      this.geminiFlashReady = false;
    }
    if (provider === 'gemini' && usedProvider.includes('fallback')) {
      this.geminiReady = false;
    }
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 256) return null;
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    if (this.ttsCache.size >= 36) {
      const oldest = this.ttsCache.keys().next().value;
      if (oldest) this.ttsCache.delete(oldest);
    }
    this.ttsCache.set(cacheKey, decoded);
    return decoded;
  }

  private playDecodedBroadcastBuffer(ctx: AudioContext, buf: AudioBuffer, line: CommentatorLine) {
    if (!this.director || !this.settings.enabled || this.director.isMuted()) return;
    const dialogueBus = this.director.mixer.getBusNode('dialogue') || ctx.destination;

    // Stop any previous active line smoothly
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already ended
      }
      this.activeSource = null;
    }

    // Sidechain ducking timed precisely to real audio duration!
    this.director.mixer.triggerDucking(0.38, Math.max(1.0, buf.duration + 0.25));
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.busyUntil = Math.max(this.busyUntil, nowPerf + buf.duration * 1000 + 850);

    const src = ctx.createBufferSource();
    src.buffer = buf;

    // Studio broadcast YouTuber vocal chain: removes boxy synthetic tone & adds natural room mic presence
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(85, ctx.currentTime);
    hpf.Q.setValueAtTime(0.7, ctx.currentTime);

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowshelf';
    warmth.frequency.setValueAtTime(175, ctx.currentTime);
    warmth.gain.setValueAtTime(1.6, ctx.currentTime);

    const deBox = ctx.createBiquadFilter();
    deBox.type = 'peaking';
    deBox.frequency.setValueAtTime(420, ctx.currentTime);
    deBox.Q.setValueAtTime(1.2, ctx.currentTime);
    deBox.gain.setValueAtTime(-1.4, ctx.currentTime);

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.setValueAtTime(3200, ctx.currentTime);
    presence.Q.setValueAtTime(1.0, ctx.currentTime);
    presence.gain.setValueAtTime(1.9, ctx.currentTime);

    const air = ctx.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.setValueAtTime(9200, ctx.currentTime);
    air.gain.setValueAtTime(1.2, ctx.currentTime);

    const vComp = ctx.createDynamicsCompressor();
    vComp.threshold.setValueAtTime(-14, ctx.currentTime);
    vComp.knee.setValueAtTime(10, ctx.currentTime);
    vComp.ratio.setValueAtTime(2.8, ctx.currentTime);
    vComp.attack.setValueAtTime(0.004, ctx.currentTime);
    vComp.release.setValueAtTime(0.12, ctx.currentTime);

    const g = ctx.createGain();
    const vol = Math.max(0.05, Math.min(0.86, this.settings.volume * 0.85));
    g.gain.setValueAtTime(vol, ctx.currentTime);

    src.connect(hpf).connect(warmth).connect(deBox).connect(presence).connect(air).connect(vComp).connect(g).connect(dialogueBus);

    // Subtle early-reflection room ambience (dry TTS -> warm natural microphone space)
    let ambDelay: DelayNode | null = null;
    let ambLp: BiquadFilterNode | null = null;
    let ambGain: GainNode | null = null;
    if (typeof ctx.createDelay === 'function') {
      ambDelay = ctx.createDelay(0.1);
      ambDelay.delayTime.setValueAtTime(0.014, ctx.currentTime);
      ambLp = ctx.createBiquadFilter();
      ambLp.type = 'lowpass';
      ambLp.frequency.setValueAtTime(2600, ctx.currentTime);
      ambGain = ctx.createGain();
      ambGain.gain.setValueAtTime(vol * 0.065, ctx.currentTime);
      vComp.connect(ambDelay).connect(ambLp).connect(ambGain).connect(dialogueBus);
    }

    src.onended = () => {
      if (this.activeSource === src) this.activeSource = null;
      const donePerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.busyUntil = donePerf + 650;
      try {
        src.disconnect();
        hpf.disconnect();
        warmth.disconnect();
        deBox.disconnect();
        presence.disconnect();
        air.disconnect();
        vComp.disconnect();
        g.disconnect();
        ambDelay?.disconnect();
        ambLp?.disconnect();
        ambGain?.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };

    this.activeSource = src;
    src.start(ctx.currentTime);

    if (typeof window !== 'undefined' && this.activeLine?.id === line.id) {
      if (this.clearTimer !== null) window.clearTimeout(this.clearTimer);
      this.clearTimer = window.setTimeout(() => {
        if (this.activeLine?.id === line.id) {
          this.activeLine = null;
          this.onLineUpdate?.(null);
        }
      }, Math.ceil(buf.duration * 1000) + 550);
    }
  }

  private async speakNeuralBroadcastAudio(line: CommentatorLine) {
    if (!this.settings.enabled || this.director?.isMuted()) return;
    const token = ++this.playbackToken;
    const ctx = this.director?.mixer.ensureContext();
    if (!ctx) {
      this.speakFallbackBrowserTts(line);
      return;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    this.inFlightTts = true;
    try {
      const engine = this.settings.voiceEngine;
      const status = await this.ensureGeminiStatus();
      const providers: Array<'omnivoice' | 'gemini' | 'edge'> =
        engine === 'edge'
          ? ['edge']
          : status.lite
            ? ['gemini', 'edge']
            : status.flash
              ? ['omnivoice', 'edge']
              : ['edge'];

      for (const provider of providers) {
        if (token !== this.playbackToken || !this.settings.enabled || this.director?.isMuted()) {
          return;
        }
        try {
          const buf = await this.fetchNeuralBuffer(ctx, line, provider);
          if (token !== this.playbackToken || !this.settings.enabled || this.director?.isMuted()) {
            return;
          }
          if (buf) {
            this.playDecodedBroadcastBuffer(ctx, buf, line);
            return;
          }
        } catch {
          // Try fallback provider cleanly
        }
      }

      // Last-resort offline fallback
      if (token === this.playbackToken && this.settings.enabled && !this.director?.isMuted()) {
        this.speakFallbackBrowserTts(line);
      }
    } finally {
      if (token === this.playbackToken) {
        this.inFlightTts = false;
      }
    }
  }

  private resolveVietnameseVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ||
      voices.find((v) => v.lang.toLowerCase().includes('vn')) ||
      null
    );
  }

  private speakFallbackBrowserTts(line: CommentatorLine) {
    if (!this.settings.enabled || this.director?.isMuted()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const gender = line.role === 'main' ? this.settings.mainGender : this.settings.coHostGender;
    this.director?.mixer.triggerDucking(0.45, 2.2);
    try {
      const synth = window.speechSynthesis;
      if (line.role === 'main') synth.cancel();
      const utter = new SpeechSynthesisUtterance(line.text);
      const viVoice = this.resolveVietnameseVoice();
      if (viVoice) {
        utter.voice = viVoice;
        utter.lang = viVoice.lang || 'vi-VN';
      } else {
        utter.lang = 'vi-VN';
      }
      utter.pitch = gender === 'female' ? 1.18 : 0.96;
      utter.rate = line.style === 'mrbeast' ? 1.16 : line.style === 'esports' ? 1.1 : 1.0;
      const masterScale = this.director
        ? Math.max(0.35, this.director.mixer.settings.masterVolume)
        : 1.0;
      utter.volume = Math.max(0.2, Math.min(1.0, this.settings.volume * masterScale));
      synth.speak(utter);
    } catch {
      // Ignore browser speech blocks before gesture
    }
  }

  private formatLine(
    event: CommentatorEventType,
    role: 'main' | 'cohost',
    ctx?: {
      actorName?: string;
      targetName?: string;
      skillName?: string;
      scenarioName?: string;
      factionName?: string;
      count?: number;
      hpPct?: number;
    },
  ): string {
    const actor = ctx?.actorName || 'Tướng ta';
    const target = ctx?.targetName || 'Boss';
    const skill = ctx?.skillName || 'tuyệt kỹ';
    const scenario = ctx?.scenarioName || 'trận đại chiến';
    const faction = ctx?.factionName || 'Liên Minh';
    const count = Math.max(2, Math.round(ctx?.count || 0));
    const hpPct = Math.max(1, Math.min(99, Math.round(ctx?.hpPct || 0)));
    const style = this.settings.style;
    const pick = (items: string[]) => pickFreshLine(items, this.recentTexts);

    if (role === 'cohost') {
      if (style === 'mrbeast') {
        switch (event) {
          case 'boss_intro':
          case 'boss_spawn':
            return pick([
              `Ôi trời, ${target} to quá anh em ơi!`,
              `Căng rồi! ${target} lao thẳng tới kìa!`,
              `Quả này khó né thật sự đấy!`,
            ]);
          case 'boss_low_hp':
            return pick([
              `${target} sắp gục rồi, dồn sát thương đi!`,
              `Còn có ${hpPct} phần trăm máu thôi, kết liễu đi!`,
            ]);
          case 'player_low_hp':
            return pick([
              `Nguy hiểm quá, máu tụt còn ${hpPct} phần trăm rồi!`,
              `Lùi ra né gấp ${actor} ơi!`,
            ]);
          case 'aerial_flip':
            return pick([
              `Pha lộn người né quá mượt luôn!`,
              `Mắt không kịp nhìn luôn, quá đỉnh!`,
            ]);
          case 'kill_streak':
            return pick([
              `Liên hoàn ${count} mạng rồi, cháy quá!`,
              `Không ai cản nổi luôn rồi!`,
            ]);
          case 'ultimate_skill':
            return pick([
              `Trời ơi, ${skill} nổ tung màn hình!`,
              `Sát thương vừa rồi điên rồ thật!`,
            ]);
          case 'scenario_end':
            return pick([
              `Quá xứng đáng cho chiến thắng này!`,
              `Trận đấu điên rồ thật sự!`,
            ]);
          default:
            return pick([
              `Nhịp đánh gắt quá anh em ơi!`,
              `Không ai chịu lùi một bước nào!`,
              `Cực kỳ căng thẳng luôn!`,
            ]);
        }
      }
      switch (event) {
        case 'boss_intro':
        case 'boss_spawn':
          return pick([
            `${target} có tầm đánh rất rộng, cần giữ khoảng cách.`,
            `Áp lực đang đè nặng khi ${target} nhập cuộc.`,
          ]);
        case 'boss_low_hp':
          return `${target} chỉ còn ${hpPct} phần trăm máu, thời cơ dứt điểm!`;
        case 'player_low_hp':
          return `${actor} chỉ còn ${hpPct} phần trăm máu, cực kỳ báo động.`;
        case 'aerial_flip':
          return `Pha né trên không cực kỳ chuẩn xác.`;
        case 'kill_streak':
          return `Chuỗi ${count} hạ gục liên tiếp quá ấn tượng.`;
        case 'ultimate_skill':
          return `${skill} gây sát thương diện rộng rất mạnh.`;
        case 'counterattack':
          return `${actor} lật thế cờ cực nhanh!`;
        case 'scenario_end':
          return `Chiến thuật chuẩn xác đã định đoạt trận đấu.`;
        default:
          return pick([
            `Hai bên đang giằng co cực gắt.`,
            `Nhịp giao tranh đẩy lên rất cao.`,
          ]);
      }
    }

    // Concise, live-matched MrBeast-style Vietnamese hype calls (5-11 words)
    if (style === 'mrbeast') {
      switch (event) {
        case 'match_start':
          return pick([
            `Bắt đầu rồi! ${scenario} chính thức nổ súng!`,
            `Lao vào thôi anh em ơi, đại chiến mở màn!`,
            `Không chớp mắt nhé, trận này điên rồ lắm!`,
          ]);
        case 'faction_intro':
          return pick([
            `${faction} tràn lên cực gắt!`,
            `Đội hình ${faction} đã sẵn sàng va chạm!`,
          ]);
        case 'boss_intro':
        case 'boss_spawn':
          return pick([
            `Dừng lại! ${target} vừa đổ bộ ngay trước mặt!`,
            `Toang rồi! ${target} đang săn lùng tất cả!`,
            `Nhìn kìa, ${target} lao xuống chiến trường rồi!`,
            `Ôi không, ${target} xuất hiện quá gần!`,
          ]);
        case 'boss_low_hp':
          return pick([
            `${target} còn ${hpPct} phần trăm máu! Đánh mạnh đi!`,
            `Sắp hạ gục ${target} rồi anh em ơi!`,
            `Cố lên, ${target} lung lay lắm rồi!`,
            `Một combo nữa là ${target} bay màu!`,
          ]);
        case 'player_low_hp':
          return pick([
            `Báo động đỏ! ${actor} còn ${hpPct} phần trăm máu!`,
            `Né gấp ${actor} ơi, máu mỏng quá rồi!`,
            `Cẩn thận! Sắp hết máu rồi kìa!`,
          ]);
        case 'aerial_flip':
          return pick([
            `Ồ! ${actor} nhào lộn trên không cực chất!`,
            `Lộn vòng né sạch đòn luôn! Đỉnh cao!`,
            `Pha không chiến điên rồ của ${actor}!`,
            `Mượt quá! Ba trăm sáu mươi độ trên không!`,
          ]);
        case 'kill_streak':
          return pick([
            `KHÔNG THỂ TIN NỔI! ${count} mạng liên tiếp!`,
            `${actor} đang càn quét, ${count} hạ gục!`,
            `Quá gắt! Chuỗi ${count} mạng không thể cản!`,
          ]);
        case 'army_clash':
          return pick([
            `${count} kẻ địch đang vây quanh ${actor}!`,
            `Hỗn chiến rồi! ${count} mục tiêu ngay trước mặt!`,
            `Vòng vây siết chặt, ${count} đối thủ áp sát!`,
            `Va chạm trực diện giữa vòng vây!`,
          ]);
        case 'objective_captured':
          return pick([
            `Quá đỉnh! ${actor} chiếm xong cứ điểm!`,
            `${actor} cướp gọn mục tiêu rồi!`,
          ]);
        case 'gate_broken':
          return pick([
            `Biến lớn rồi! ${scenario}!`,
            `Chiến trường nổ tung, tình thế đảo lộn!`,
          ]);
        case 'counterattack':
          return pick([
            `Phản công cực gắt từ ${actor}!`,
            `${actor} lật kèo ngay trong tích tắc!`,
            `Đỡ đòn xong phản sát thương quá đẹp!`,
            `Không ai ngờ ${actor} lật ngược được!`,
          ]);
        case 'ultimate_skill':
          return pick([
            `Ồ! ${actor} tung ${skill}!`,
            `Nổ tung rồi! ${skill} quá cháy!`,
            `Mọi người nhìn ${skill} của ${actor} kìa!`,
            `Sát thương khủng từ ${skill}!`,
          ]);
        case 'leader_killed':
          return pick([
            `${actor} vừa tiễn ${target} bay màu!`,
            `Quá ảo! ${target} gục dưới tay ${actor}!`,
            `Hạ gục ngọt xớt! ${target} lên bảng rồi!`,
            `Kết liễu lạnh lùng từ ${actor}!`,
          ]);
        case 'scenario_end':
          return pick([
            `Chiến thắng gọi tên ${actor}! Quá đỉnh!`,
            `Xong rồi! ${actor} quét sạch ${scenario}!`,
          ]);
      }
    }

    if (style === 'esports') {
      switch (event) {
        case 'match_start':
          return `${scenario} chính thức khai màn!`;
        case 'faction_intro':
          return `${faction} tiến vào vị trí giao tranh.`;
        case 'boss_intro':
        case 'boss_spawn':
          return `${target} vừa nhập cuộc với áp lực lớn!`;
        case 'boss_low_hp':
          return `${target} chỉ còn ${hpPct} phần trăm máu!`;
        case 'player_low_hp':
          return `${actor} báo động đỏ, còn ${hpPct} phần trăm máu!`;
        case 'aerial_flip':
          return `${actor} nhào lộn né đòn cực mượt!`;
        case 'kill_streak':
          return `${actor} đạt chuỗi ${count} hạ gục!`;
        case 'army_clash':
          return `${count} mục tiêu đang vây quanh ${actor}!`;
        case 'objective_captured':
          return `${actor} chiếm thành công cứ điểm!`;
        case 'gate_broken':
          return `Biến cố mới: ${scenario}!`;
        case 'counterattack':
          return `${actor} phản công cực kỳ chuẩn xác!`;
        case 'ultimate_skill':
          return `${actor} kích hoạt ${skill}!`;
        case 'leader_killed':
          return `${actor} hạ gục ${target}!`;
        case 'scenario_end':
          return `Chiến thắng thuộc về ${actor}!`;
      }
    }

    if (style === 'epic') {
      switch (event) {
        case 'match_start':
          return `Trống trận vang lên, ${scenario} bắt đầu!`;
        case 'faction_intro':
          return `Đại quân ${faction} giương cao chiến kỳ!`;
        case 'boss_intro':
        case 'boss_spawn':
          return `${target} giáng thế giữa chiến địa!`;
        case 'boss_low_hp':
          return `${target} suy yếu, chỉ còn ${hpPct} phần trăm máu!`;
        case 'player_low_hp':
          return `${actor} lâm nguy, còn ${hpPct} phần trăm máu!`;
        case 'aerial_flip':
          return `${actor} xoay mình giữa không trung!`;
        case 'kill_streak':
          return `${actor} chém hạ ${count} kẻ thù liên tiếp!`;
        case 'army_clash':
          return `${count} địch thủ áp sát giữa bão kiếm!`;
        case 'objective_captured':
          return `${actor} đoạt lấy cứ điểm then chốt!`;
        case 'gate_broken':
          return `Thế trận rung chuyển: ${scenario}!`;
        case 'counterattack':
          return `${actor} nghịch chuyển tình thế!`;
        case 'ultimate_skill':
          return `${actor} tung tuyệt học ${skill}!`;
        case 'leader_killed':
          return `${target} ngã xuống trước ${actor}!`;
        case 'scenario_end':
          return `Khải hoàn gọi tên ${actor}!`;
      }
    }

    // Tactical
    switch (event) {
      case 'match_start':
        return `${scenario} bắt đầu triển khai.`;
      case 'faction_intro':
        return `${faction} kiểm soát trung lộ.`;
      case 'boss_intro':
      case 'boss_spawn':
        return `Cảnh báo: ${target} xuất hiện trong tầm chiến.`;
      case 'boss_low_hp':
        return `${target} còn ${hpPct} phần trăm máu, dồn sát thương.`;
      case 'player_low_hp':
        return `${actor} còn ${hpPct} phần trăm máu, cần rút lui.`;
      case 'aerial_flip':
        return `${actor} lộn người né sát thương thành công.`;
      case 'kill_streak':
        return `${actor} đạt chuỗi ${count} mục tiêu bị loại.`;
      case 'army_clash':
        return `Có ${count} mục tiêu đang áp sát ${actor}.`;
      case 'objective_captured':
        return `${actor} kiểm soát điểm chiến lược.`;
      case 'gate_broken':
        return `Biến số chiến trường: ${scenario}.`;
      case 'counterattack':
        return `${actor} phản công phá vỡ đội hình địch.`;
      case 'ultimate_skill':
        return `${actor} dùng ${skill} diện rộng.`;
      case 'leader_killed':
        return `${actor} đã loại ${target}.`;
      case 'scenario_end':
        return `${scenario} hoàn tất.`;
    }
  }

  public getTelemetry() {
    return {
      enabled: this.settings.enabled,
      style: this.settings.style,
      voiceEngine: this.settings.voiceEngine,
      coHostEnabled: this.settings.coHostEnabled,
      queueLength: this.queue.length,
      lastPlayedAt: this.lastPlayedAt,
      historyCount: this.history.length,
    };
  }

  public dispose() {
    this.stopImmediately();
    this.ttsCache.clear();
    this.director = null;
  }
}
