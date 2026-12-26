export interface BackgroundRuntimeStatus {
  enabled: boolean;
  isHidden: boolean;
  workerClockActive: boolean;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  webLockActive: boolean;
  webLockSupported: boolean;
  audioKeepAliveActive: boolean;
  directoryPickerSupported: boolean;
  folderConnected: boolean;
  folderName: string | null;
  directSavedCount: number;
  fallbackDownloadCount: number;
  backgroundTicks: number;
  exportActive: boolean;
  lastError: string | null;
}

const BG_SETTINGS_KEY = 'omega_bg_runtime_config_v1';

interface WorkerTimerMsg {
  id: number;
  delayMs: number;
}

type PendingTimerEntry = {
  resolve: () => void;
};

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

interface DirectoryHandleLike {
  name: string;
  queryPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
      abort?: () => Promise<void>;
    }>;
  }>;
}

/**
 * 5-Technology Background Runtime Engine:
 * 1. Dedicated Web Worker Unthrottled High-Precision Clock (escapes Chrome rAF pause & 1000ms timer clamp)
 * 2. Screen Wake Lock API (prevents OS sleep / hibernation while exporting)
 * 3. Web Locks API + beforeunload guard (prevents Chromium Memory Saver tab discarding)
 * 4. Inaudible AudioContext + MediaSession keep-alive anchor (disables intensive timer throttling)
 * 5. File System Access API direct folder auto-writer (writes 1K–10K clips straight to disk without download blocking)
 */
export class BackgroundRuntimeEngine {
  private enabled = true;
  private exportActive = false;
  private isHidden = typeof document !== 'undefined' ? document.hidden : false;
  private worker: Worker | null = null;
  private workerReady = false;
  private timerSeq = 1;
  private timerCallbacks = new Map<number, PendingTimerEntry>();
  private wakeLockSentinel: WakeLockSentinelLike | null = null;
  private webLockRelease: (() => void) | null = null;
  private webLockHolding = false;
  private keepAliveCtx: AudioContext | null = null;
  private keepAliveSource: AudioBufferSourceNode | null = null;
  private keepAliveActive = false;
  private dirHandle: DirectoryHandleLike | null = null;
  private directSavedCount = 0;
  private fallbackDownloadCount = 0;
  private backgroundTicks = 0;
  private lastError: string | null = null;
  private listeners = new Set<(status: BackgroundRuntimeStatus) => void>();
  private disposed = false;

  private boundVisibilityChange: (() => void) | null = null;
  private boundBeforeUnload: ((e: BeforeUnloadEvent) => void) | null = null;

  constructor() {
    this.loadSettings();
    this.initWorker();
    this.attachDomListeners();
    if (this.enabled) {
      void this.syncProtectionState();
    }
  }

  private loadSettings() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(BG_SETTINGS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{ enabled: boolean }>;
      if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
    } catch {
      // Ignore storage errors
    }
  }

  private saveSettings() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(BG_SETTINGS_KEY, JSON.stringify({ enabled: this.enabled }));
    } catch {
      // Ignore storage errors
    }
  }

  // Tech 1: Dedicated inline Blob Web Worker clock (not throttled when tab is hidden)
  private initWorker() {
    if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
      return;
    }
    try {
      const code = `
        const pending = new Map();
        self.onmessage = function(e) {
          const d = e.data;
          if (!d) return;
          if (d.cmd === 'cancel') {
            const tid = pending.get(d.id);
            if (tid !== undefined) {
              clearTimeout(tid);
              pending.delete(d.id);
            }
            return;
          }
          if (d.cmd === 'set') {
            const delay = Math.max(0, Number(d.delayMs) || 0);
            const tid = setTimeout(function() {
              pending.delete(d.id);
              self.postMessage({ id: d.id });
            }, delay);
            pending.set(d.id, tid);
          }
        };
      `;
      const blob = new Blob([code], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);
      URL.revokeObjectURL(blobUrl);
      worker.onmessage = (ev: MessageEvent<{ id?: number }>) => {
        const id = ev.data?.id;
        if (typeof id !== 'number') return;
        const entry = this.timerCallbacks.get(id);
        if (entry) {
          this.timerCallbacks.delete(id);
          entry.resolve();
        }
      };
      worker.onerror = () => {
        this.workerReady = false;
        this.emit();
      };
      this.worker = worker;
      this.workerReady = true;
    } catch {
      this.worker = null;
      this.workerReady = false;
    }
  }

  private attachDomListeners() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    this.boundVisibilityChange = () => {
      this.isHidden = document.hidden;
      if (!document.hidden && (this.enabled || this.exportActive)) {
        void this.acquireWakeLock();
        void this.ensureAudioKeepAlive();
      }
      this.emit();
    };
    this.boundBeforeUnload = (e: BeforeUnloadEvent) => {
      if (this.exportActive) {
        e.preventDefault();
        e.returnValue = 'Đang kết xuất video hàng loạt trong nền — bạn có chắc muốn đóng trang?';
      }
    };
    document.addEventListener('visibilitychange', this.boundVisibilityChange);
    window.addEventListener('beforeunload', this.boundBeforeUnload);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean) {
    this.enabled = next;
    this.saveSettings();
    void this.syncProtectionState();
    this.emit();
  }

  public setExportActive(active: boolean) {
    this.exportActive = active;
    void this.syncProtectionState();
    this.emit();
  }

  public notifyBackgroundTick() {
    this.backgroundTicks++;
  }

  public notifyFallbackDownload() {
    this.fallbackDownloadCount++;
    this.emit();
  }

  public isTabHidden(): boolean {
    return typeof document !== 'undefined' ? document.hidden : false;
  }

  public shouldRunBackgroundClock(): boolean {
    return (this.enabled || this.exportActive) && this.isTabHidden();
  }

  /**
   * Unthrottled timeout powered by the Dedicated Web Worker.
   * Returns a cancel function so callers can clean up cleanly.
   */
  public scheduleTimeout(cb: () => void, delayMs: number): () => void {
    const safeDelay = Math.max(0, delayMs);
    if (!this.worker || !this.workerReady) {
      const tid = window.setTimeout(cb, safeDelay);
      return () => window.clearTimeout(tid);
    }
    const id = this.timerSeq++;
    let cancelled = false;
    this.timerCallbacks.set(id, {
      resolve: () => {
        if (!cancelled) cb();
      },
    });
    const msg: WorkerTimerMsg = { id, delayMs: safeDelay };
    this.worker.postMessage({ cmd: 'set', ...msg });
    return () => {
      cancelled = true;
      if (this.timerCallbacks.delete(id)) {
        this.worker?.postMessage({ cmd: 'cancel', id });
      }
    };
  }

  public sleepUnthrottled(delayMs: number): Promise<void> {
    return new Promise((resolve) => {
      this.scheduleTimeout(resolve, delayMs);
    });
  }

  private async syncProtectionState() {
    const active = this.enabled || this.exportActive;
    if (active) {
      await Promise.all([
        this.acquireWakeLock(),
        this.acquireWebLock(),
        this.ensureAudioKeepAlive(),
      ]);
      this.updateMediaSession(true);
    } else {
      await this.releaseWakeLock();
      this.releaseWebLock();
      this.stopAudioKeepAlive();
      this.updateMediaSession(false);
    }
    this.emit();
  }

  // Tech 2: Screen Wake Lock API
  private async acquireWakeLock() {
    if (this.wakeLockSentinel && !this.wakeLockSentinel.released) return;
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    try {
      const sentinel = await nav.wakeLock.request('screen');
      this.wakeLockSentinel = sentinel;
      sentinel.addEventListener?.('release', () => {
        if (this.wakeLockSentinel === sentinel) {
          this.wakeLockSentinel = null;
          this.emit();
        }
      });
    } catch {
      // Ignore if browser/iframe policy denies wake lock
    }
  }

  private async releaseWakeLock() {
    const s = this.wakeLockSentinel;
    this.wakeLockSentinel = null;
    if (s && !s.released) {
      try {
        await s.release();
      } catch {
        // Ignore release errors
      }
    }
  }

  // Tech 3: Web Locks API (prevents Chrome Memory Saver discarding)
  private async acquireWebLock() {
    if (this.webLockHolding) return;
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      locks?: {
        request: (
          name: string,
          options: { mode: 'exclusive'; ifAvailable?: boolean },
          callback: (lock: unknown) => Promise<void>,
        ) => Promise<void>;
      };
    };
    if (!nav.locks || typeof nav.locks.request !== 'function') return;
    this.webLockHolding = true;
    try {
      void nav.locks.request(
        'omega-realm-background-runtime',
        { mode: 'exclusive', ifAvailable: true },
        (lock) => {
          if (!lock) {
            this.webLockHolding = false;
            return Promise.resolve();
          }
          return new Promise<void>((resolve) => {
            this.webLockRelease = () => {
              this.webLockRelease = null;
              this.webLockHolding = false;
              resolve();
            };
            this.emit();
          });
        },
      );
    } catch {
      this.webLockHolding = false;
    }
  }

  private releaseWebLock() {
    if (this.webLockRelease) {
      this.webLockRelease();
    }
  }

  // Tech 4: Ultra-quiet WebAudio keep-alive anchor + MediaSession metadata
  public unlockKeepAliveFromGesture() {
    if (this.enabled || this.exportActive) {
      void this.ensureAudioKeepAlive();
      void this.acquireWakeLock();
      void this.acquireWebLock();
    }
  }

  private async ensureAudioKeepAlive() {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.keepAliveCtx || this.keepAliveCtx.state === 'closed') {
        this.keepAliveCtx = new AudioCtx({ latencyHint: 'playback' });
      }
      if (this.keepAliveCtx.state === 'suspended') {
        await this.keepAliveCtx.resume().catch(() => undefined);
      }
      if (!this.keepAliveSource && this.keepAliveCtx.state === 'running') {
        // Create 1s ultra-low-amplitude zero-DC silent loop (inaudible, prevents tab freeze)
        const sr = this.keepAliveCtx.sampleRate;
        const buf = this.keepAliveCtx.createBuffer(1, sr, sr);
        const data = buf.getChannelData(0);
        // Tiny sub-audible pulse well below noise floor (-110 dBFS) so browser recognizes active stream
        for (let i = 0; i < data.length; i += 256) {
          data[i] = (i % 512 === 0 ? 1 : -1) * 0.000003;
        }
        const src = this.keepAliveCtx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const gain = this.keepAliveCtx.createGain();
        gain.gain.value = 1.0;
        src.connect(gain);
        gain.connect(this.keepAliveCtx.destination);
        src.start();
        this.keepAliveSource = src;
        this.keepAliveActive = true;
        this.emit();
      } else if (this.keepAliveCtx.state === 'running' && this.keepAliveSource) {
        this.keepAliveActive = true;
      }
    } catch {
      this.keepAliveActive = false;
    }
  }

  private stopAudioKeepAlive() {
    if (this.keepAliveSource) {
      try {
        this.keepAliveSource.stop();
        this.keepAliveSource.disconnect();
      } catch {
        // Ignore already stopped
      }
      this.keepAliveSource = null;
    }
    this.keepAliveActive = false;
    if (this.keepAliveCtx && this.keepAliveCtx.state !== 'closed') {
      void this.keepAliveCtx.close().catch(() => undefined);
      this.keepAliveCtx = null;
    }
  }

  private updateMediaSession(active: boolean) {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as Navigator & {
      mediaSession?: {
        metadata: unknown;
        playbackState?: 'none' | 'paused' | 'playing';
      };
    };
    if (!nav.mediaSession) return;
    try {
      if (active && typeof MediaMetadata !== 'undefined') {
        nav.mediaSession.metadata = new MediaMetadata({
          title: this.exportActive ? 'Omega Realm · Đang kết xuất video nền' : 'Omega Realm · Chạy nền ổn định',
          artist: 'Background Render Engine',
          album: 'Auto Export Queue',
        });
        nav.mediaSession.playbackState = 'playing';
      } else {
        nav.mediaSession.playbackState = 'none';
      }
    } catch {
      // Ignore unsupported MediaMetadata environments
    }
  }

  // Tech 5: Direct Folder Auto-Save via File System Access API
  public isDirectoryPickerSupported(): boolean {
    return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
  }

  public async pickOutputDirectory(): Promise<{ ok: boolean; name: string | null; error?: string }> {
    const win = window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'readwrite'; id?: string }) => Promise<DirectoryHandleLike>;
    };
    if (typeof win.showDirectoryPicker !== 'function') {
      const msg = 'Trình duyệt không hỗ trợ chọn thư mục trực tiếp (khuyên dùng Chrome/Edge máy tính).';
      this.lastError = msg;
      this.emit();
      return { ok: false, name: null, error: msg };
    }
    try {
      const handle = await win.showDirectoryPicker({ mode: 'readwrite', id: 'omega-realm-exports' });
      this.dirHandle = handle;
      this.lastError = null;
      this.emit();
      return { ok: true, name: handle.name };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đã hủy chọn thư mục.';
      // Don't treat user abort as fatal error
      if (!/abort|cancel/i.test(msg)) {
        this.lastError = msg;
        this.emit();
      }
      return { ok: false, name: null, error: msg };
    }
  }

  public clearOutputDirectory() {
    this.dirHandle = null;
    this.emit();
  }

  public hasOutputDirectory(): boolean {
    return Boolean(this.dirHandle);
  }

  public async tryWriteBlobToDirectory(blob: Blob, filename: string): Promise<boolean> {
    const handle = this.dirHandle;
    if (!handle) return false;
    try {
      if (typeof handle.queryPermission === 'function') {
        const perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm !== 'granted') {
          if (typeof handle.requestPermission === 'function' && !this.isTabHidden()) {
            const req = await handle.requestPermission({ mode: 'readwrite' });
            if (req !== 'granted') return false;
          } else {
            return false;
          }
        }
      }
      const fileHandle = await handle.getFileHandle(filename, { create: true });
      const writable = await fileHandle.createWritable();
      try {
        await writable.write(blob);
        await writable.close();
      } catch (writeErr) {
        if (typeof writable.abort === 'function') {
          await writable.abort().catch(() => undefined);
        }
        throw writeErr;
      }
      this.directSavedCount++;
      this.lastError = null;
      this.emit();
      return true;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      this.emit();
      return false;
    }
  }

  public getStatus(): BackgroundRuntimeStatus {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { wakeLock?: unknown; locks?: unknown }) : null;
    return {
      enabled: this.enabled,
      isHidden: this.isHidden,
      workerClockActive: this.workerReady,
      wakeLockActive: Boolean(this.wakeLockSentinel && !this.wakeLockSentinel.released),
      wakeLockSupported: Boolean(nav && nav.wakeLock),
      webLockActive: this.webLockHolding,
      webLockSupported: Boolean(nav && nav.locks),
      audioKeepAliveActive: this.keepAliveActive,
      directoryPickerSupported: this.isDirectoryPickerSupported(),
      folderConnected: Boolean(this.dirHandle),
      folderName: this.dirHandle?.name ?? null,
      directSavedCount: this.directSavedCount,
      fallbackDownloadCount: this.fallbackDownloadCount,
      backgroundTicks: this.backgroundTicks,
      exportActive: this.exportActive,
      lastError: this.lastError,
    };
  }

  public subscribe(listener: (status: BackgroundRuntimeStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    if (this.disposed) return;
    const st = this.getStatus();
    for (const fn of this.listeners) {
      try {
        fn(st);
      } catch {
        // Ignore subscriber error
      }
    }
  }

  public dispose() {
    this.disposed = true;
    if (this.boundVisibilityChange && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.boundVisibilityChange);
    }
    if (this.boundBeforeUnload && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.boundBeforeUnload);
    }
    void this.releaseWakeLock();
    this.releaseWebLock();
    this.stopAudioKeepAlive();
    this.updateMediaSession(false);
    this.timerCallbacks.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.workerReady = false;
    }
    this.listeners.clear();
  }
}

export const backgroundRuntime = new BackgroundRuntimeEngine();
