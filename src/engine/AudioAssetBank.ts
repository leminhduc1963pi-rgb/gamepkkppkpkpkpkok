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

/**
 * Lazy-loading OGG/WAV Sample Bank & Variation Engine for the 500+ asset library.
 * Provides:
 * - On-demand fetch + Web Audio decodeAudioData caching with LRU safety
 * - Controlled pitch/gain/filter variation per trigger
 * - Anti-repeat ring history so the same sample never plays twice in a row
 * - Per-group polyphony caps to protect CPU/headroom in 100-1,000 fighter battles
 */
export class AudioAssetBank {
  private indexPromise: Promise<AudioBankIndex | null> | null = null;
  private index: AudioBankIndex | null = null;
  private byId = new Map<string, AudioBankAsset>();
  private byCategory = new Map<string, AudioBankAsset[]>();
  private bySubCategory = new Map<string, AudioBankAsset[]>();

  private bufferCache = new Map<string, AudioBuffer>();
  private pendingDecodes = new Map<string, Promise<AudioBuffer | null>>();
  private failedIds = new Set<string>();

  // Anti-repeat history ring per group
  private recentHistory = new Map<string, string[]>();
  private groupVoices = new Map<string, number>();

  // Offline export sample recorder (exact real samples played during offline frame stepping)
  private offlineClockFn: (() => number) | null = null;
  private offlineRecordedSamples: RecordedBankSample[] = [];
  private offlineLastSampleByAsset = new Map<string, number>();
  private exportPreloadDone = false;
  private exportPreloadPromise: Promise<number> | null = null;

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
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AudioBankIndex | null) => {
        if (!data || !Array.isArray(data.assets)) return null;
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
      .catch(() => null);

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
        if (!netRes.ok) throw new Error(`HTTP ${netRes.status}`);
        cache.put(url, netRes.clone()).catch(() => {});
        return await netRes.arrayBuffer();
      }
    } catch {
      // Fall through to standard fetch when Cache API is blocked/unavailable
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.arrayBuffer();
  }

  public async loadBuffer(ctx: AudioContext, id: string): Promise<AudioBuffer | null> {
    const existingBuf = this.bufferCache.get(id);
    if (existingBuf) {
      // Touch LRU order so frequently used samples remain pinned across exports
      this.bufferCache.delete(id);
      this.bufferCache.set(id, existingBuf);
      return existingBuf;
    }
    if (this.failedIds.has(id)) return null;
    const existing = this.pendingDecodes.get(id);
    if (existing) return existing;

    await this.ensureIndex();
    const asset = this.byId.get(id);
    if (!asset || typeof fetch === 'undefined') return null;

    const promise = this.fetchAudioBytesWithPersistentCache(asset.oggUrl)
      .then((arr) => ctx.decodeAudioData(arr))
      .then((decoded) => {
        // Keep up to 400 decoded AudioBuffers hot in RAM across gameplay & repeated video exports
        if (this.bufferCache.size >= 400) {
          const oldestKey = this.bufferCache.keys().next().value;
          if (oldestKey) this.bufferCache.delete(oldestKey);
        }
        this.bufferCache.set(id, decoded);
        this.pendingDecodes.delete(id);
        return decoded;
      })
      .catch(() => {
        this.failedIds.add(id);
        this.pendingDecodes.delete(id);
        return null;
      });

    this.pendingDecodes.set(id, promise);
    return promise;
  }

  /**
   * Warm up a curated set of gameplay-critical Kick, Bass, Boss, Combat, Impact & Weapon samples in background
   * so dynamic music and battle hits have real studio audio instantaneously with zero UI stalls.
   */
  public warmCoreSamples(ctx: AudioContext) {
    this.ensureIndex().then((idx) => {
      if (!idx) return;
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
      for (const id of coreIds) {
        if (this.byId.has(id)) {
          this.loadBuffer(ctx, id).catch(() => {});
        }
      }
      // Warm rich combat/impact/weapon/explosion pools so hits sound heavy & metallic immediately
      const warmCounts: Record<string, number> = {
        COMBAT: 10,
        IMPACTS: 10,
        WEAPONS: 10,
        EXPLOSIONS: 8,
        MONSTERS: 5,
        FOOTSTEPS: 6,
      };
      for (const [cat, count] of Object.entries(warmCounts)) {
        const list = this.byCategory.get(cat) || [];
        for (let i = 0; i < Math.min(count, list.length); i++) {
          this.loadBuffer(ctx, list[i].id).catch(() => {});
        }
      }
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
        KICK: 6,
        BASS: 5,
        WEATHER: 4,
        CINEMATIC: 3,
      };

      const idsToLoad: string[] = [];
      const seen = new Set<string>();
      const addId = (id: string) => {
        if (!seen.has(id) && this.byId.has(id) && !this.bufferCache.has(id) && !this.failedIds.has(id)) {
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
          this.loadBuffer(ctx, id).catch(() => null),
          new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2200)),
        ]);

      let done = 0;
      const batchSize = 20;
      for (let i = 0; i < total; i += batchSize) {
        if (performance.now() >= deadlineMs) break;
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
      if (!seen.has(id) && this.byId.has(id) && !this.bufferCache.has(id) && !this.failedIds.has(id)) {
        seen.add(id);
        missing.push(id);
      }
    }
    if (missing.length === 0) return;

    const deadlineMs = performance.now() + maxWaitMs;
    const batchSize = 16;
    for (let i = 0; i < missing.length; i += batchSize) {
      if (performance.now() >= deadlineMs) break;
      const batch = missing.slice(i, i + batchSize);
      await Promise.race([
        Promise.all(batch.map((id) => this.loadBuffer(ctx, id).catch(() => null))),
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
    const buf = this.bufferCache.get(id);
    if (!buf) {
      // Trigger background load for future plays without stalling this frame
      this.loadBuffer(ctx, id).catch(() => {});
      return false;
    }

    const groupKey = opts?.groupKey || 'default';
    const maxPoly = opts?.maxGroupPolyphony ?? 10;
    const curPoly = this.groupVoices.get(groupKey) || 0;
    if (curPoly >= maxPoly) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = Boolean(opts?.loop);

    const pitchMin = opts?.pitchMin ?? 1.0;
    const pitchMax = opts?.pitchMax ?? 1.0;
    const jitterRate = pitchMin === pitchMax ? pitchMin : pitchMin + Math.random() * (pitchMax - pitchMin);
    const effectiveRate = (opts?.rate ?? 1.0) * jitterRate;
    const effectiveGain = Math.max(0.001, Math.min(0.82, opts?.gain ?? 0.52));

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

    if (opts?.filterCutoffHz && typeof ctx.createBiquadFilter === 'function') {
      const f = ctx.createBiquadFilter();
      f.type = opts.filterType ?? 'lowpass';
      f.frequency.setValueAtTime(Math.max(60, Math.min(18000, opts.filterCutoffHz)), ctx.currentTime);
      src.connect(f).connect(g).connect(dest);
    } else {
      src.connect(g).connect(dest);
    }

    this.groupVoices.set(groupKey, curPoly + 1);
    src.onended = () => {
      const prev = this.groupVoices.get(groupKey) || 1;
      this.groupVoices.set(groupKey, Math.max(0, prev - 1));
      try {
        src.disconnect();
        g.disconnect();
      } catch {}
      opts?.onEnded?.();
    };

    try {
      src.start(ctx.currentTime);
      return true;
    } catch {
      const prev = this.groupVoices.get(groupKey) || 1;
      this.groupVoices.set(groupKey, Math.max(0, prev - 1));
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
      this.ensureIndex().catch(() => {});
      return false;
    }
    const groupKey = opts?.groupKey || (subCategory ? `${category}:${subCategory}` : category);
    const cachedPool = pool.filter((a) => this.bufferCache.has(a.id));
    if (!cachedPool.length) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.loadBuffer(ctx, pick.id).catch(() => {});
      return false;
    }
    const chosen = this.pickRandomNonRepeating(cachedPool, groupKey, 4);
    if (!chosen) return false;
    // Also opportunistically warm one uncached neighbor for richer rotation over time
    if (cachedPool.length < Math.min(8, pool.length)) {
      const uncached = pool.find((a) => !this.bufferCache.has(a.id) && !this.failedIds.has(a.id));
      if (uncached) this.loadBuffer(ctx, uncached.id).catch(() => {});
    }
    return this.playCached(ctx, dest, chosen.id, { ...opts, groupKey });
  }

  public async previewAsset(ctx: AudioContext, dest: AudioNode, id: string, gain = 0.85): Promise<boolean> {
    const buf = await this.loadBuffer(ctx, id);
    if (!buf) return false;
    return this.playCached(ctx, dest, id, { gain, maxGroupPolyphony: 6, groupKey: 'preview' });
  }

  public dispose() {
    this.bufferCache.clear();
    this.pendingDecodes.clear();
    this.recentHistory.clear();
    this.groupVoices.clear();
  }
}
