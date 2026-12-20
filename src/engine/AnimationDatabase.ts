import { HeroAnimState } from './characterRig';
import { CharacterClass, ExtendedWeaponStyle } from './ClassDatabase';

export type BossAnimState =
  | 'appear'
  | 'idle'
  | 'walk'
  | 'run'
  | 'move'
  | 'fly'
  | 'takeoff'
  | 'landing'
  | 'turn'
  | 'roar'
  | 'attack'
  | 'heavy_attack'
  | 'skill_cast'
  | 'defend'
  | 'enrage'
  | 'hurt'
  | 'hit_reaction'
  | 'stagger'
  | 'knockback'
  | 'knockdown'
  | 'get_up'
  | 'transform'
  | 'death';

export interface ClassAnimProfile {
  charClass: CharacterClass;
  idleCadence: number;
  strideFrequency: number;
  forwardLean: number;
  guardAngle: number;
  signatureCombatPose: HeroAnimState;
}

export interface WeaponSwingProfile {
  weaponStyle: ExtendedWeaponStyle;
  windupDuration: number;
  strikeDuration: number;
  recoveryDuration: number;
  arcSpreadRad: number;
}

export interface BossAnimCurve {
  state: BossAnimState;
  durationSec: number;
  torsoPitch: number;
  wingFlapFreq: number;
  wingFlapAmp: number;
  auraIntensity: number;
}

export const CLASS_ANIM_PROFILES: Record<CharacterClass, ClassAnimProfile> = {
  'THIÊN KIẾM': { charClass: 'THIÊN KIẾM', idleCadence: 2.3, strideFrequency: 11.4, forwardLean: 0.24, guardAngle: 0.35, signatureCombatPose: 'attack1' },
  'HỎA LONG': { charClass: 'HỎA LONG', idleCadence: 1.9, strideFrequency: 9.8, forwardLean: 0.3, guardAngle: 0.48, signatureCombatPose: 'attack3' },
  'BĂNG THẦN': { charClass: 'BĂNG THẦN', idleCadence: 2.0, strideFrequency: 9.5, forwardLean: 0.14, guardAngle: 0.22, signatureCombatPose: 'cast' },
  'LÔI ĐẾ': { charClass: 'LÔI ĐẾ', idleCadence: 3.1, strideFrequency: 14.2, forwardLean: 0.42, guardAngle: 0.28, signatureCombatPose: 'flurry' },
  'HẮC ÁM': { charClass: 'HẮC ÁM', idleCadence: 2.8, strideFrequency: 13.6, forwardLean: 0.4, guardAngle: 0.42, signatureCombatPose: 'attack2' },
  'THÁNH QUANG': { charClass: 'THÁNH QUANG', idleCadence: 1.8, strideFrequency: 9.2, forwardLean: 0.18, guardAngle: 0.55, signatureCombatPose: 'block' },
  'CUỒNG THÚ': { charClass: 'CUỒNG THÚ', idleCadence: 2.6, strideFrequency: 12.2, forwardLean: 0.46, guardAngle: 0.52, signatureCombatPose: 'flurry' },
  'PHONG THẦN': { charClass: 'PHONG THẦN', idleCadence: 2.9, strideFrequency: 14.8, forwardLean: 0.34, guardAngle: 0.18, signatureCombatPose: 'ranged' },
  'ĐỊA THẠCH': { charClass: 'ĐỊA THẠCH', idleCadence: 1.5, strideFrequency: 8.1, forwardLean: 0.16, guardAngle: 0.65, signatureCombatPose: 'attack3' },
  'HUYẾT MA': { charClass: 'HUYẾT MA', idleCadence: 2.7, strideFrequency: 12.4, forwardLean: 0.36, guardAngle: 0.38, signatureCombatPose: 'attack2' },
  'KHÔNG GIAN': { charClass: 'KHÔNG GIAN', idleCadence: 2.1, strideFrequency: 10.6, forwardLean: 0.15, guardAngle: 0.25, signatureCombatPose: 'teleport' },
  'LINH HỒN': { charClass: 'LINH HỒN', idleCadence: 1.9, strideFrequency: 9.6, forwardLean: 0.12, guardAngle: 0.2, signatureCombatPose: 'cast' },
  'CƠ GIỚI': { charClass: 'CƠ GIỚI', idleCadence: 2.4, strideFrequency: 11.0, forwardLean: 0.28, guardAngle: 0.3, signatureCombatPose: 'ranged' },
  'ĐỘC VƯƠNG': { charClass: 'ĐỘC VƯƠNG', idleCadence: 2.6, strideFrequency: 12.5, forwardLean: 0.38, guardAngle: 0.32, signatureCombatPose: 'evasive' },
  'HỖN MANG': { charClass: 'HỖN MANG', idleCadence: 2.2, strideFrequency: 11.2, forwardLean: 0.26, guardAngle: 0.4, signatureCombatPose: 'transform' },
};

export const BOSS_ANIM_CURVES: Record<BossAnimState, BossAnimCurve> = {
  appear: { state: 'appear', durationSec: 1.6, torsoPitch: -0.25, wingFlapFreq: 8.0, wingFlapAmp: 0.65, auraIntensity: 3.4 },
  idle: { state: 'idle', durationSec: 2.0, torsoPitch: 0.0, wingFlapFreq: 2.6, wingFlapAmp: 0.22, auraIntensity: 1.8 },
  walk: { state: 'walk', durationSec: 1.2, torsoPitch: 0.08, wingFlapFreq: 3.6, wingFlapAmp: 0.28, auraIntensity: 2.0 },
  run: { state: 'run', durationSec: 0.8, torsoPitch: 0.18, wingFlapFreq: 6.2, wingFlapAmp: 0.42, auraIntensity: 2.4 },
  move: { state: 'move', durationSec: 1.0, torsoPitch: 0.12, wingFlapFreq: 4.5, wingFlapAmp: 0.34, auraIntensity: 2.1 },
  fly: { state: 'fly', durationSec: 1.0, torsoPitch: 0.24, wingFlapFreq: 8.5, wingFlapAmp: 0.62, auraIntensity: 2.9 },
  takeoff: { state: 'takeoff', durationSec: 0.7, torsoPitch: -0.28, wingFlapFreq: 12.0, wingFlapAmp: 0.78, auraIntensity: 3.6 },
  landing: { state: 'landing', durationSec: 0.65, torsoPitch: 0.28, wingFlapFreq: 6.0, wingFlapAmp: 0.45, auraIntensity: 3.2 },
  turn: { state: 'turn', durationSec: 0.5, torsoPitch: 0.06, wingFlapFreq: 4.2, wingFlapAmp: 0.3, auraIntensity: 2.0 },
  roar: { state: 'roar', durationSec: 1.3, torsoPitch: -0.34, wingFlapFreq: 10.5, wingFlapAmp: 0.68, auraIntensity: 4.6 },
  attack: { state: 'attack', durationSec: 0.65, torsoPitch: 0.28, wingFlapFreq: 9.0, wingFlapAmp: 0.55, auraIntensity: 3.2 },
  heavy_attack: { state: 'heavy_attack', durationSec: 0.95, torsoPitch: 0.42, wingFlapFreq: 10.5, wingFlapAmp: 0.68, auraIntensity: 4.2 },
  skill_cast: { state: 'skill_cast', durationSec: 1.1, torsoPitch: -0.18, wingFlapFreq: 9.8, wingFlapAmp: 0.6, auraIntensity: 4.4 },
  defend: { state: 'defend', durationSec: 1.2, torsoPitch: -0.15, wingFlapFreq: 1.8, wingFlapAmp: 0.12, auraIntensity: 2.8 },
  enrage: { state: 'enrage', durationSec: 1.5, torsoPitch: -0.32, wingFlapFreq: 11.0, wingFlapAmp: 0.72, auraIntensity: 4.5 },
  hurt: { state: 'hurt', durationSec: 0.25, torsoPitch: -0.22, wingFlapFreq: 6.0, wingFlapAmp: 0.4, auraIntensity: 4.0 },
  hit_reaction: { state: 'hit_reaction', durationSec: 0.32, torsoPitch: -0.24, wingFlapFreq: 6.5, wingFlapAmp: 0.44, auraIntensity: 3.8 },
  stagger: { state: 'stagger', durationSec: 0.65, torsoPitch: -0.3, wingFlapFreq: 4.0, wingFlapAmp: 0.25, auraIntensity: 2.6 },
  knockback: { state: 'knockback', durationSec: 0.55, torsoPitch: -0.38, wingFlapFreq: 7.2, wingFlapAmp: 0.5, auraIntensity: 2.8 },
  knockdown: { state: 'knockdown', durationSec: 0.78, torsoPitch: -0.95, wingFlapFreq: 2.0, wingFlapAmp: 0.14, auraIntensity: 2.1 },
  get_up: { state: 'get_up', durationSec: 0.56, torsoPitch: 0.34, wingFlapFreq: 5.5, wingFlapAmp: 0.42, auraIntensity: 3.1 },
  transform: { state: 'transform', durationSec: 1.8, torsoPitch: -0.38, wingFlapFreq: 13.0, wingFlapAmp: 0.85, auraIntensity: 3.8 },
  death: { state: 'death', durationSec: 1.4, torsoPitch: 1.35, wingFlapFreq: 0.5, wingFlapAmp: 0.05, auraIntensity: 0.2 },
};
