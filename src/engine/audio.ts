import { AudioDirector } from './AudioDirector';
import { AudioSettings, SpatialEmitOptions, UiAudioKind } from './AudioTypes';
import { MovementAudioKind } from './MovementCore';
import { SkillAudioContextHint, SkillSoundSignature } from './SkillAudioEngine';
import { SkillElement } from './SkillCore';
import { AudioKind } from './types_bridge';

export type SkillAudioStage =
  | 'casting'
  | 'charging'
  | 'release'
  | 'projectile'
  | 'impact'
  | 'explosion'
  | 'shockwave'
  | 'dissipation';

/**
 * Backward-compatible ProceduralAudio facade powered by the full AAA AudioDirector.
 * Preserves every existing call signature while upgrading every sound to spatialized,
 * bus-mixed, voice-pooled, dynamic audio.
 */
export class ProceduralAudio {
  public readonly director: AudioDirector;

  constructor(initialSettings?: Partial<AudioSettings>) {
    this.director = new AudioDirector(initialSettings);
  }

  public get muted(): boolean {
    return this.director.isMuted();
  }

  public set muted(val: boolean) {
    this.director.setMuted(val);
  }

  public unlock(): boolean {
    return this.director.unlock();
  }

  public playSkillStage(
    stage: SkillAudioStage,
    elementOrHint: SkillElement | SkillAudioContextHint,
    posOrDist: { x: number; y: number; z: number } | number = 0,
    pitchScale = 1.0,
    isUltimate = false,
  ) {
    this.director.playSkillStage(stage, elementOrHint, posOrDist, pitchScale, isUltimate);
  }

  public previewSkillSignature(sig: SkillSoundSignature) {
    this.director.previewSkillSignature(sig);
  }

  public getAudioBankIndex() {
    return this.director.getAudioBankIndex();
  }

  public previewLibraryAsset(assetId: string) {
    return this.director.previewLibraryAsset(assetId);
  }

  public playUiSfx(kind: UiAudioKind) {
    this.director.playUiSfx(kind);
  }

  public playSwing(comboStep = 1, weaponStyle?: string, charClass?: string, opts?: SpatialEmitOptions) {
    const family =
      weaponStyle === 'katana'
        ? 'katana'
        : weaponStyle === 'halberd'
          ? 'halberd'
          : weaponStyle === 'voidstaff'
            ? 'staff'
            : charClass?.includes('Sát thủ')
              ? 'daggers'
              : charClass?.includes('Võ')
                ? 'hammer'
                : 'sword';
    this.director.playWeaponEvent(comboStep >= 3 ? 'heavy_attack' : 'light_attack', family, {
      comboStep,
      ...opts,
    });
  }

  public playHit(isCrit = false, worldPos?: { x: number; y: number; z: number }) {
    this.director.playWeaponEvent(isCrit ? 'critical_hit' : 'weapon_hit', 'sword', { worldPos });
  }

  public playSpell(kind: 'flame' | 'frost' | 'storm' | 'aegis', worldPos?: { x: number; y: number; z: number }) {
    this.director.playEffect(kind, worldPos);
  }

  public playBossRoar(worldPos?: { x: number; y: number; z: number }) {
    this.director.playBossAudio('roar', 'boss', true, worldPos);
  }

  public playVictoryFanfare(worldPos?: { x: number; y: number; z: number }) {
    this.director.playCinematicImpact('victory', worldPos);
  }

  public playEffect(kind: AudioKind, worldPos?: { x: number; y: number; z: number }) {
    this.director.playEffect(kind, worldPos);
  }

  public playMovementSfx(
    kind: MovementAudioKind,
    posOrDist: { x: number; y: number; z: number } | number = 0,
  ) {
    const action = this.director.mapLegacyMovementKind(kind);
    const worldPos = typeof posOrDist === 'number' ? undefined : posOrDist;
    this.director.playMovementAction(action, undefined, { worldPos });
  }

  public dispose() {
    this.director.dispose();
  }
}
