import { BiomeId, WeatherMode } from '../types/game';
import { AudioMixer } from './AudioMixer';
import { ReverbEnvironment } from './AudioTypes';
import { BattlefieldMapId } from './MapManager';

interface PendingThunder {
  delay: number;
  x: number;
  y: number;
  z: number;
  distance: number;
}

export class EnvironmentAudioEngine {
  private started = false;
  private boundCtx: AudioContext | null = null;

  // Continuous Wind Synthesizer
  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  // Continuous Rain / Storm Bed
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;

  // Continuous Water / River / Waterfall Flow
  private waterSrc: AudioBufferSourceNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private waterGain: GainNode | null = null;

  private pendingThunders: PendingThunder[] = [];
  private natureAccentTimer = 2.4;

  constructor(private readonly mixer: AudioMixer) {}

  private ensureLoops(ctx: AudioContext, envBus: AudioNode) {
    if (this.started && this.boundCtx === ctx) return;
    if (this.started && this.boundCtx !== ctx) {
      for (const src of [this.windSrc, this.rainSrc, this.waterSrc]) {
        if (src) {
          try {
            src.stop();
            src.disconnect();
          } catch {}
        }
      }
      this.windSrc = null;
      this.rainSrc = null;
      this.waterSrc = null;
      this.windGain = null;
      this.rainGain = null;
      this.waterGain = null;
      this.started = false;
    }
    if (!this.mixer.noisePink || !this.mixer.noiseWhite || !this.mixer.noiseBrown) return;
    this.boundCtx = ctx;
    this.started = true;
    const now = ctx.currentTime;

    // 1. Speed & Weather Reactive Wind Loop
    const wSrc = ctx.createBufferSource();
    wSrc.buffer = this.mixer.noisePink;
    wSrc.loop = true;
    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.setValueAtTime(320, now);
    wFilter.Q.setValueAtTime(1.2, now);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.015, now);
    wSrc.connect(wFilter).connect(wGain).connect(envBus);
    wSrc.start(now);
    this.windSrc = wSrc;
    this.windFilter = wFilter;
    this.windGain = wGain;

    // 2. Storm Rain Loop
    const rSrc = ctx.createBufferSource();
    rSrc.buffer = this.mixer.noiseWhite;
    rSrc.loop = true;
    const rFilter = ctx.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.setValueAtTime(2200, now);
    rFilter.Q.setValueAtTime(0.65, now);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.0001, now);
    rSrc.connect(rFilter).connect(rGain).connect(envBus);
    rSrc.start(now);
    this.rainSrc = rSrc;
    this.rainFilter = rFilter;
    this.rainGain = rGain;

    // 3. River / Ocean / Waterfall Loop
    const wtSrc = ctx.createBufferSource();
    wtSrc.buffer = this.mixer.noiseBrown;
    wtSrc.loop = true;
    const wtFilter = ctx.createBiquadFilter();
    wtFilter.type = 'lowpass';
    wtFilter.frequency.setValueAtTime(680, now);
    const wtGain = ctx.createGain();
    wtGain.gain.setValueAtTime(0.0001, now);
    wtSrc.connect(wtFilter).connect(wtGain).connect(envBus);
    wtSrc.start(now);
    this.waterSrc = wtSrc;
    this.waterFilter = wtFilter;
    this.waterGain = wtGain;
  }

  public scheduleThunderFromFlash(flashX: number, flashY: number, flashZ: number, listenerPos: { x: number; y: number; z: number }) {
    const dist = Math.hypot(flashX - listenerPos.x, flashY - listenerPos.y, flashZ - listenerPos.z);
    // Speed of sound ~343 m/s, scaled comfortably for gameplay pacing
    const delay = Math.max(0.14, Math.min(2.1, dist / 343));
    this.pendingThunders.push({ delay, x: flashX, y: flashY, z: flashZ, distance: dist });
  }

  public update(
    realDt: number,
    elapsed: number,
    params: {
      biome: BiomeId;
      mapId: BattlefieldMapId;
      weather: WeatherMode;
      reverbEnv: ReverbEnvironment;
      playerSpeed: number;
      altitudeMeters: number;
      nearWater: boolean;
      listenerPos: { x: number; y: number; z: number };
    },
  ) {
    if (this.mixer.muted) {
      if (this.mixer.ctx && this.windGain && this.rainGain && this.waterGain) {
        const now = this.mixer.ctx.currentTime;
        this.windGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.rainGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.waterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
      return;
    }

    const ctx = this.mixer.ensureContext();
    const envBus = this.mixer.getBusNode('environment');
    if (!ctx || !envBus || ctx.state === 'closed') return;
    try {
      this.ensureLoops(ctx, envBus);
    } catch {
      return;
    }

    const now = ctx.currentTime;
    const isSheltered = params.reverbEnv === 'cave' || params.reverbEnv === 'temple' || params.reverbEnv === 'enclosed';
    const safeSpeed = Number.isFinite(params.playerSpeed) ? Math.max(0, params.playerSpeed) : 0;
    const safeAlt = Number.isFinite(params.altitudeMeters) ? Math.max(0, params.altitudeMeters) : 0;
    const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;

    try {
      // 1. Dynamic Wind proportional to Player Speed + Altitude + Weather + Biome
      const speedRatio = Math.min(1, safeSpeed / 38);
      const altBoost = Math.min(0.4, safeAlt / 35);
      const weatherWind = params.weather === 'storm' ? 0.45 : params.weather === 'ash' ? 0.38 : params.weather === 'eclipse' ? 0.25 : 0.1;
      const biomeWind = params.biome === 'highlands' || params.mapId === 'snow_mountain' || params.mapId === 'sky_island' ? 0.22 : 0.05;
      const shelterAtten = isSheltered ? 0.35 : 1.0;

      const windVol = Math.max(0.0001, Math.min(0.048, (0.005 + speedRatio * 0.018 + altBoost * 0.012 + weatherWind * 0.018 + biomeWind * 0.01) * shelterAtten));
      const windFreq = Math.max(110, Math.min(920, 180 + speedRatio * 340 + altBoost * 160 + Math.sin(safeElapsed * 0.7) * 45));
      if (this.windGain && this.windFilter) {
        this.windGain.gain.setTargetAtTime(windVol, now, 0.14);
        this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.14);
      }

      // 2. Storm Rain Volume & Shelter Filtering (clear outdoors vs muffled inside cave/temple/enclosed)
      if (this.rainGain && this.rainFilter) {
        const targetRain = params.weather === 'storm' ? (isSheltered ? 0.045 : 0.115) : 0.0001;
        const targetRainHz = isSheltered ? 580 : 2400;
        this.rainGain.gain.setTargetAtTime(targetRain, now, 0.35);
        this.rainFilter.frequency.setTargetAtTime(targetRainHz, now, 0.35);
      }

      // 3. River / Ocean / Waterfall Ambient Flow
      if (this.waterGain && this.waterFilter) {
        const hasWater = params.nearWater || params.biome === 'river' || params.mapId === 'sky_island';
        const targetWater = hasWater ? (params.biome === 'river' ? 0.095 : 0.045) : 0.0001;
        this.waterGain.gain.setTargetAtTime(targetWater, now, 0.3);
        this.waterFilter.frequency.setTargetAtTime(params.biome === 'river' ? 920 : 540, now, 0.3);
      }
    } catch {
      // Ignore transient AudioParam automation errors
    }

    // 4. Process Speed-of-Sound Delayed Thunder Strikes
    for (let i = this.pendingThunders.length - 1; i >= 0; i--) {
      const th = this.pendingThunders[i];
      th.delay -= realDt;
      if (th.delay <= 0) {
        this.pendingThunders.splice(i, 1);
        try {
          this.playThunderRoll(th.x, th.y, th.z, th.distance);
        } catch {
          // Keep environment loop alive
        }
      }
    }

    // 5. Periodic Biome Nature & Atmosphere Accents (Birds, Volcano, Frost, War Horn, Cave Drip)
    if (this.mixer.settings.soundQuality !== 'low') {
      this.natureAccentTimer -= realDt;
      if (this.natureAccentTimer <= 0) {
        this.natureAccentTimer = 3.2 + Math.random() * 4.5;
        try {
          this.playBiomeAccent(params.biome, params.mapId, params.weather, params.listenerPos);
        } catch {
          // Keep environment loop alive
        }
      }
    }
  }

  private playThunderRoll(x: number, y: number, z: number, distance: number) {
    if (!this.mixer.canTrigger('env_thunder', 1200)) return;
    const route = this.mixer.allocateRoute('environment', 1.8, {
      worldPos: { x, y: y + 18, z },
      priority: 8,
      maxDistance: 600,
      bypassCulling: true,
      reverbSend: 0.45,
      sourceId: 'env_thunder',
      eventId: 'thunder_roll',
    });
    if (!route || !this.mixer.noiseBrown) return;
    const { ctx, now, input } = route;

    // Initial crack if close
    if (distance < 150 && this.mixer.noiseWhite) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.mixer.noiseWhite;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 - distance * 5, now);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.18 * Math.max(0.25, 1 - distance / 180), now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      crack.connect(bp).connect(cg).connect(input);
      route.trackNode(crack, 0.3);
      crack.start(now);
      crack.stop(now + 0.28);
    }

    // Rolling sub thunder rumble
    const roll = ctx.createBufferSource();
    roll.buffer = this.mixer.noiseBrown;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);
    lp.frequency.exponentialRampToValueAtTime(75, now + 1.5);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.001, now);
    rg.gain.linearRampToValueAtTime(0.28, now + 0.14);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    roll.connect(lp).connect(rg).connect(input);
    route.trackNode(roll, 1.75);
    roll.start(now);
    roll.stop(now + 1.7);
  }

  private playBiomeAccent(
    biome: BiomeId,
    mapId: BattlefieldMapId,
    weather: WeatherMode,
    listenerPos: { x: number; y: number; z: number },
  ) {
    // Place nature accent naturally in 3D space around listener
    const ang = Math.random() * Math.PI * 2;
    const r = 10 + Math.random() * 14;
    const wx = listenerPos.x + Math.cos(ang) * r;
    const wz = listenerPos.z + Math.sin(ang) * r;
    const wy = listenerPos.y + 3 + Math.random() * 4;

    if (mapId === 'fire_hell' || weather === 'ash') {
      // Distant volcanic ember pop / deep earth rumble
      const route = this.mixer.allocateRoute('environment', 0.45, {
        worldPos: { x: wx, y: listenerPos.y, z: wz },
        priority: 2,
        reverbSend: 0.25,
        sourceId: 'env_volcano',
        eventId: 'biome_ember',
      });
      if (!route) return;
      const osc = route.ctx.createOscillator();
      const g = route.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, route.now);
      osc.frequency.exponentialRampToValueAtTime(38, route.now + 0.35);
      g.gain.setValueAtTime(0.06, route.now);
      g.gain.exponentialRampToValueAtTime(0.0008, route.now + 0.38);
      osc.connect(g).connect(route.input);
      route.trackNode(osc, 0.42);
      osc.start(route.now);
      osc.stop(route.now + 0.4);
      return;
    }

    if (mapId === 'dragon_cave') {
      // Cave water droplet chime
      const route = this.mixer.allocateRoute('environment', 0.35, {
        worldPos: { x: wx, y: wy, z: wz },
        priority: 2,
        reverbSend: 0.6,
        sourceId: 'env_cave',
        eventId: 'biome_drip',
      });
      if (!route) return;
      const osc = route.ctx.createOscillator();
      const g = route.ctx.createGain();
      osc.type = 'sine';
      const f = 980 + Math.random() * 520;
      osc.frequency.setValueAtTime(f, route.now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.45, route.now + 0.08);
      g.gain.setValueAtTime(0.04, route.now);
      g.gain.exponentialRampToValueAtTime(0.0005, route.now + 0.22);
      osc.connect(g).connect(route.input);
      route.trackNode(osc, 0.26);
      osc.start(route.now);
      osc.stop(route.now + 0.24);
      return;
    }

    if ((biome === 'forest' || mapId === 'sword_forest') && weather === 'clear') {
      // Subtle spatial bird chirp
      const route = this.mixer.allocateRoute('environment', 0.3, {
        worldPos: { x: wx, y: wy + 4, z: wz },
        priority: 2,
        reverbSend: 0.2,
        sourceId: 'env_forest',
        eventId: 'biome_bird',
      });
      if (!route) return;
      const osc = route.ctx.createOscillator();
      const g = route.ctx.createGain();
      osc.type = 'sine';
      const f = 1950 + Math.random() * 900;
      osc.frequency.setValueAtTime(f, route.now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, route.now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(f * 0.9, route.now + 0.14);
      g.gain.setValueAtTime(0.001, route.now);
      g.gain.linearRampToValueAtTime(0.025, route.now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, route.now + 0.16);
      osc.connect(g).connect(route.input);
      route.trackNode(osc, 0.2);
      osc.start(route.now);
      osc.stop(route.now + 0.18);
      return;
    }

    if (biome === 'highlands' || mapId === 'snow_mountain' || mapId === 'celestial_realm') {
      // Ethereal crystalline ice/celestial shimmer
      const route = this.mixer.allocateRoute('environment', 0.5, {
        worldPos: { x: wx, y: wy, z: wz },
        priority: 2,
        reverbSend: 0.4,
        sourceId: 'env_highlands',
        eventId: 'biome_shimmer',
      });
      if (!route) return;
      const osc = route.ctx.createOscillator();
      const g = route.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1320 + Math.random() * 440, route.now);
      g.gain.setValueAtTime(0.0005, route.now);
      g.gain.linearRampToValueAtTime(0.02, route.now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0005, route.now + 0.45);
      osc.connect(g).connect(route.input);
      route.trackNode(osc, 0.5);
      osc.start(route.now);
      osc.stop(route.now + 0.48);
    }
  }

  public dispose() {
    for (const src of [this.windSrc, this.rainSrc, this.waterSrc]) {
      if (src) {
        try {
          src.stop();
          src.disconnect();
        } catch {}
      }
    }
    this.windSrc = null;
    this.rainSrc = null;
    this.waterSrc = null;
    this.windGain = null;
    this.rainGain = null;
    this.waterGain = null;
    this.boundCtx = null;
    this.pendingThunders.length = 0;
    this.started = false;
  }
}
