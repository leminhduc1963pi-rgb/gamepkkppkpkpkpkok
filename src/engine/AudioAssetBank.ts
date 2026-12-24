import type { AudioDiagnosticEntry } from './AudioTypes';

export interface AudioBankAsset {
  id: string;
  name: string;
  category: string;
  subCategory: string;
  tags: string[];
  oggUrl: string;
  wavUrl?: string;
  durationSec?: number;
  peakDb?: number;
  rmsDb?: number;
  license: string;
  priority: number;
}

export interface AudioBankSummary {
  generatedAt: string;
  sampleRate: number;
  masterFormat: string;
  runtimeFormat: string;
  counts: {
    totalAssets: number;
    kicks: number;
    basses: number;
    proceduralSfx: number;
    importedCc0Sfx: number;
  };
  kickCategories: Array<{ slug: string; label: string; count: number }>;
  bassCategories: Array<{ slug: string; label: string; count: number }>;
}

export interface AudioBankIndex {
  summary: AudioBankSummary;
  assets: AudioBankAsset[];
}

export interface SamplePlayOptions {
  gain?: number;
  pitchMin?: number;
  pitchMax?: number;
  rate?: number;
  filterCutoffHz?: number;
  filterType?: BiquadFilterType;
  loop?: boolean;
  maxGroupPolyphony?: number;
  groupKey?: string;
  onEnded?: () => void;
  onNodeSpawned?: (node: AudioBufferSourceNode, estimatedStopSec: number) => void;
  sourceId?: string;
  eventId?: string;
}

export interface RecordedBankSample {
  timeSec: number;
  assetId: string;
  gain: number;
  rate: number;
  filterCutoffHz?: number;
  filterType?: BiquadFilterType;
  groupKey?: string;
}

interface TransientFailureInfo {
  attempts: number;
  retryAfterMs: number;
  reason: string;
}

/**
 * Lazy-loading OGG/WAV Sample Bank & Variation Engine for the 500+ asset library.
 * - On-demand fetch + Web Audio decodeAudioData caching with active-playback-safe LRU
 * - Transient decode failures (suspended/closed ctx or temporary fetch hiccup) retry automatically
 *   instead of permanently blacklisting assets
 * - Structured error diagnostics for any load/decode/playback failure
 * - Controlled pitch/gain/filter variation per trigger & anti-repeat ring history
 */
export class AudioAssetBank {
  private indexPromise: Promise<AudioBankIndex | null> | null = null;
  private index: AudioBankIndex | null = null;
  private byId = new Map<string, AudioBankAsset>();
  private byCategory = new Map<string, AudioBankAsset[]>();
  private bySubCategory = new Map<string, AudioBankAsset[]>();

  private bufferCache = new Map<string, AudioBuffer>();
  private pendingDecodes = new Map<string, Promise<AudioBuffer | null>>();
  private permanentFailedIds = new Set<string>();
  private transientFailures = new Map<string, TransientFailureInfo>();
  private playingAssetRefs = new Map<string, number>();

  // Anti-repeat history ring per group
  private recentHistory = new Map<string, string[]>();
  private groupVoices = new Map<string, number[]>();

  private diagnosticReporter: ((entry: Omit<AudioDiagnosticEntry, 'timestampMs'>) => void) | null = null;

  // Offline export sample recorder (exact real samples played during offline frame stepping)
  private offlineClockFn: (() => number) | null = null;
  private offlineRecordedSamples: RecordedBankSample[] = [];
  private offlineLastSampleByAsset = new Map<string, number>();
  private exportPreloadDone = false;
  private exportPreloadPromise: Promise<number> | null = null;

  public setDiagnosticReporter(reporter: ((entry: Omit<AudioDiagnosticEntry, 'timestampMs'>) => void) | null) {
    this.diagnosticReporter = reporter;
  }

  private reportDiagnostic(entry: Omit<AudioDiagnosticEntry, 'timestampMs'>) {
    this.diagnosticReporter?.(entry);
  }

  public resetTransientFailures() {
    this.transientFailures.clear();
  }

  public getBankStats() {
    return {
      cachedBuffers: this.bufferCache.size,
      permanentFailedCount: this.permanentFailedIds.size,
      transientFailedCount: this.transientFailures.size,
      pendingDecodes: this.pendingDecodes.size,
      indexLoaded: Boolean(this.index),
    };
  }

  public beginOfflineCapture(getTimeSec: () => number) {
    this.offlineClockFn = getTimeSec;
    this.offlineRecordedSamples = [];
    this.offlineLastSampleByAsset.clear();
  }

  public drainOfflineSamples(): RecordedBankSample[] {
    const out = this.offlineRecordedSamples.slice();
    this.offlineRecordedSamples.length = 0;
    this.offlineLastSampleByAsset.clear();
    return out;
  }

  public endOfflineCapture(): RecordedBankSample[] {
    const out = this.drainOfflineSamples();
    this.offlineClockFn = null;
    return out;
  }

  public async ensureIndex(): Promise<AudioBankIndex | null> {
    if (this.index) return this.index;
    if (this.indexPromise) return this.indexPromise;
    if (typeof fetch === 'undefined') return null;

    this.indexPromise = fetch('/AUDIO/METADATA/audio_bank_index.json')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} loading audio_bank_index.json`);
        }
        return res.json();
      })
      .then((data: AudioBankIndex | null) => {
        if (!data || !Array.isArray(data.assets)) {
          this.indexPromise = null;
          this.reportDiagnostic({
            sourceId: 'audio_bank_index',
            eventId: 'ensureIndex',
            bufferStatus: 'failed',
            contextState: 'uninitialized',
            playbackState: 'error',
            reason: 'Malformed audio_bank_index.json payload',
          });
          return null;
        }
        this.index = data;
        this.byId.clear();
        this.byCategory.clear();
        this.bySubCategory.clear();
        // Filter out crude clicky/clanky samples ("cạch cạch") from automatic combat/weapon pools
        const CLANK_BLOCK_RE = /metalclick|metallatch|belthandle|impactwood|impactmining|chop|cloth/i;
        for (const asset of data.assets) {
          this.byId.set(asset.id, asset);
          if (
            (asset.category === 'WEAPONS' || asset.category === 'IMPACTS') &&
            CLANK_BLOCK_RE.test(`${asset.id} ${asset.oggUrl}`)
          ) {
            continue;
          }
          const catList = this.byCategory.get(asset.category) || [];
          catList.push(asset);
          this.byCategory.set(asset.category, catList);
          const subKey = `${asset.category}:${asset.subCategory}`;
          const subList = this.bySubCategory.get(subKey) || [];
          subList.push(asset);
          this.bySubCategory.set(subKey, subList);
        }
        return data;
      })
      .catch((err) => {
        this.indexPromise = null;
        this.reportDiagnostic({
          sourceId: 'audio_bank_index',
          eventId: 'ensureIndex',
          bufferStatus: 'failed',
          contextState: 'uninitialized',
          playbackState: 'error',
          reason: err instanceof Error ? err.message : String(err),
        });
        return null;
      });

    return this.indexPromise;
  }

  public getIndex(): AudioBankIndex | null {
    return this.index;
  }

  public getAsset(id: string): AudioBankAsset | undefined {
    return this.byId.get(id);
  }

  public getByCategory(category: string): AudioBankAsset[] {
    return this.byCategory.get(category) || [];
  }

  public getBySubCategory(category: string, subCategory: string): AudioBankAsset[] {
    return this.bySubCategory.get(`${category}:${subCategory}`) || [];
  }

  public getCachedBuffer(id: string): AudioBuffer | null {
    return this.bufferCache.get(id) || null;
  }

  public pickRandomNonRepeating(pool: AudioBankAsset[], groupKey: string, historySize = 4): AudioBankAsset | null {
    if (!pool.length) return null;
    if (pool.length === 1) return pool[0];
    const recent = this.recentHistory.get(groupKey) || [];
    const candidates = pool.filter((a) => !recent.includes(a.id));
    const source = candidates.length > 0 ? candidates : pool;
    const picked = source[Math.floor(Math.random() * source.length)];
    const nextHist = [picked.id, ...recent].slice(0, Math.min(historySize, Math.max(1, pool.length - 1)));
    this.recentHistory.set(groupKey, nextHist);
    return picked;
  }

  private async fetchAudioBytesWithPersistentCache(url: string): Promise<ArrayBuffer> {
    const cacheName = 'omega-audio-bank-v1';
    try {
      if (typeof caches !== 'undefined') {
        const cache = await caches.open(cacheName);
        const cachedRes = await cache.match(url);
        if (cachedRes && cachedRes.ok) {
          return await cachedRes.arrayBuffer();
        }
        const netRes = await fetch(url);
        if (!netRes.ok) {
          const err = new Error(`HTTP ${netRes.status}`);
          (err as Error & { httpStatus?: number }).httpStatus = netRes.status;
          throw err;
        }
        cache.put(url, netRes.clone()).catch(() => {});
        return await netRes.arrayBuffer();
      }
    } catch (err) {
      const httpStatus = (err as { httpStatus?: number } | null)?.httpStatus;
      if (httpStatus === 404 || httpStatus === 410) throw err;
      // Fall through to standard fetch when Cache API is blocked/unavailable
    }
    const res = await fetch(url);
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      (err as Error & { httpStatus?: number }).httpStatus = res.status;
      throw err;
    }
    return await res.arrayBuffer();
  }

  private evictIdleBufferIfFull() {
    if (this.bufferCache.size < 400) return;
    // Never evict an AudioBuffer that currently has an active playing source!
    for (const key of this.bufferCache.keys()) {
      if ((this.playingAssetRefs.get(key) || 0) <= 0) {
        this.bufferCache.delete(key);
        return;
      }
    }
  }

  public async loadBuffer(ctx: AudioContext, id: string): Promise<AudioBuffer | null> {
    const existingBuf = this.bufferCache.get(id);
    if (existingBuf) {
      // Touch LRU order so frequently used samples remain pinned across gameplay & exports
      this.bufferCache.delete(id);
      this.bufferCache.set(id, existingBuf);
      return existingBuf;
    }
    if (!ctx || ctx.state === 'closed') {
      this.reportDiagnostic({
        sourceId: id,
        eventId: 'loadBuffer',
        bufferStatus: 'missing',
        contextState: ctx ? ctx.state : 'uninitialized',
        playbackState: 'blocked',
        reason: 'AudioContext closed or unavailable during decode request',
      });
      return null;
    }
    if (this.permanentFailedIds.has(id)) return null;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const transient = this.transientFailures.get(id);
    if (transient && nowMs < transient.retryAfterMs) {
      return null;
    }

    const existing = this.pendingDecodes.get(id);
    if (existing) return existing;

    await this.ensureIndex();
    const asset = this.byId.get(id);
    if (!asset || typeof fetch === 'undefined') {
      if (!asset && this.index) {
        this.permanentFailedIds.add(id);
      }
      return null;
    }

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const arr = await this.fetchAudioBytesWithPersistentCache(asset.oggUrl);
        if (ctx.state === 'closed') {
          throw new Error('Context closed before decodeAudioData');
        }
        const decoded = await ctx.decodeAudioData(arr);
        this.evictIdleBufferIfFull();
        this.bufferCache.set(id, decoded);
        this.transientFailures.delete(id);
        this.pendingDecodes.delete(id);
        return decoded;
      } catch (err) {
        this.pendingDecodes.delete(id);
        const httpStatus = (err as { httpStatus?: number } | null)?.httpStatus;
        const msg = err instanceof Error ? err.message : String(err);
        if (httpStatus === 404 || httpStatus === 410) {
          this.permanentFailedIds.add(id);
        } else {
          const prevAttempts = this.transientFailures.get(id)?.attempts || 0;
          const nextAttempts = prevAttempts + 1;
          // Backoff retry (1.2s -> 3.0s -> 6.0s) instead of permanently blacklisting!
          const backoffMs = Math.min(8000, 1200 * Math.pow(2, Math.min(3, nextAttempts - 1)));
          this.transientFailures.set(id, {
            attempts: nextAttempts,
            retryAfterMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) + backoffMs,
            reason: msg,
          });
        }
        this.reportDiagnostic({
          sourceId: id,
          eventId: `decode:${asset.oggUrl}`,
          bufferStatus: 'failed',
          contextState: ctx.state,
          playbackState: 'error',
          reason: msg,
        });
        return null;
      }
    })();

    this.pendingDecodes.set(id, promise);
    return promise;
  }

  /**
   * Warm up a curated set of gameplay-critical Kick, Bass, Boss, Combat, Impact & Weapon samples in background
   * so dynamic music and battle hits have real studio audio instantaneously with zero UI stalls.
   */
  public warmCoreSamples(ctx: AudioContext) {
    this.ensureIndex().then((idx) => {
      if (!idx || ctx.state === 'closed') return;
      const coreIds: string[] = [
        // Kick picks across categories (extra punchy/hard/boss for visceral hit layering)
        'kick_001', 'kick_011', 'kick_021', 'kick_022', 'kick_031', 'kick_041', 'kick_051',
        'kick_061', 'kick_081', 'kick_082', 'kick_101', 'kick_111', 'kick_112', 'kick_121', 'kick_131',
        // Bass picks across categories
        'bass_001', 'bass_011', 'bass_021', 'bass_031', 'bass_051', 'bass_061',
        'bass_071', 'bass_091', 'bass_101', 'bass_111', 'bass_121', 'bass_141',
        // Boss, Movement, Jump, Flight, Dash, Cinematic
        'boss_roar_01', 'boss_roar_02', 'boss_stomp_01', 'boss_awake_01', 'boss_enrage_01',
        'jump_launch_01', 'jump_double_01', 'land_heavy_01',
        'flight_whoosh_01', 'flight_dive_01', 'dash_flash_01', 'dash_teleport_01',
        'cine_drop_01', 'cine_riser_01',
      ];
      // Warm all core combat/impact/weapon/explosion/movement/flight/dash/jump pools in gentle batches so boot stays snappy
      const warmCounts: Record<string, number> = {
        COMBAT: 10,
        IMPACTS: 10,
        WEAPONS: 10,
        EXPLOSIONS: 8,
        MONSTERS: 5,
        FOOTSTEPS: 6,
        FLIGHT: 10,
        DASH: 8,
        JUMP: 11,
        MOVEMENT: 6,
      };
      const queue: string[] = [...coreIds];
      const queued = new Set<string>(coreIds);
      for (const [cat, count] of Object.entries(warmCounts)) {
        const list = this.byCategory.get(cat) || [];
        for (let i = 0; i < Math.min(count, list.length); i++) {
          const id = list[i].id;
          if (!queued.has(id)) {
            queued.add(id);
            queue.push(id);
          }
        }
      }
      const runBatched = async () => {
        const batchSize = 6;
        for (let i = 0; i < queue.length; i += batchSize) {
          if (ctx.state === 'closed') break;
          const batch = queue.slice(i, i + batchSize).filter((id) => this.byId.has(id) && !this.bufferCache.has(id));
          if (batch.length > 0) {
            await Promise.all(batch.map((id) => this.loadBuffer(ctx, id)));
          }
          await new Promise<void>((resolve) => window.setTimeout(resolve, 16));
        }
      };
      void runBatched();
    });
  }

  /**
   * Preload and decode a broad cross-category SFX/music sample bank into RAM before
   * starting OfflineAudioContext rendering so downloaded videos contain real game samples.
   */
  public async preloadAllForExport(
    ctx: AudioContext,
    onProgress?: (loaded: number, total: number) => void,
  ): Promise<number> {
    if (this.exportPreloadDone && this.bufferCache.size >= 40) {
      onProgress?.(this.bufferCache.size, this.bufferCache.size);
      return this.bufferCache.size;
    }
    if (this.exportPreloadPromise) {
      return this.exportPreloadPromise;
    }

    this.exportPreloadPromise = (async () => {
      const idx = await this.ensureIndex();
      if (!idx) return this.bufferCache.size;

      const categoryLimits: Record<string, number> = {
        WEAPONS: 8,
        COMBAT: 8,
        IMPACTS: 8,
        EXPLOSIONS: 6,
        BOSSES: 6,
        MONSTERS: 5,
        FOOTSTEPS: 5,
        FLIGHT: 10,
        DASH: 8,
        JUMP: 11,
        MOVEMENT: 6,
        KICK: 6,
        BASS: 5,
        WEATHER: 4,
        CINEMATIC: 3,
      };

      const idsToLoad: string[] = [];
      const seen = new Set<string>();
      const addId = (id: string) => {
        if (!seen.has(id) && this.byId.has(id) && !this.bufferCache.has(id) && !this.permanentFailedIds.has(id)) {
          seen.add(id);
          idsToLoad.push(id);
        }
      };

      for (const [cat, maxCount] of Object.entries(categoryLimits)) {
        const list = this.byCategory.get(cat) || [];
        for (let i = 0; i < Math.min(maxCount, list.length); i++) {
          addId(list[i].id);
        }
      }

      const total = idsToLoad.length;
      if (total === 0) {
        this.exportPreloadDone = true;
        return this.bufferCache.size;
      }

      const deadlineMs = performance.now() + 5500;
      const loadWithTimeout = (id: string) =>
        Promise.race([
          this.loadBuffer(ctx, id),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2200)),
        ]);

      let done = 0;
      const batchSize = 20;
      for (let i = 0; i < total; i += batchSize) {
        if (performance.now() >= deadlineMs || ctx.state === 'closed') break;
        const batch = idsToLoad.slice(i, i + batchSize);
        await Promise.all(batch.map((id) => loadWithTimeout(id)));
        done += batch.length;
        onProgress?.(Math.min(done, total), total);
      }

      this.exportPreloadDone = true;
      return this.bufferCache.size;
    })();

    try {
      return await this.exportPreloadPromise;
    } finally {
      this.exportPreloadPromise = null;
    }
  }

  public async preloadSpecificIds(ctx: AudioContext, ids: string[], maxWaitMs = 2500): Promise<void> {
    if (!ids.length) return;
    await this.ensureIndex();
    const missing: string[] = [];
    const seen = new Set<string>();
    for (const id of ids) {
      if (!seen.has(id) && this.byId.has(id) && !this.bufferCache.has(id) && !this.permanentFailedIds.has(id)) {
        seen.add(id);
        missing.push(id);
      }
    }
    if (missing.length === 0) return;

    const deadlineMs = performance.now() + maxWaitMs;
    const batchSize = 16;
    for (let i = 0; i < missing.length; i += batchSize) {
      if (performance.now() >= deadlineMs || ctx.state === 'closed') break;
      const batch = missing.slice(i, i + batchSize);
      await Promise.race([
        Promise.all(batch.map((id) => this.loadBuffer(ctx, id))),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    }
  }

  /**
   * Play a cached buffer synchronously if ready; returns true if played, false if caller should fall back to synth
   * while the sample lazily loads in the background.
   */
  public playCached(
    ctx: AudioContext,
    dest: AudioNode,
    id: string,
    opts?: SamplePlayOptions,
  ): boolean {
    if (!ctx || ctx.state === 'closed') {
      this.reportDiagnostic({
        sourceId: opts?.sourceId || id,
        eventId: opts?.eventId || id,
        bufferStatus: this.bufferCache.has(id) ? 'ready' : 'missing',
        contextState: ctx ? ctx.state : 'uninitialized',
        playbackState: 'blocked',
        reason: 'AudioContext closed before sample playback',
      });
      return false;
    }
    const buf = this.bufferCache.get(id);
    if (!buf) {
      // Trigger background load for future plays without stalling this frame
      void this.loadBuffer(ctx, id);
      return false;
    }

    const groupKey = opts?.groupKey || 'default';
    const maxPoly = opts?.maxGroupPolyphony ?? 10;
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let activeList = this.groupVoices.get(groupKey);
    if (activeList) {
      for (let i = activeList.length - 1; i >= 0; i--) {
        if (nowPerf >= activeList[i]) activeList.splice(i, 1);
      }
    } else {
      activeList = [];
      this.groupVoices.set(groupKey, activeList);
    }
    if (activeList.length >= maxPoly) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = Boolean(opts?.loop);

    const pitchMin = Number.isFinite(opts?.pitchMin) ? Number(opts?.pitchMin) : 1.0;
    const pitchMax = Number.isFinite(opts?.pitchMax) ? Number(opts?.pitchMax) : 1.0;
    const jitterRate = pitchMin === pitchMax ? pitchMin : pitchMin + Math.random() * (pitchMax - pitchMin);
    const rawRate = (Number.isFinite(opts?.rate) ? Number(opts?.rate) : 1.0) * jitterRate;
    const effectiveRate = Math.max(0.25, Math.min(3.0, Number.isFinite(rawRate) ? rawRate : 1.0));
    const rawGain = Number.isFinite(opts?.gain) ? Number(opts?.gain) : 0.52;
    const effectiveGain = Math.max(0.001, Math.min(0.82, rawGain));

    // Mirror exact real sample trigger into OfflineAudioContext recorder during offline video export
    if (this.offlineClockFn && this.offlineRecordedSamples.length < 60000) {
      const tSec = Math.max(0, this.offlineClockFn());
      const prevSampleT = this.offlineLastSampleByAsset.get(id) ?? -1;
      if (tSec - prevSampleT >= 0.04) {
        this.offlineLastSampleByAsset.set(id, tSec);
        this.offlineRecordedSamples.push({
          timeSec: tSec,
          assetId: id,
          gain: effectiveGain,
          rate: effectiveRate,
          ...(opts?.filterCutoffHz ? { filterCutoffHz: opts.filterCutoffHz, filterType: opts.filterType ?? 'lowpass' } : {}),
          groupKey: opts?.groupKey,
        });
      }
    }

    src.playbackRate.setValueAtTime(effectiveRate, ctx.currentTime);

    const g = ctx.createGain();
    g.gain.setValueAtTime(effectiveGain, ctx.currentTime);

    let filterNode: BiquadFilterNode | null = null;
    if (opts?.filterCutoffHz && Number.isFinite(opts.filterCutoffHz) && typeof ctx.createBiquadFilter === 'function') {
      const f = ctx.createBiquadFilter();
      f.type = opts.filterType ?? 'lowpass';
      f.frequency.setValueAtTime(Math.max(60, Math.min(18000, opts.filterCutoffHz)), ctx.currentTime);
      src.connect(f).connect(g).connect(dest);
      filterNode = f;
    } else {
      src.connect(g).connect(dest);
    }

    // Track true duration (never truncated arbitrarily to 4s so VoicePool protects long samples!)
    const actualDurSec = opts?.loop ? 8.0 : Math.max(0.08, (buf.duration || 0.5) / effectiveRate);
    const estDurMs = Math.max(120, actualDurSec * 1000 + 80);
    const expiresAt = nowPerf + estDurMs;
    activeList.push(expiresAt);
    this.playingAssetRefs.set(id, (this.playingAssetRefs.get(id) || 0) + 1);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      const curRef = this.playingAssetRefs.get(id) || 0;
      if (curRef <= 1) this.playingAssetRefs.delete(id);
      else this.playingAssetRefs.set(id, curRef - 1);

      const list = this.groupVoices.get(groupKey);
      if (list) {
        const idx = list.indexOf(expiresAt);
        if (idx >= 0) list.splice(idx, 1);
      }
      try {
        src.disconnect();
        filterNode?.disconnect();
        g.disconnect();
      } catch {
        // Ignore already disconnected source nodes on context shutdown
      }
      opts?.onEnded?.();
    };
    src.onended = cleanup;

    try {
      opts?.onNodeSpawned?.(src, actualDurSec);
      src.start(ctx.currentTime);
      return true;
    } catch (err) {
      cleanup();
      this.reportDiagnostic({
        sourceId: opts?.sourceId || id,
        eventId: opts?.eventId || id,
        bufferStatus: 'ready',
        contextState: ctx.state,
        playbackState: 'error',
        reason: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  /**
   * Play a non-repeating random sample from a category or sub-category if cached; lazy-loads otherwise.
   */
  public playCategorySample(
    ctx: AudioContext,
    dest: AudioNode,
    category: string,
    subCategory?: string,
    opts?: SamplePlayOptions,
  ): boolean {
    const pool = subCategory ? this.getBySubCategory(category, subCategory) : this.getByCategory(category);
    if (!pool.length) {
      void this.ensureIndex();
      return false;
    }
    const groupKey = opts?.groupKey || (subCategory ? `${category}:${subCategory}` : category);
    const cachedPool = pool.filter((a) => this.bufferCache.has(a.id));
    if (!cachedPool.length) {
      const retryPool = pool.filter((a) => !this.permanentFailedIds.has(a.id));
      const pickPool = retryPool.length > 0 ? retryPool : pool;
      const pick = pickPool[Math.floor(Math.random() * pickPool.length)];
      void this.loadBuffer(ctx, pick.id);
      return false;
    }
    const chosen = this.pickRandomNonRepeating(cachedPool, groupKey, 4);
    if (!chosen) return false;
    // Also opportunistically warm one uncached neighbor for richer rotation over time
    if (cachedPool.length < Math.min(8, pool.length)) {
      const uncached = pool.find((a) => !this.bufferCache.has(a.id) && !this.permanentFailedIds.has(a.id));
      if (uncached) void this.loadBuffer(ctx, uncached.id);
    }
    return this.playCached(ctx, dest, chosen.id, { ...opts, groupKey });
  }

  public async previewAsset(ctx: AudioContext, dest: AudioNode, id: string, gain = 0.85): Promise<boolean> {
    const buf = await this.loadBuffer(ctx, id);
    if (!buf) {
      this.reportDiagnostic({
        sourceId: id,
        eventId: 'previewAsset',
        bufferStatus: 'failed',
        contextState: ctx.state,
        playbackState: 'error',
        reason: this.transientFailures.get(id)?.reason || 'Asset buffer unavailable after loadBuffer()',
      });
      return false;
    }
    return this.playCached(ctx, dest, id, {
      gain,
      maxGroupPolyphony: 6,
      groupKey: 'preview',
      sourceId: id,
      eventId: 'previewAsset',
    });
  }

  public dispose() {
    this.bufferCache.clear();
    this.pendingDecodes.clear();
    this.transientFailures.clear();
    this.playingAssetRefs.clear();
    this.recentHistory.clear();
    this.groupVoices.clear();
    this.diagnosticReporter = null;
  }
}
