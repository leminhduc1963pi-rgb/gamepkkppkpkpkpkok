import * as THREE from 'three';
import { HeroAppearance } from '../types/game';
import { CharacterBodyMorph, OutfitStyleId, RaceId } from './CharacterDatabase';
import { FootIKPose, RagdollPoseOffset } from './CombatPhysics';
import { CombatAnimStyle } from './CombatLocomotion';
import { EvolutionTier, getEvolutionTier } from './EvolutionDatabase';
import { ProceduralTextureSet } from './textures';
import { ENGINE_TUNING_100 } from './UpgradeCatalog100';
import { getWeaponById } from './EquipmentDatabase';
import { buildOrnateWeaponMeshes } from './WeaponMeshBuilder';

export interface CombatAnimLayer {
  style: CombatAnimStyle;
  weaponStyle: ExtendedWeaponStyle;
  progress: number;
  comboStep: number;
  isAirborne: boolean;
  isMoving: boolean;
}

export type HeroAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'super_sprint'
  | 'jump'
  | 'double_jump'
  | 'triple_jump'
  | 'takeoff'
  | 'fly'
  | 'hover'
  | 'landing'
  | 'dive'
  | 'slide'
  | 'wall_run'
  | 'teleport'
  | 'aerial_spin'
  | 'direction_cut'
  | 'highspeed_turn'
  | 'pursuit'
  | 'evasive'
  | 'grapple'
  | 'spiral_flight'
  | 'water_run'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'kick'
  | 'flurry'
  | 'skill'
  | 'cast'
  | 'transform'
  | 'ranged'
  | 'block'
  | 'parry'
  | 'dodge'
  | 'roll'
  | 'heavy_attack'
  | 'hit'
  | 'hit_reaction'
  | 'stagger'
  | 'knockdown'
  | 'knockback'
  | 'airborne'
  | 'get_up'
  | 'stun'
  | 'taunt'
  | 'victory'
  | 'death';

import { BackAccessoryStyle, ExtendedWeaponStyle } from './CharacterDatabase';

export interface FighterAppearance extends Omit<HeroAppearance, 'weapon'> {
  weapon: ExtendedWeaponStyle;
  auraColor?: string;
  scale?: number;
  backAccessory?: BackAccessoryStyle;
  outfitStyle?: OutfitStyleId;
  race?: RaceId;
  bodyMorph?: CharacterBodyMorph;
  evolutionTier?: EvolutionTier;
}

export interface HeroRig {
  root: THREE.Group;
  hips: THREE.Group;
  weaponSocket: THREE.Group;
  getWeaponTipWorld: (out: THREE.Vector3) => THREE.Vector3;
  getWeaponBaseWorld: (out: THREE.Vector3) => THREE.Vector3;
  getLeftFootWorld?: (out: THREE.Vector3) => THREE.Vector3;
  getRightFootWorld?: (out: THREE.Vector3) => THREE.Vector3;
  consumeFootstepSide?: () => 'left' | 'right' | null;
  applyAppearance: (appearance: FighterAppearance) => void;
  setEvolutionTier: (tier: EvolutionTier) => void;
  setShieldVisible: (visible: boolean) => void;
  triggerShieldImpact: () => void;
  setTransformAura: (mode: 'none' | 'god' | 'dark' | 'berserk') => void;
  setStealth: (stealthed: boolean) => void;
  setTeamRingColor: (colorHex: number | null) => void;
  setLodTier?: (tier: 'high' | 'medium' | 'low') => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    state: HeroAnimState,
    stateTime: number,
    moveSpeedNorm: number,
    turnLean?: number,
    slopePitch?: number,
    combatLayer?: CombatAnimLayer,
    ragdollOffset?: RagdollPoseOffset,
    footIk?: FootIKPose,
  ) => void;
  dispose: () => void;
}

export function createHeroRig(
  initialAppearance: FighterAppearance,
  textures: ProceduralTextureSet,
  castRealShadow = false,
): HeroRig {
  const root = new THREE.Group();
  root.name = 'PainterlyHeroRig';
  let baseScale = initialAppearance.scale ?? 1.0;
  let currentAuraHex = initialAppearance.auraColor || initialAppearance.accentColor;
  let currentAppearance: FighterAppearance = { ...initialAppearance };
  let currentEvolutionTier: EvolutionTier = initialAppearance.evolutionTier ?? 1;
  let transformMode: 'none' | 'god' | 'dark' | 'berserk' = 'none';
  let shieldImpactTimer = 0;
  let lodTier: 'high' | 'medium' | 'low' = 'high';
  let spinYAccum = 0;
  let spinSettleTarget = 0;
  let spinWasActive = false;
  let spinAngularVel = 0;
  let spinDirLocked = 1;
  let pendingFootstepSide: 'left' | 'right' | null = null;
  let prevGaitSin = 0;
  let gaitActiveLastFrame = false;

  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };

  const primaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.primaryColor),
      map: textures.metalAlbedo,
      roughnessMap: textures.metalRoughness,
      metalness: 0.82,
      roughness: 0.24,
    }),
  );

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.accentColor),
      emissive: new THREE.Color(initialAppearance.accentColor),
      emissiveIntensity: 0.65,
      metalness: 0.88,
      roughness: 0.18,
    }),
  );

  const darkUnderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2130,
      roughness: 0.78,
      metalness: 0.18,
    }),
  );

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.skinColor),
      roughness: 0.6,
      metalness: 0.02,
    }),
  );

  const capeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.primaryColor).multiplyScalar(0.72),
      emissive: new THREE.Color(initialAppearance.accentColor),
      emissiveIntensity: 0.12,
      roughness: 0.82,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );

  const weaponGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(initialAppearance.auraColor || initialAppearance.accentColor),
      emissiveIntensity: 1.65,
      roughness: 0.18,
      metalness: 0.5,
    }),
  );

  const weaponBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.primaryColor),
      map: textures.metalAlbedo,
      roughnessMap: textures.metalRoughness,
      metalness: 0.9,
      roughness: 0.16,
    }),
  );

  const weaponTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialAppearance.accentColor),
      emissive: new THREE.Color(initialAppearance.accentColor),
      emissiveIntensity: 0.36,
      metalness: 0.92,
      roughness: 0.18,
    }),
  );

  const weaponHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialAppearance.auraColor || initialAppearance.accentColor),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const wingEnergyMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialAppearance.auraColor || initialAppearance.accentColor),
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Contact Shadow
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.65, 1.65));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  // Team Ring Indicator at Feet
  const teamRingGeo = trackGeo(new THREE.RingGeometry(0.72, 0.9, 28));
  teamRingGeo.rotateX(-Math.PI / 2);
  const teamRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const teamRing = new THREE.Mesh(teamRingGeo, teamRingMat);
  teamRing.position.y = 0.05;
  teamRing.visible = false;
  root.add(teamRing);

  // Evolution Ground Aura Ring (visible Tier 2..7)
  const evoRingGeo = trackGeo(new THREE.RingGeometry(1.05, 1.32, 32));
  evoRingGeo.rotateX(-Math.PI / 2);
  const evoRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(currentAuraHex),
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const evoRing = new THREE.Mesh(evoRingGeo, evoRingMat);
  evoRing.position.y = 0.045;
  evoRing.visible = false;
  root.add(evoRing);

  // Translucent Deforming Energy Shield Dome
  const shieldGeo = trackGeo(new THREE.SphereGeometry(1.42, 20, 14));
  const shieldMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.y = 1.18;
  shieldDome.visible = false;
  root.add(shieldDome);

  // Skeletal Bone Hierarchy (boot bottoms aligned cleanly at y = 0)
  const hips = new THREE.Group();
  hips.name = 'Bone_Hips';
  hips.position.y = 1.03;
  root.add(hips);

  const pelvisMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.24, 8)), darkUnderMat);
  hips.add(pelvisMesh);

  const beltMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.1, 0.33)), accentMat);
  beltMesh.position.y = 0.08;
  hips.add(beltMesh);

  const beltGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.075, 0)), weaponGlowMat);
  beltGem.position.set(0, 0.08, 0.18);
  hips.add(beltGem);

  const spine = new THREE.Group();
  spine.name = 'Bone_Spine';
  spine.position.y = 0.12;
  hips.add(spine);

  const chest = new THREE.Group();
  chest.name = 'Bone_Chest';
  chest.position.y = 0.28;
  spine.add(chest);

  const torsoCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.21, 0.5, 8)), darkUnderMat);
  torsoCore.position.y = -0.02;
  torsoCore.scale.set(1.0, 1.0, 0.68);
  torsoCore.castShadow = castRealShadow;
  chest.add(torsoCore);

  const armorSlot = new THREE.Group();
  armorSlot.name = 'Slot_Armor';
  chest.add(armorSlot);

  // Dual-Layer Flowing Silk Cape + Gold Clasp
  const capePivot = new THREE.Group();
  capePivot.name = 'Bone_CapePivot';
  capePivot.position.set(0, 0.22, -0.18);
  chest.add(capePivot);

  const capeClasp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.07, 0.06)), accentMat);
  capeClasp.position.set(0, 0, -0.01);
  capePivot.add(capeClasp);

  const capeSeg1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.58, 0.028)), capeMat);
  capeSeg1.position.set(0, -0.29, -0.02);
  capePivot.add(capeSeg1);

  const capeSeg2Pivot = new THREE.Group();
  capeSeg2Pivot.position.set(0, -0.58, 0);
  capePivot.add(capeSeg2Pivot);
  const capeSeg2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.62, 0.022)), capeMat);
  capeSeg2.position.set(0, -0.31, -0.01);
  capeSeg2Pivot.add(capeSeg2);

  // Back Accessory Slot (Wings / Floating Spirit Swords / Celestial Rune Halo)
  const backSlot = new THREE.Group();
  backSlot.name = 'Slot_BackAccessory';
  backSlot.position.set(0, 0.12, -0.2);
  chest.add(backSlot);

  let animWingL: THREE.Object3D | null = null;
  let animWingR: THREE.Object3D | null = null;
  let animHalo: THREE.Object3D | null = null;
  let animTail: THREE.Object3D | null = null;
  let animSwords: THREE.Object3D[] = [];
  let animWeaponOrbits: THREE.Object3D[] = [];
  let animWeaponRunes: THREE.Object3D[] = [];

  // Built-in Dynamic Energy Flight Wings (auto-unfurl during high-speed flight & aerial acrobatics)
  const flightWingsGroup = new THREE.Group();
  flightWingsGroup.position.set(0, 0.14, -0.22);
  flightWingsGroup.visible = false;
  chest.add(flightWingsGroup);

  const makeFlightEnergyWing = (side: -1 | 1) => {
    const wg = new THREE.Group();
    const bladeLengths = [1.45, 1.15, 0.85];
    const angles = [0.38, 0.75, 1.14];
    for (let k = 0; k < 3; k++) {
      const featherGeo = trackGeo(new THREE.ConeGeometry(0.11, bladeLengths[k], 4));
      featherGeo.rotateZ(side * -Math.PI * 0.5);
      const feather = new THREE.Mesh(featherGeo, wingEnergyMat);
      feather.scale.set(1, 0.35, 0.42);
      feather.position.set(side * (bladeLengths[k] * 0.52), 0.38 - k * 0.25, -k * 0.04);
      feather.rotation.z = side * angles[k];
      wg.add(feather);
    }
    return wg;
  };
  const flightWingL = makeFlightEnergyWing(-1);
  const flightWingR = makeFlightEnergyWing(1);
  flightWingsGroup.add(flightWingL, flightWingR);

  const tailSlot = new THREE.Group();
  tailSlot.name = 'Slot_Tail';
  tailSlot.position.set(0, -0.02, -0.18);
  hips.add(tailSlot);

  const head = new THREE.Group();
  head.name = 'Bone_Head';
  head.position.set(0, 0.34, 0);
  chest.add(head);

  const headMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.3, 0.28)), skinMat);
  headMesh.position.y = 0.16;
  head.add(headMesh);

  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.036, 0.02));
  const eyeL = new THREE.Mesh(eyeGeo, weaponGlowMat);
  eyeL.position.set(-0.065, 0.18, 0.144);
  const eyeR = new THREE.Mesh(eyeGeo, weaponGlowMat);
  eyeR.position.set(0.065, 0.18, 0.144);
  head.add(eyeL, eyeR);

  const helmSlot = new THREE.Group();
  helmSlot.name = 'Slot_Helm';
  helmSlot.position.y = 0.16;
  head.add(helmSlot);

  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.name = side === -1 ? 'Bone_LeftShoulder' : 'Bone_RightShoulder';
    shoulder.position.set(side * 0.35, 0.21, 0);
    chest.add(shoulder);

    const pauldronSlot = new THREE.Group();
    shoulder.add(pauldronSlot);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.075, 0.32, 8)), darkUnderMat);
    upperArm.position.y = -0.16;
    shoulder.add(upperArm);

    const forearm = new THREE.Group();
    forearm.name = side === -1 ? 'Bone_LeftForearm' : 'Bone_RightForearm';
    forearm.position.y = -0.32;
    shoulder.add(forearm);

    const vambrace = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.068, 0.3, 8)), primaryMat);
    vambrace.position.y = -0.14;
    forearm.add(vambrace);

    const hand = new THREE.Group();
    hand.name = side === -1 ? 'Bone_LeftHand' : 'Bone_RightHand';
    hand.position.y = -0.3;
    forearm.add(hand);

    const glove = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.12)), accentMat);
    hand.add(glove);

    return { shoulder, forearm, hand, pauldronSlot };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'Socket_RightWeapon';
  weaponSocket.position.set(0, -0.02, 0.06);
  weaponSocket.rotation.x = Math.PI / 2;
  rightArm.hand.add(weaponSocket);

  const offhandSocket = new THREE.Group();
  offhandSocket.name = 'Socket_LeftWeapon';
  offhandSocket.position.set(0, -0.02, 0.06);
  offhandSocket.rotation.x = Math.PI / 2;
  leftArm.hand.add(offhandSocket);

  const weaponTipMarker = new THREE.Object3D();
  weaponTipMarker.position.set(0, 1.55, 0);
  weaponSocket.add(weaponTipMarker);

  const weaponBaseMarker = new THREE.Object3D();
  weaponBaseMarker.position.set(0, 0.32, 0);
  weaponSocket.add(weaponBaseMarker);

  const thrusterGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.65, 8));
  thrusterGeo.translate(0, -0.32, 0);

  const makeLeg = (side: -1 | 1) => {
    const thigh = new THREE.Group();
    thigh.name = side === -1 ? 'Bone_LeftThigh' : 'Bone_RightThigh';
    thigh.position.set(side * 0.14, -0.08, 0);
    hips.add(thigh);

    const thighMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.092, 0.42, 8)), darkUnderMat);
    thighMesh.position.y = -0.21;
    thigh.add(thighMesh);

    const cuisse = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.27, 0.22)), primaryMat);
    cuisse.position.set(0, -0.18, 0.01);
    thigh.add(cuisse);

    const shin = new THREE.Group();
    shin.name = side === -1 ? 'Bone_LeftShin' : 'Bone_RightShin';
    shin.position.y = -0.42;
    thigh.add(shin);

    const greave = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.098, 0.078, 0.4, 8)), primaryMat);
    greave.position.y = -0.2;
    shin.add(greave);

    const bootSlot = new THREE.Group();
    bootSlot.position.y = -0.42;
    shin.add(bootSlot);

    const thruster = new THREE.Mesh(thrusterGeo, wingEnergyMat);
    thruster.position.set(0, -0.48, -0.05);
    thruster.visible = false;
    shin.add(thruster);

    const footRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.018, 6, 16)), wingEnergyMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.set(0, -0.45, 0.02);
    footRing.visible = false;
    shin.add(footRing);

    return { thigh, shin, bootSlot, thruster, footRing };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const clearSlot = (slot: THREE.Group) => {
    while (slot.children.length > 0) {
      const child = slot.children[0];
      slot.remove(child);
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    }
  };

  const applyAppearance = (appearance: FighterAppearance) => {
    currentAppearance = { ...appearance };
    if (appearance.evolutionTier !== undefined) {
      currentEvolutionTier = appearance.evolutionTier;
    }
    const evoDef = getEvolutionTier(currentEvolutionTier);
    const morph = appearance.bodyMorph;
    const heightScale = morph ? morph.height : 1.0;
    const shoulderW = morph ? morph.shoulderWidth : 1.0;
    const chestD = morph ? morph.chestDepth : 1.0;
    const limbT = morph ? morph.limbThickness : 1.0;

    baseScale = (appearance.scale ?? 1.0) * (1 + evoDef.visual.scaleBonus);
    root.scale.set(
      baseScale * shoulderW,
      baseScale * heightScale,
      baseScale * chestD,
    );
    chest.scale.set(shoulderW, 1, chestD);
    leftArm.shoulder.scale.set(limbT, 1, limbT);
    rightArm.shoulder.scale.set(limbT, 1, limbT);
    leftLeg.thigh.scale.set(limbT, 1, limbT);
    rightLeg.thigh.scale.set(limbT, 1, limbT);

    if (morph?.headShape === 'slender') headMesh.scale.set(0.88, 1.05, 0.9);
    else if (morph?.headShape === 'broad') headMesh.scale.set(1.12, 0.98, 1.08);
    else if (morph?.headShape === 'armored') headMesh.scale.set(1.06, 1.04, 1.06);
    else headMesh.scale.set(1, 1, 1);

    primaryMat.color.set(appearance.primaryColor);
    primaryMat.metalness = Math.min(0.98, 0.82 + evoDef.visual.metalnessBoost);
    accentMat.color.set(appearance.accentColor);
    accentMat.emissive.set(appearance.accentColor);
    accentMat.emissiveIntensity = 0.65 + evoDef.visual.emissiveBoost * 0.45;
    skinMat.color.set(appearance.skinColor);
    capeMat.color.set(appearance.primaryColor).multiplyScalar(0.72);
    capeMat.emissive.set(appearance.accentColor);
    currentAuraHex = appearance.auraColor || appearance.accentColor;
    weaponGlowMat.emissive.set(currentAuraHex);
    weaponGlowMat.emissiveIntensity = 1.65 + evoDef.visual.emissiveBoost * 0.55;
    wingEnergyMat.color.set(currentAuraHex);
    evoRingMat.color.set(evoDef.badgeColor || currentAuraHex);
    evoRing.visible = evoDef.visual.auraRingRadius > 0;
    if (evoRing.visible) {
      const rScale = evoDef.visual.auraRingRadius / 1.15;
      evoRing.scale.setScalar(rScale);
    }
    capePivot.visible = appearance.capeEnabled;

    // 1. Helm / Crown / Flowing Hair
    clearSlot(helmSlot);
    if (appearance.helm === 'knight') {
      const dome = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.33), primaryMat);
      dome.position.y = 0.02;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.38), accentMat);
      crest.position.set(0, 0.21, -0.02);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.05), weaponGlowMat);
      visor.position.set(0, 0.03, 0.16);
      helmSlot.add(dome, crest, visor);
    } else if (appearance.helm === 'valkyrie') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.18, 6), primaryMat);
      crown.position.y = 0.08;
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.22), accentMat);
      wingL.position.set(-0.2, 0.18, -0.02);
      wingL.rotation.z = 0.42;
      const wingR = wingL.clone();
      wingR.position.x = 0.2;
      wingR.rotation.z = -0.42;
      helmSlot.add(crown, wingL, wingR);
    } else if (appearance.helm === 'hood') {
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), capeMat);
      cowl.position.set(0, 0.02, -0.02);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.36), accentMat);
      trim.position.set(0, 0.17, -0.02);
      helmSlot.add(cowl, trim);
    } else if (appearance.helm === 'circlet') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.024, 6, 16), accentMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.1;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), weaponGlowMat);
      gem.position.set(0, 0.12, 0.17);
      const flowingHair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), darkUnderMat);
      flowingHair.position.set(0, -0.06, -0.16);
      flowingHair.rotation.x = 0.15;
      helmSlot.add(band, gem, flowingHair);
    } else {
      const hairBase = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.13, 0.32), darkUnderMat);
      hairBase.position.set(0, 0.15, -0.01);
      helmSlot.add(hairBase);
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 5), darkUnderMat);
        spike.position.set((i - 2) * 0.06, 0.23, -0.04 + (i % 2) * 0.06);
        spike.rotation.x = -0.35;
        helmSlot.add(spike);
      }
    }

    // Race Horns / Beast Ears / Evolution Horns
    if (morph?.hasHorns || evoDef.visual.hornsEnabled) {
      const hornH = evoDef.visual.hornsEnabled ? 0.36 : 0.26;
      const hornMat = evoDef.visual.hornsEnabled ? weaponGlowMat : accentMat;
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.048, hornH, 5), hornMat);
        horn.position.set(side * 0.14, 0.24, 0.04);
        horn.rotation.z = side * -0.45;
        horn.rotation.x = 0.22;
        helmSlot.add(horn);
      }
    }
    if (morph?.hasBeastEars) {
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.2, 4), primaryMat);
        ear.position.set(side * 0.15, 0.22, -0.02);
        ear.rotation.z = side * -0.3;
        helmSlot.add(ear);
      }
    }

    // 2. Sculpted Cuirass + Tiered Winged Pauldrons + Outfit Style Trim
    clearSlot(armorSlot);
    clearSlot(leftArm.pauldronSlot);
    clearSlot(rightArm.pauldronSlot);

    const chestPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.24, 0.48, 8),
      primaryMat,
    );
    chestPlate.position.y = 0.02;
    chestPlate.scale.set(1.0, 1.0, 0.72);
    chestPlate.castShadow = castRealShadow;
    armorSlot.add(chestPlate);

    const chestTrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.34), accentMat);
    chestTrim.position.set(0, 0.18, 0.01);
    armorSlot.add(chestTrim);

    const coreGeo =
      appearance.armor === 'paladin'
        ? new THREE.OctahedronGeometry(0.09, 0)
        : new THREE.BoxGeometry(0.15, 0.15, 0.06);
    const chestCore = new THREE.Mesh(coreGeo, weaponGlowMat);
    chestCore.position.set(0, 0.06, 0.19);
    armorSlot.add(chestCore);

    // Distinct 8 Outfit Styles structural accents
    const outStyle = appearance.outfitStyle;
    if (outStyle === 'cong_nghe_tuong_lai') {
      const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.34, 8), accentMat);
      reactor.position.set(0, 0.06, -0.22);
      armorSlot.add(reactor);
    } else if (outStyle === 'giap_sinh_hoc' || outStyle === 'long_toc') {
      for (let sp = 0; sp < 3; sp++) {
        const dSpike = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), weaponGlowMat);
        dSpike.position.set(0, 0.18 - sp * 0.16, -0.2);
        dSpike.rotation.x = -0.6;
        armorSlot.add(dSpike);
      }
    }

    const crestLv = evoDef.visual.shoulderCrestLevel;
    for (const [side, pSlot] of [
      [-1, leftArm.pauldronSlot],
      [1, rightArm.pauldronSlot],
    ] as const) {
      const pSize = (appearance.armor === 'vanguard' || appearance.armor === 'reaver' ? 0.24 : 0.19) + crestLv * 0.02;
      const pauldron = new THREE.Mesh(new THREE.BoxGeometry(pSize, pSize * 0.9, 0.26), primaryMat);
      pauldron.position.set(side * 0.03, 0.02, 0);
      pauldron.rotation.z = side * -0.24;

      const fin = new THREE.Mesh(
        new THREE.ConeGeometry(0.07 + crestLv * 0.015, 0.26 + crestLv * 0.08, 4),
        crestLv >= 2 ? weaponGlowMat : accentMat,
      );
      fin.position.set(side * 0.09, 0.16, -0.02);
      fin.rotation.z = side * -0.58;

      const trim = new THREE.Mesh(new THREE.BoxGeometry(pSize + 0.03, 0.045, 0.27), accentMat);
      trim.position.set(side * 0.03, -0.06, 0);
      trim.rotation.z = side * -0.24;
      pSlot.add(pauldron, fin, trim);
    }

    // Race Tail
    clearSlot(tailSlot);
    animTail = null;
    if (morph?.hasTail) {
      const tailGrp = new THREE.Group();
      const tailSeg = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.72, 5), accentMat);
      tailSeg.position.set(0, -0.18, -0.32);
      tailSeg.rotation.x = -1.05;
      tailGrp.add(tailSeg);
      tailSlot.add(tailGrp);
      animTail = tailGrp;
    }

    // 3. Boots
    for (const leg of [leftLeg, rightLeg]) {
      clearSlot(leg.bootSlot);
      const boot = new THREE.Mesh(
        new THREE.BoxGeometry(
          appearance.boots === 'plate' ? 0.2 : 0.17,
          0.15,
          appearance.boots === 'plate' ? 0.3 : 0.27,
        ),
        appearance.boots === 'arcane' ? accentMat : darkUnderMat,
      );
      boot.position.set(0, -0.04, 0.045);
      leg.bootSlot.add(boot);
    }

    // 4. Monumental Sculpted Weapons (500-Weapon Ornate Catalog)
    clearSlot(weaponSocket);
    clearSlot(offhandSocket);
    animWeaponOrbits = [];
    animWeaponRunes = [];

    const weaponSpec = appearance.weaponId ? getWeaponById(appearance.weaponId) : null;
    if (weaponSpec) {
      weaponBladeMat.color.set(weaponSpec.primaryColor);
      weaponTrimMat.color.set(weaponSpec.secondaryColor);
      weaponTrimMat.emissive.set(weaponSpec.accentColor);
      weaponGlowMat.emissive.set(weaponSpec.accentColor);
      weaponHaloMat.color.set(weaponSpec.accentColor);
    } else {
      weaponBladeMat.color.set(appearance.primaryColor);
      weaponTrimMat.color.set(appearance.accentColor);
      weaponTrimMat.emissive.set(appearance.accentColor);
      weaponHaloMat.color.set(currentAuraHex);
    }

    const weaponBuild = buildOrnateWeaponMeshes(weaponSocket, offhandSocket, weaponSpec, appearance.weapon, {
      bladeMat: weaponBladeMat,
      trimMat: weaponTrimMat,
      handleMat: darkUnderMat,
      glowMat: weaponGlowMat,
      haloMat: weaponHaloMat,
    });
    weaponTipMarker.position.set(0, weaponBuild.tipY, 0);
    animWeaponOrbits = weaponBuild.orbitRings;
    animWeaponRunes = weaponBuild.floatingRunes;

    // 5. Painterly Back Accessories + 7-Tier Evolution Visual Upgrades
    clearSlot(backSlot);
    animWingL = null;
    animWingR = null;
    animHalo = null;
    animSwords = [];

    const backStyle = appearance.backAccessory || 'wings';
    const wantWings = true; // ALL characters wear articulated 3D wings
    const wantSwords = backStyle === 'swords' || evoDef.visual.floatingBladesCount > 0;
    const wantHalo = backStyle === 'halo' || evoDef.visual.haloStage >= 1;

    if (wantWings) {
      const pairs = Math.max(1, evoDef.visual.wingsStage || 1);
      const outS = appearance.outfitStyle;
      const isDragon = outS === 'long_toc' || outS === 'giap_sinh_hoc';
      const isCyber = outS === 'cong_nghe_tuong_lai';
      const isDark = outS === 'ma_gioi' || outS === 'di_gioi';

      // Create sculpted tapered feather / blade wing geometry once per applyAppearance (positive winding on both sides)
      const makeFeatherGeo = (side: -1 | 1, len: number, wid: number) => {
        const shape = new THREE.Shape();
        if (side === 1) {
          shape.moveTo(0, 0);
          shape.quadraticCurveTo(len * 0.48, wid * 0.85, len, wid * 0.18);
          shape.quadraticCurveTo(len * 0.52, -wid * 0.38, 0, -wid * 0.12);
        } else {
          shape.moveTo(0, 0);
          shape.quadraticCurveTo(-len * 0.52, -wid * 0.38, -len, wid * 0.18);
          shape.quadraticCurveTo(-len * 0.48, wid * 0.85, 0, -wid * 0.12);
        }
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: 0.018,
          bevelEnabled: true,
          bevelSegments: 1,
          steps: 1,
          bevelSize: 0.008,
          bevelThickness: 0.008,
        });
        geo.computeVertexNormals();
        return geo;
      };

      const makeWing = (side: -1 | 1) => {
        const wg = new THREE.Group();
        wg.position.set(side * 0.13, 0.12, -0.1);

        // Articulated shoulder-wing joint pivot
        const shoulderJoint = new THREE.Group();
        wg.add(shoulderJoint);

        // Sculpted main wing spar (tapered cylinder + glowing socket orb)
        const sparLen = isCyber ? 1.05 : 0.96;
        const spar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.04, sparLen, 6),
          accentMat,
        );
        spar.rotation.z = side * -1.08;
        spar.position.set(side * sparLen * 0.42, 0.28, -0.02);
        shoulderJoint.add(spar);

        const jointGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), weaponGlowMat);
        jointGem.position.set(side * 0.04, 0.04, -0.02);
        shoulderJoint.add(jointGem);

        const featherCounts = isCyber ? 4 : isDragon ? 5 : 6;
        const fMat = isDark || isDragon ? primaryMat : wingEnergyMat;
        for (let p = 0; p < pairs; p++) {
          const tierScale = 1 + p * 0.1;
          for (let k = 0; k < featherCounts; k++) {
            const t = k / Math.max(1, featherCounts - 1);
            const len = (1.12 - t * 0.46) * tierScale;
            const wid = isCyber ? 0.13 : isDragon ? 0.18 : 0.15;
            const fGeo = makeFeatherGeo(side, len, wid);
            const mesh = new THREE.Mesh(fGeo, k % 2 === 0 ? fMat : weaponGlowMat);
            const xOff = side * (0.14 + t * 0.16);
            const yOff = (0.46 - t * 0.64) + p * 0.16;
            const zOff = -0.03 - p * 0.07 - k * 0.015;
            mesh.position.set(xOff, yOff, zOff);
            mesh.rotation.z = side * (0.36 - t * 0.85);
            mesh.rotation.y = side * (-0.12 - p * 0.08);
            shoulderJoint.add(mesh);
          }

          if (isDragon || isCyber) {
            // Sharp outer wingtip claw / thruster spike
            const claw = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.42 * tierScale, 5), weaponGlowMat);
            claw.position.set(side * (0.95 * tierScale), 0.56 + p * 0.18, -0.04 - p * 0.06);
            claw.rotation.z = side * -0.95;
            shoulderJoint.add(claw);
          }
        }
        return wg;
      };
      animWingL = makeWing(-1);
      animWingR = makeWing(1);
      backSlot.add(animWingL, animWingR);
    }

    if (wantSwords) {
      const swordCount = Math.max(backStyle === 'swords' ? 4 : 0, evoDef.visual.floatingBladesCount);
      for (let s = 0; s < swordCount; s++) {
        const sw = new THREE.Group();
        const ang = (s - (swordCount - 1) / 2) * 0.4;
        sw.position.set(Math.sin(ang) * 0.78, 0.28 + Math.cos(ang) * 0.34, -0.16);
        sw.rotation.z = -ang;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.022), weaponGlowMat);
        const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.04), accentMat);
        hilt.position.y = -0.36;
        sw.add(blade, hilt);
        backSlot.add(sw);
        animSwords.push(sw);
      }
    }

    if (wantHalo) {
      const haloGrp = new THREE.Group();
      haloGrp.position.set(0, 0.3, -0.14);
      const outer = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.032, 6, 24), accentMat);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.022, 6, 20), wingEnergyMat);
      haloGrp.add(outer, inner);
      if (evoDef.visual.haloStage >= 2) {
        const cosmic = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.028, 6, 28), weaponGlowMat);
        haloGrp.add(cosmic);
      }
      const nodeCount = evoDef.visual.haloStage >= 3 ? 8 : 6;
      for (let n = 0; n < nodeCount; n++) {
        const a = (n / nodeCount) * Math.PI * 2;
        const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), weaponGlowMat);
        node.position.set(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0);
        haloGrp.add(node);
      }
      backSlot.add(haloGrp);
      animHalo = haloGrp;
    }
  };

  applyAppearance(initialAppearance);

  const setEvolutionTier = (tier: EvolutionTier) => {
    currentEvolutionTier = tier;
    applyAppearance({ ...currentAppearance, evolutionTier: tier });
  };

  const setShieldVisible = (visible: boolean) => {
    shieldDome.visible = visible;
    if (!visible) {
      shieldDome.scale.setScalar(1);
    }
  };

  const triggerShieldImpact = () => {
    shieldImpactTimer = 0.28;
  };

  const setTransformAura = (mode: 'none' | 'god' | 'dark' | 'berserk') => {
    transformMode = mode;
    if (mode === 'none') {
      root.scale.setScalar(baseScale);
      weaponGlowMat.emissive.set(currentAppearance.weaponId ? getWeaponById(currentAppearance.weaponId).accentColor : currentAuraHex);
      weaponGlowMat.emissiveIntensity = 1.65;
      wingEnergyMat.color.set(currentAuraHex);
      accentMat.emissiveIntensity = 0.55;
    } else if (mode === 'god') {
      root.scale.setScalar(baseScale * 1.14);
      weaponGlowMat.emissive.setHex(0xfef08a);
      weaponGlowMat.emissiveIntensity = 2.45;
      wingEnergyMat.color.setHex(0xfacc15);
      accentMat.emissiveIntensity = 1.05;
    } else if (mode === 'dark') {
      root.scale.setScalar(baseScale * 1.14);
      weaponGlowMat.emissive.setHex(0xc084fc);
      weaponGlowMat.emissiveIntensity = 2.45;
      wingEnergyMat.color.setHex(0x9333ea);
      accentMat.emissiveIntensity = 1.05;
    } else {
      root.scale.setScalar(baseScale * 1.1);
      weaponGlowMat.emissive.setHex(0xff5722);
      weaponGlowMat.emissiveIntensity = 2.25;
      wingEnergyMat.color.setHex(0xf97316);
      accentMat.emissiveIntensity = 0.95;
    }
  };

  const setStealth = (stealthed: boolean) => {
    const op = stealthed ? 0.32 : 1.0;
    [primaryMat, accentMat, darkUnderMat, skinMat, capeMat].forEach((m) => {
      m.transparent = stealthed;
      m.opacity = op;
    });
  };

  const setTeamRingColor = (colorHex: number | null) => {
    if (colorHex === null) {
      teamRing.visible = false;
    } else {
      teamRing.visible = true;
      teamRingMat.color.setHex(colorHex);
    }
  };

  const updateAnimation = (
    dt: number,
    elapsed: number,
    state: HeroAnimState,
    stateTime: number,
    moveSpeedNorm: number,
    turnLean = 0,
    slopePitch = 0,
    combatLayer?: CombatAnimLayer,
    ragdollOffset?: RagdollPoseOffset,
    footIk?: FootIKPose,
  ) => {
    const lambda = 16;

    // Deforming translucent shield ripple
    if (shieldDome.visible) {
      shieldDome.rotation.y = elapsed * 1.8;
      shieldDome.rotation.z = Math.sin(elapsed * 2.2) * 0.08;
      if (shieldImpactTimer > 0) {
        shieldImpactTimer = Math.max(0, shieldImpactTimer - dt);
        const ripple = 1 + Math.sin((shieldImpactTimer / 0.28) * Math.PI * 3) * 0.14;
        shieldDome.scale.set(ripple, 2 - ripple, ripple);
        shieldMat.opacity = 0.56;
      } else {
        const pulse = 1 + Math.sin(elapsed * 4.5) * 0.04;
        shieldDome.scale.set(pulse, pulse, pulse);
        shieldMat.opacity = 0.28;
      }
    }

    const isAirborneFlight =
      state === 'fly' ||
      state === 'hover' ||
      state === 'spiral_flight' ||
      state === 'takeoff' ||
      state === 'dive' ||
      state === 'aerial_spin' ||
      state === 'double_jump' ||
      state === 'triple_jump';
    const showThruster =
      isAirborneFlight ||
      state === 'slide' ||
      state === 'super_sprint' ||
      state === 'water_run' ||
      state === 'pursuit';
    leftLeg.thruster.visible = showThruster;
    rightLeg.thruster.visible = showThruster;
    leftLeg.footRing.visible = isAirborneFlight;
    rightLeg.footRing.visible = isAirborneFlight;
    if (showThruster) {
      const flicker = 0.8 + Math.sin(elapsed * 42) * 0.25;
      const thrustLen =
        state === 'dive' || state === 'super_sprint' || state === 'spiral_flight'
          ? 1.55
          : state === 'hover'
            ? 0.72
            : 1.15;
      leftLeg.thruster.scale.set(1, flicker * thrustLen, 1);
      rightLeg.thruster.scale.set(1, flicker * thrustLen, 1);
      if (isAirborneFlight) {
        const ringPulse = 0.92 + Math.sin(elapsed * 12) * 0.16;
        leftLeg.footRing.scale.setScalar(ringPulse);
        rightLeg.footRing.scale.setScalar(ringPulse);
        leftLeg.footRing.rotation.z = elapsed * 4.5;
        rightLeg.footRing.rotation.z = -elapsed * 4.5;
      }
    }

    // Auto-unfurl translucent energy flight wings during airborne movement
    flightWingsGroup.visible = isAirborneFlight && !animWingL;
    if (flightWingsGroup.visible) {
      const fSpeed = state === 'fly' || state === 'spiral_flight' ? 11.5 : 5.2;
      const fAmp = state === 'hover' ? 0.18 : 0.42;
      const flapAngle = 0.28 + Math.sin(elapsed * fSpeed) * fAmp;
      flightWingL.rotation.y = flapAngle;
      flightWingR.rotation.y = -flapAngle;
    }

    // Facial visor / eye expression pulse on heavy casts / transforms / god movement
    if (transformMode === 'none') {
      const eyeFlare =
        state === 'cast' ||
        state === 'transform' ||
        state === 'fly' ||
        state === 'spiral_flight' ||
        state === 'super_sprint' ||
        state === 'dive'
          ? 2.35
          : state === 'hit' || state === 'stun'
            ? 1.0
            : 1.65;
      weaponGlowMat.emissiveIntensity = THREE.MathUtils.damp(weaponGlowMat.emissiveIntensity, eyeFlare, 10, dt);
    }

    if (lodTier !== 'low') {
      if (evoRing.visible) {
        evoRing.rotation.z = elapsed * 0.9;
      }
      if (animTail) {
        animTail.rotation.y = Math.sin(elapsed * 4.4) * (0.28 + moveSpeedNorm * 0.2);
      }
      if (animWingL && animWingR) {
        const isFastMove = isAirborneFlight || state === 'super_sprint' || state === 'pursuit' || state === 'water_run';
        const flapSpeed = isAirborneFlight ? 10.5 : isFastMove ? 6.8 : 2.6;
        const baseSweep = isAirborneFlight ? 0.18 : isFastMove ? 0.42 : 0.68;
        const flapAmp = isAirborneFlight ? 0.42 : isFastMove ? 0.16 : 0.06;
        const flap = baseSweep + Math.sin(elapsed * flapSpeed) * flapAmp;
        const liftTilt = isAirborneFlight ? 0.16 : -0.14;
        animWingL.rotation.y = flap;
        animWingR.rotation.y = -flap;
        animWingL.rotation.z = -liftTilt;
        animWingR.rotation.z = liftTilt;
      }
      if (animHalo) {
        animHalo.rotation.z = elapsed * (transformMode !== 'none' || currentEvolutionTier >= 5 ? 2.8 : 1.1);
      }
    }
    if (lodTier === 'high') {
      for (let s = 0; s < animSwords.length; s++) {
        animSwords[s].position.y = 0.32 + Math.sin(elapsed * 3.4 + s * 1.3) * 0.09;
      }
      for (let w = 0; w < animWeaponOrbits.length; w++) {
        const ring = animWeaponOrbits[w];
        ring.rotation.z = elapsed * (w % 2 === 0 ? 2.4 : -2.9);
        ring.rotation.x += dt * 0.9 * (w % 2 === 0 ? 1 : -1);
      }
      for (let r = 0; r < animWeaponRunes.length; r++) {
        const shard = animWeaponRunes[r];
        const ud = shard.userData as { baseAngle: number; orbitR: number; baseY: number; speed: number };
        const ang = ud.baseAngle + elapsed * ud.speed;
        shard.position.set(
          Math.cos(ang) * ud.orbitR,
          ud.baseY + Math.sin(elapsed * 4.2 + r) * 0.09,
          Math.sin(ang) * ud.orbitR,
        );
        shard.rotation.y = ang * 2;
      }
    }

    let hipY = 1.03;
    let spineX = 0;
    let spineY = 0;
    let lArmX = 0.12;
    let lArmZ = 0.2;
    let lArmY = 0;
    let lForeX = -0.25;
    let rArmX = -0.2;
    let rArmZ = -0.22;
    let rArmY = 0;
    let rForeX = -0.35;
    let lThighX = 0;
    let lShinX = 0;
    let rThighX = 0;
    let rShinX = 0;
    let capeX = 0.14;
    let rootRotX = slopePitch * 0.35;
    let rootRotZ = THREE.MathUtils.clamp(turnLean, -0.55, 0.55);
    let rootRotY = 0;
    let wSocketX = Math.PI / 2;
    let wSocketZ = 0;
    let offSocketX = Math.PI / 2;
    let offSocketZ = 0;

    // PASS 1: LOWER-BODY & LOCOMOTION ANIMATION (Runs even when attacking!)
    if (state === 'idle') {
      const breath = Math.sin(elapsed * 2.4);
      hipY = 1.03 + breath * 0.015;
      lArmX = 0.08 + breath * 0.03;
      rArmX = -0.28 + breath * 0.03;
      capeX = 0.12 + Math.sin(elapsed * 1.9) * 0.05;
    } else if (state === 'walk' || state === 'run' || state === 'super_sprint' || state === 'water_run' || state === 'pursuit') {
      const isSuper = state === 'super_sprint' || state === 'water_run' || state === 'pursuit';
      const freq = isSuper ? 17.5 : state === 'run' ? 11.5 : 7.0;
      const amp = isSuper ? 1.08 : state === 'run' ? 0.85 : 0.48;
      const cycle = elapsed * freq;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      if (moveSpeedNorm > 0.08) {
        if (gaitActiveLastFrame) {
          if (prevGaitSin <= 0 && s > 0) {
            pendingFootstepSide = 'left';
          } else if (prevGaitSin >= 0 && s < 0) {
            pendingFootstepSide = 'right';
          }
        }
        prevGaitSin = s;
        gaitActiveLastFrame = true;
      } else {
        gaitActiveLastFrame = false;
      }

      hipY = (isSuper ? 0.96 : 1.01) + Math.abs(c) * (isSuper ? 0.11 : state === 'run' ? 0.08 : 0.04);
      spineX = isSuper ? 0.52 * Math.max(0.6, moveSpeedNorm) : state === 'run' ? 0.28 * moveSpeedNorm : 0.08;
      spineY = s * (isSuper ? 0.14 : 0.1);

      // Slope foot placement compensation so boots plant cleanly on steep hills
      const slopeShift = THREE.MathUtils.clamp(slopePitch, -0.45, 0.45) * 0.45;
      lThighX = s * amp - slopeShift;
      rThighX = -s * amp - slopeShift;
      lShinX = Math.max(0, -c) * (amp * 0.98) + Math.max(0, slopeShift) * 0.55;
      rShinX = Math.max(0, c) * (amp * 0.98) + Math.max(0, slopeShift) * 0.55;

      if (isSuper) {
        lArmX = 0.95 + s * 0.18;
        rArmX = 0.95 - s * 0.18;
        lArmZ = 0.34;
        rArmZ = -0.34;
        lForeX = -0.18;
        rForeX = -0.18;
      } else {
        lArmX = -s * amp * 0.78;
        rArmX = s * amp * 0.65 - 0.18;
        lForeX = -0.45 - Math.max(0, s) * 0.35;
        rForeX = -0.45 - Math.max(0, -s) * 0.35;
      }
      capeX = (isSuper ? 1.32 : state === 'run' ? 0.76 : 0.34) + Math.sin(elapsed * 14) * 0.14;
    } else if (state === 'jump' || state === 'takeoff') {
      gaitActiveLastFrame = false;
      const isTakeoff = state === 'takeoff';
      hipY = isTakeoff ? 1.14 : 1.05;
      rootRotX = isTakeoff ? 0.14 : 0.12;
      rootRotZ = isTakeoff ? 0.14 : 0.08;
      spineX = isTakeoff ? -0.1 : 0.12;
      lThighX = -0.55;
      lShinX = 0.9;
      rThighX = 0.25;
      rShinX = 0.55;
      lArmX = isTakeoff ? -1.45 : -0.65;
      lArmZ = isTakeoff ? 0.85 : 0.48;
      rArmX = isTakeoff ? -1.45 : -0.55;
      rArmZ = isTakeoff ? -0.85 : -0.48;
      capeX = isTakeoff ? 1.2 : 0.95;
    } else if (state === 'double_jump' || state === 'triple_jump') {
      const p = Math.min(stateTime / 0.48, 1);
      hipY = 1.06 + Math.sin(p * Math.PI) * 0.14;
      // Sleek upright 360°/720° corkscrew spin around Y axis (no awkward backward/forward tumbling)
      rootRotX = 0.2;
      rootRotZ = state === 'double_jump' ? 0.12 : 0.16;
      spineX = 0.34;
      lThighX = -0.82;
      rThighX = -0.82;
      lShinX = 1.18;
      rShinX = 1.18;
      lArmX = -1.1;
      lArmZ = 0.82;
      rArmX = -1.1;
      rArmZ = -0.82;
      capeX = 1.25;
    } else if (state === 'landing') {
      hipY = 0.82;
      spineX = 0.48;
      lThighX = -0.78;
      lShinX = 1.1;
      rThighX = -0.42;
      rShinX = 0.85;
      lArmX = 0.42;
      lArmZ = 0.55;
      rArmX = 0.42;
      rArmZ = -0.55;
      capeX = 0.65;
    } else if (state === 'fly' || state === 'spiral_flight') {
      hipY = 1.14 + Math.sin(elapsed * 5.0) * 0.05;
      rootRotX = state === 'spiral_flight' ? 0.22 : 0.24;
      if (state === 'spiral_flight') {
        rootRotZ = 0.14;
        rootRotY = stateTime * ENGINE_TUNING_100.spiralAscentSpinSpeed;
      } else {
        rootRotZ = THREE.MathUtils.clamp(turnLean * 0.9, -0.38, 0.38);
      }
      spineX = 0.24;
      lArmX = -1.6;
      rArmX = -1.6;
      lArmZ = state === 'spiral_flight' ? 0.82 : 0.52;
      rArmZ = state === 'spiral_flight' ? -0.82 : -0.52;
      lThighX = -0.22;
      lShinX = 0.42;
      rThighX = 0.18;
      rShinX = 0.28;
      capeX = 1.24;
    } else if (state === 'hover') {
      hipY = 1.1 + Math.sin(elapsed * 3.4) * 0.05;
      spineX = 0.05;
      lArmX = -0.45;
      rArmX = -0.45;
      lArmZ = 0.62 + Math.sin(elapsed * 2.4) * 0.06;
      rArmZ = -0.62 - Math.sin(elapsed * 2.4) * 0.06;
      lThighX = -0.18;
      lShinX = 0.42;
      rThighX = 0.08;
      rShinX = 0.28;
      capeX = 0.45 + Math.sin(elapsed * 4.0) * 0.12;
    } else if (state === 'wall_run') {
      const cycle = elapsed * 16;
      const s = Math.sin(cycle);
      const c = Math.cos(cycle);
      hipY = 1.0 + Math.abs(c) * 0.07;
      rootRotZ = turnLean !== 0 ? THREE.MathUtils.clamp(turnLean, -0.45, 0.45) : 0.42;
      spineX = 0.36;
      lThighX = s * 0.95;
      rThighX = -s * 0.95;
      lShinX = Math.max(0, -c) * 0.95;
      rShinX = Math.max(0, c) * 0.95;
      lArmX = -0.6 - s * 0.4;
      rArmX = -0.6 + s * 0.4;
      capeX = 1.1;
    } else if (state === 'aerial_spin') {
      hipY = 1.06;
      rootRotY = stateTime * 10.0;
      rootRotZ = 0.12;
      rootRotX = 0.2;
      lArmX = -1.25;
      lArmZ = 1.08;
      rArmX = -1.25;
      rArmZ = -1.08;
      lThighX = -0.45;
      lShinX = 0.8;
      rThighX = 0.25;
      rShinX = 0.5;
      capeX = 1.25;
    } else if (state === 'grapple') {
      hipY = 1.08;
      rootRotX = 0.38;
      spineX = 0.3;
      rArmX = -2.2;
      rArmZ = -0.22;
      rForeX = -0.05;
      lArmX = 0.55;
      lThighX = -0.35;
      rThighX = 0.25;
      capeX = 1.3;
    } else if (state === 'teleport' || state === 'evasive') {
      hipY = 0.98;
      spineX = 0.38;
      rootRotX = 0.18;
      rootRotZ = state === 'evasive' ? 0.18 : 0.1;
      lArmX = 0.75;
      rArmX = 0.75;
      lArmZ = 0.4;
      rArmZ = -0.4;
      capeX = 1.35;
    } else if (state === 'direction_cut' || state === 'highspeed_turn') {
      hipY = 0.94;
      spineX = 0.34;
      rootRotX = 0.18;
      rootRotZ = turnLean !== 0 ? THREE.MathUtils.clamp(turnLean * 1.15, -0.42, 0.42) : 0.26;
      lThighX = -0.55;
      rThighX = 0.45;
      lArmX = 0.5;
      rArmX = -0.8;
      capeX = 1.2;
    } else if (state === 'dive') {
      hipY = 1.02;
      rootRotX = 0.65;
      spineX = 0.42;
      lArmX = 0.5;
      lArmZ = 0.45;
      rArmX = -2.1;
      rArmZ = -0.26;
      lThighX = -0.45;
      lShinX = 0.8;
      rThighX = -0.2;
      rShinX = 0.5;
      capeX = 1.35;
    } else if (state === 'slide') {
      hipY = 0.84;
      rootRotX = -0.22;
      spineX = 0.42;
      lThighX = -0.95;
      lShinX = 0.45;
      rThighX = 0.45;
      rShinX = 1.05;
      lArmX = 0.45;
      lArmZ = 0.55;
      rArmX = -0.55;
      rArmZ = -0.5;
      capeX = 1.25;
    } else if (state === 'dodge' || state === 'roll') {
      hipY = state === 'roll' ? 0.88 : 0.98;
      rootRotX = 0.22;
      rootRotZ = 0.16;
      spineX = 0.38;
      lThighX = -0.68;
      rThighX = -0.42;
      lShinX = 0.95;
      rShinX = 0.78;
      lArmX = -0.7;
      lArmZ = 0.65;
      rArmX = -0.7;
      rArmZ = -0.65;
      capeX = 1.2;
    } else if (state === 'block' || state === 'parry') {
      const parrySnap = state === 'parry' ? Math.sin(Math.min(stateTime / 0.28, 1) * Math.PI) : 0;
      hipY = 0.96;
      spineX = state === 'parry' ? -0.18 * parrySnap : 0.14;
      spineY = state === 'parry' ? 0.55 * parrySnap : 0;
      rArmX = state === 'parry' ? -1.45 : -1.1;
      rArmZ = state === 'parry' ? -0.55 : 0.42;
      rForeX = state === 'parry' ? -0.45 : -0.9;
      lArmX = -1.0;
      lArmZ = -0.35;
      lForeX = -0.85;
      lThighX = -0.22;
      rThighX = 0.22;
    } else if (state === 'ranged') {
      spineY = 0.35;
      lArmX = -1.35;
      lArmZ = 0.25;
      rArmX = -1.35;
      rArmZ = -0.25;
      rForeX = -0.25;
    } else if (state === 'cast') {
      const pulse = Math.sin(stateTime * 12) * 0.12;
      hipY = 1.2 + Math.sin(stateTime * 6) * 0.08;
      rootRotY = stateTime * 6.4;
      rootRotZ = 0.08;
      lArmX = -2.2 + pulse;
      rArmX = -2.2 - pulse;
      lArmZ = 0.85;
      rArmZ = -0.85;
      capeX = 1.15;
    } else if (state === 'transform') {
      const pulse = Math.sin(stateTime * 16) * 0.1;
      hipY = 1.3 + Math.abs(pulse) * 0.14;
      rootRotY = stateTime * 7.2;
      spineX = -0.22;
      lArmX = -1.75;
      rArmX = -1.75;
      lArmZ = 1.22;
      rArmZ = -1.22;
      lThighX = -0.18;
      rThighX = 0.18;
      capeX = 1.35;
    } else if (state === 'kick') {
      const p = Math.min(stateTime / 0.36, 1);
      const kickArc = Math.sin(p * Math.PI);
      hipY = 1.02 + kickArc * 0.14;
      spineX = -0.25 * kickArc;
      spineY = THREE.MathUtils.lerp(-0.4, Math.PI * 1.4, p);
      rThighX = -1.45 * kickArc;
      rShinX = 0.12;
      lThighX = 0.2;
      lArmX = -0.9;
      lArmZ = 0.7;
      rArmX = -0.8;
      rArmZ = -0.7;
      capeX = 1.05;
    } else if (state === 'flurry') {
      const rapid = stateTime * 28;
      rootRotY = Math.sin(rapid * 0.4) * 0.9;
      spineY = Math.sin(rapid) * 0.65;
      spineX = 0.22;
      rArmX = -1.15 + Math.cos(rapid) * 0.75;
      rArmZ = -0.45;
      rForeX = -0.35 + Math.sin(rapid) * 0.35;
      lArmX = -1.15 - Math.cos(rapid) * 0.75;
      lArmZ = 0.45;
      lForeX = -0.35 - Math.sin(rapid) * 0.35;
      capeX = 0.95;
    } else if (state === 'attack1') {
      const p = Math.min(stateTime / 0.38, 1);
      const swing = Math.sin(p * Math.PI);
      spineY = THREE.MathUtils.lerp(-0.6, 0.75, p);
      spineX = 0.18;
      rArmX = THREE.MathUtils.lerp(-1.4, -0.35, p);
      rArmY = THREE.MathUtils.lerp(0.8, -1.1, p);
      rArmZ = -0.48;
      rForeX = -0.2;
      lArmX = 0.35;
      lArmZ = 0.45;
      lThighX = -0.25 * swing;
      rThighX = 0.28 * swing;
      capeX = 0.55;
    } else if (state === 'attack2') {
      const p = Math.min(stateTime / 0.38, 1);
      spineY = THREE.MathUtils.lerp(0.75, -0.75, p);
      spineX = 0.2;
      rArmX = -0.85;
      rArmY = THREE.MathUtils.lerp(-1.1, 1.0, p);
      rArmZ = -0.75;
      rForeX = -0.15;
      lArmX = -0.4;
      capeX = 0.65;
    } else if (state === 'attack3') {
      const p = Math.min(stateTime / 0.48, 1);
      const easeP = p * p * (3 - 2 * p);
      rootRotY = easeP * Math.PI * 2;
      spineX = THREE.MathUtils.lerp(-0.32, 0.44, easeP);
      rArmX = THREE.MathUtils.lerp(-2.3, 0.35, easeP);
      rArmZ = -0.42;
      rForeX = -0.1;
      lArmX = -0.8;
      lArmZ = 0.75;
      hipY = 1.08 + Math.sin(p * Math.PI) * 0.24;
      capeX = 1.05;
    } else if (state === 'skill') {
      const p = Math.min(stateTime / 0.58, 1);
      const easeP = p * p * (3 - 2 * p);
      hipY = 1.12 + Math.sin(p * Math.PI) * 0.2;
      rootRotY = easeP * Math.PI * 2;
      rootRotZ = Math.sin(p * Math.PI) * 0.14;
      spineY = Math.sin(p * Math.PI) * 0.36;
      rArmX = -1.25;
      rArmZ = -1.15;
      lArmX = -1.1;
      lArmZ = 1.0;
      capeX = 1.15;
    } else if (state === 'heavy_attack') {
      const p = Math.min(stateTime / 0.52, 1);
      const easeP = p * p * (3 - 2 * p);
      rootRotY = easeP * Math.PI * 2;
      spineY = THREE.MathUtils.lerp(-0.85, 0.85, easeP);
      spineX = THREE.MathUtils.lerp(-0.3, 0.5, easeP);
      rArmX = THREE.MathUtils.lerp(-2.45, 0.42, easeP);
      rArmZ = -0.42;
      lArmX = THREE.MathUtils.lerp(-1.85, 0.22, easeP);
      lArmZ = 0.38;
      hipY = 1.06 + Math.sin(p * Math.PI) * 0.2;
      capeX = 1.1;
    } else if (state === 'hit' || state === 'hit_reaction' || state === 'stagger' || state === 'stun') {
      const wobble = state === 'stun' ? Math.sin(elapsed * 18) * 0.28 : Math.sin(stateTime * 22) * 0.12;
      hipY = state === 'stagger' ? 0.92 : 0.98;
      spineX = state === 'stagger' ? -0.42 : -0.32;
      spineY = wobble;
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x, -0.34, lambda, dt);
      lArmX = -0.45;
      lArmZ = 0.55;
      rArmX = -0.45;
      rArmZ = -0.55;
      lThighX = -0.24;
      rThighX = 0.26;
      lShinX = 0.35;
    } else if (state === 'knockback') {
      hipY = 0.88;
      rootRotX = -0.38;
      spineX = -0.45;
      lArmX = -1.25;
      lArmZ = 0.85;
      rArmX = -1.25;
      rArmZ = -0.85;
      lThighX = -0.55;
      lShinX = 0.72;
      rThighX = 0.22;
      capeX = 1.1;
    } else if (state === 'airborne') {
      hipY = 1.0;
      rootRotX = -0.78 + Math.sin(elapsed * 9) * 0.24;
      spineX = -0.35;
      lArmX = -1.55;
      lArmZ = 1.05;
      rArmX = -1.55;
      rArmZ = -1.05;
      lThighX = -0.68;
      lShinX = 0.95;
      rThighX = -0.35;
      rShinX = 0.8;
      capeX = 1.35;
    } else if (state === 'knockdown') {
      hipY = 0.34;
      rootRotX = -Math.PI * 0.46;
      spineX = 0.14;
      lArmX = -0.35;
      lArmZ = 0.82;
      rArmX = -0.35;
      rArmZ = -0.82;
      lThighX = 0.12;
      lShinX = 0.25;
      rThighX = -0.15;
      rShinX = 0.35;
    } else if (state === 'get_up') {
      const p = Math.min(stateTime / 0.42, 1);
      hipY = THREE.MathUtils.lerp(0.38, 1.01, p);
      rootRotX = THREE.MathUtils.lerp(-Math.PI * 0.38, 0.12, p);
      spineX = THREE.MathUtils.lerp(0.55, 0.08, p);
      lArmX = THREE.MathUtils.lerp(-0.95, 0.15, p);
      rArmX = THREE.MathUtils.lerp(-0.95, -0.2, p);
      lThighX = THREE.MathUtils.lerp(-0.9, -0.15, p);
      lShinX = THREE.MathUtils.lerp(1.25, 0.2, p);
      rThighX = THREE.MathUtils.lerp(-0.4, 0.12, p);
    } else if (state === 'taunt') {
      const p = Math.sin(elapsed * 5);
      hipY = 1.03;
      spineX = -0.14;
      rArmX = -1.9 + p * 0.15;
      rArmZ = -0.45;
      lArmX = 0.25;
      lArmZ = 0.48;
      capeX = 0.35;
    } else if (state === 'victory') {
      hipY = 1.04 + Math.abs(Math.sin(elapsed * 4)) * 0.08;
      rArmX = -2.4;
      lArmX = -0.5;
    } else if (state === 'death') {
      hipY = 0.32;
      rootRotX = -Math.PI * 0.48;
      lArmZ = 0.6;
      rArmZ = -0.6;
    }

    // PASS 2: UPPER-BODY WEAPON COMBAT LAYER + GRIP IK (Preserves Leg Locomotion!)
    if (combatLayer && combatLayer.style !== 'none' && state !== 'death' && state !== 'stun') {
      const p = THREE.MathUtils.clamp(combatLayer.progress, 0, 1);
      const cs = combatLayer.style;
      const evenStep = combatLayer.comboStep % 2 === 0;
      const swingCurve = Math.sin(p * Math.PI);
      capeX = Math.max(capeX, 0.82);

      if (cs === 'running_slash') {
        const variant = combatLayer.comboStep % 3;
        const dir = evenStep ? 1 : -1;
        if (variant === 0) {
          // High-to-low diagonal slash
          spineY = THREE.MathUtils.lerp(-1.28 * dir, 1.48 * dir, p);
          spineX = Math.max(spineX, 0.34);
          rArmX = THREE.MathUtils.lerp(-2.25, 0.12, p);
          rArmY = THREE.MathUtils.lerp(1.42 * dir, -1.58 * dir, p);
          rArmZ = -0.92;
          rForeX = -0.14;
          wSocketX = Math.PI * 0.78;
          wSocketZ = dir * 0.78;
        } else if (variant === 1) {
          // Rising low-to-high uppercut slash
          spineY = THREE.MathUtils.lerp(1.15 * dir, -1.45 * dir, p);
          spineX = THREE.MathUtils.lerp(0.32, -0.24, p);
          rArmX = THREE.MathUtils.lerp(0.45, -2.35, p);
          rArmY = THREE.MathUtils.lerp(-1.2 * dir, 1.1 * dir, p);
          rArmZ = -0.68;
          rForeX = -0.12;
          wSocketX = Math.PI * 0.68;
          wSocketZ = -dir * 0.85;
        } else {
          // Crisp flat horizontal reverse cleave
          spineY = THREE.MathUtils.lerp(-1.45 * dir, 1.55 * dir, p);
          spineX = Math.max(spineX, 0.28);
          rArmX = -1.38;
          rArmY = THREE.MathUtils.lerp(1.55 * dir, -1.65 * dir, p);
          rArmZ = -1.08;
          rForeX = -0.1;
          wSocketX = Math.PI * 0.82;
          wSocketZ = dir * 1.15;
        }
        lArmX = -0.52;
        lArmZ = 0.68;
      } else if (cs === 'sweep_right') {
        const snap = p < 0.25 ? p / 0.25 : 1;
        rootRotY = THREE.MathUtils.lerp(-0.56, 0.72, p);
        spineY = THREE.MathUtils.lerp(-1.48, 1.68, p);
        spineX = Math.max(spineX, 0.36 * snap);
        rArmX = THREE.MathUtils.lerp(-1.68, -1.24, p);
        rArmY = THREE.MathUtils.lerp(1.55, -1.72, p);
        rArmZ = -1.16;
        rForeX = -0.08;
        lArmX = -0.72;
        lArmZ = 0.72;
        wSocketX = Math.PI * 0.82;
        wSocketZ = 1.12;
      } else if (cs === 'sweep_left') {
        const snap = p < 0.25 ? p / 0.25 : 1;
        rootRotY = THREE.MathUtils.lerp(0.58, -0.72, p);
        spineY = THREE.MathUtils.lerp(1.48, -1.68, p);
        spineX = Math.max(spineX, 0.36 * snap);
        rArmX = THREE.MathUtils.lerp(-1.12, -1.65, p);
        rArmY = THREE.MathUtils.lerp(-1.62, 1.68, p);
        rArmZ = -1.05;
        rForeX = -0.1;
        lArmX = -0.62;
        lArmZ = 0.68;
        wSocketX = Math.PI * 0.82;
        wSocketZ = -1.12;
      } else if (cs === 'dual_side_sweep') {
        if (p < 0.5) {
          const hp = p * 2;
          rootRotY = THREE.MathUtils.lerp(-0.52, 0.74, hp);
          spineY = THREE.MathUtils.lerp(-1.52, 1.72, hp);
          spineX = 0.38;
          rArmX = -1.46;
          rArmY = THREE.MathUtils.lerp(1.55, -1.68, hp);
          rArmZ = -1.16;
          lArmX = -0.85;
          lArmZ = 0.78;
          wSocketX = Math.PI * 0.84;
          wSocketZ = 1.08;
        } else {
          const hp = (p - 0.5) * 2;
          rootRotY = THREE.MathUtils.lerp(0.74, -0.74, hp);
          spineY = THREE.MathUtils.lerp(1.72, -1.72, hp);
          spineX = 0.38;
          rArmX = -1.38;
          rArmY = THREE.MathUtils.lerp(-1.62, 1.68, hp);
          rArmZ = -1.06;
          lArmX = -0.85;
          lArmZ = 0.78;
          wSocketX = Math.PI * 0.84;
          wSocketZ = -1.08;
        }
      } else if (cs === 'overhead_flurry_5') {
        // 5 rapid multi-angle overhead & diagonal chops inside 1 second
        const cyclePos = p * 5;
        const chopIdx = Math.min(4, Math.floor(cyclePos));
        const subP = Math.min(1, cyclePos - chopIdx);
        const chopCurve = subP < 0.32 ? subP / 0.32 : 1 - (subP - 0.32) / 0.68;
        const slamProgress = subP < 0.32 ? 0 : (subP - 0.32) / 0.68;
        const sideAlt = chopIdx % 2 === 0 ? 1 : -1;
        rootRotY = sideAlt * (0.28 + (chopIdx % 3) * 0.14);
        spineY = sideAlt * THREE.MathUtils.lerp(-0.52, 0.58, slamProgress);
        spineX = THREE.MathUtils.lerp(-0.38, 0.66, slamProgress);
        rArmX = THREE.MathUtils.lerp(-2.85, 0.62, slamProgress);
        rArmY = sideAlt * 0.42;
        rArmZ = -0.34 - chopCurve * 0.22;
        rForeX = -0.06;
        lArmX = THREE.MathUtils.lerp(-2.4, 0.28, slamProgress);
        lArmZ = 0.34;
        wSocketX = Math.PI * 0.88;
        wSocketZ = sideAlt * (0.24 + (chopIdx % 3) * 0.18);
      } else if (cs === 'heavy_slash') {
        const windup = Math.min(1, p * 2.2);
        const snap = p < 0.32 ? p / 0.32 : 1;
        const dir = evenStep ? 1 : -1;
        spineY = THREE.MathUtils.lerp(-1.38 * dir, 1.42 * dir, p);
        spineX = THREE.MathUtils.lerp(-0.3, 0.52, snap);
        rArmX = THREE.MathUtils.lerp(-2.42, 0.38, p);
        rArmY = THREE.MathUtils.lerp(1.12 * dir, -1.45 * dir, p);
        rArmZ = -0.58;
        rForeX = -0.1;
        lArmX = THREE.MathUtils.lerp(-1.68, -0.38, windup);
        lArmZ = 0.34;
        lArmY = -0.58 * dir;
        wSocketX = Math.PI * 0.78;
        wSocketZ = -0.36 * dir;
      } else if (cs === 'spinning_slash' || cs === 'axe_spin' || cs === 'spear_spin') {
        const turns = cs === 'axe_spin' ? 2 : 1;
        const easeP = p * p * (3 - 2 * p);
        rootRotY = easeP * Math.PI * 2 * turns;
        spineY = 0.38;
        spineX = 0.26;
        rArmX = -1.32;
        rArmZ = -1.28;
        rForeX = -0.08;
        lArmX = -1.15;
        lArmZ = 1.08;
        wSocketX = Math.PI * 0.9;
        wSocketZ = 0.42;
      } else if (cs === 'downward_cleave') {
        spineX = THREE.MathUtils.lerp(-0.38, 0.56, p);
        rArmX = THREE.MathUtils.lerp(-2.55, 0.42, p);
        rArmZ = -0.32;
        rForeX = -0.1;
        lArmX = THREE.MathUtils.lerp(-2.1, -0.1, p);
        lArmZ = 0.38;
        wSocketX = Math.PI * 0.78;
      } else if (cs === 'dual_slash') {
        const rapid = p * Math.PI * 2;
        spineY = Math.sin(rapid) * 0.68;
        spineX = 0.28;
        rArmX = -1.18 + Math.cos(rapid) * 0.72;
        rArmZ = -0.58;
        rForeX = -0.28;
        lArmX = -1.18 - Math.cos(rapid) * 0.72;
        lArmZ = 0.58;
        lForeX = -0.28;
        wSocketX = Math.PI * 0.68;
        offSocketX = Math.PI * 0.68;
        wSocketZ = -0.32;
        offSocketZ = 0.32;
      } else if (cs === 'dual_spin') {
        const easeP = p * p * (3 - 2 * p);
        rootRotY = easeP * Math.PI * 4;
        spineX = 0.26;
        rArmX = -1.35;
        rArmZ = -1.25;
        lArmX = -1.35;
        lArmZ = 1.25;
        wSocketX = Math.PI * 0.85;
        offSocketX = Math.PI * 0.85;
      } else if (cs === 'backflip') {
        // Sleek compact 360° cyclone evade spin with tucked blade (no wide flailing arms)
        const easeP = p * p * (3 - 2 * p);
        rootRotY = easeP * Math.PI * 2;
        rootRotX = 0.14;
        rootRotZ = 0.12;
        hipY = 1.04 + swingCurve * 0.16;
        spineX = 0.24;
        spineY = 0.35;
        lThighX = -0.58;
        rThighX = -0.32;
        lShinX = 0.85;
        rShinX = 0.65;
        rArmX = -1.15;
        rArmZ = -0.42;
        rForeX = -0.55;
        lArmX = -0.85;
        lArmZ = 0.35;
        lForeX = -0.6;
        wSocketX = Math.PI * 0.82;
      } else if (cs === 'spear_thrust' || cs === 'counter_thrust') {
        const thrust = Math.sin(Math.min(1, p * 1.35) * Math.PI);
        spineY = THREE.MathUtils.lerp(0.62, -0.45, p);
        spineX = 0.34 * thrust;
        rArmX = -1.42;
        rArmZ = -0.28;
        rForeX = THREE.MathUtils.lerp(-1.15, -0.04, thrust);
        lArmX = -1.05;
        lArmZ = 0.35;
        lForeX = -0.55;
        wSocketX = Math.PI * 0.94; // Point spear/blade straight ahead!
      } else if (cs === 'punch_combo') {
        const phase = p * Math.PI * 2;
        const leftLead = combatLayer.comboStep % 2 === 1;
        spineY = (leftLead ? -1 : 1) * Math.sin(p * Math.PI) * 0.75;
        spineX = 0.24;
        rArmX = leftLead ? -0.9 : -1.52 + Math.cos(phase) * 0.4;
        rForeX = leftLead ? -1.1 : -0.08;
        rArmZ = -0.32;
        lArmX = leftLead ? -1.52 + Math.cos(phase) * 0.4 : -0.9;
        lForeX = leftLead ? -0.08 : -1.1;
        lArmZ = 0.32;
      } else if (cs === 'flying_kick') {
        spineX = -0.28 * swingCurve;
        rootRotZ = 0.32 * swingCurve;
        rThighX = -1.42 * swingCurve;
        rShinX = 0.08;
        lThighX = 0.38 * swingCurve;
        lShinX = 0.65;
        lArmX = -0.85;
        lArmZ = 0.75;
        rArmX = -0.75;
        rArmZ = -0.75;
      } else if (cs === 'spinning_kick') {
        const easeP = p * p * (3 - 2 * p);
        rootRotY = easeP * Math.PI * 2;
        spineX = -0.22;
        rThighX = -1.38 * swingCurve;
        rShinX = 0.08;
        lThighX = 0.22;
        lArmX = -1.1;
        lArmZ = 0.9;
        rArmX = -1.1;
        rArmZ = -0.9;
      } else if (cs === 'staff_cast') {
        // Crisp steady ranged aiming / casting stance facing target (no spinning while shooting!)
        const recoil = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 0.16;
        if (combatLayer.weaponStyle === 'bow') {
          spineY = 0.62;
          spineX = -0.06;
          lArmX = -1.48;
          lArmZ = 0.22;
          lForeX = -0.04;
          rArmX = -1.42;
          rArmZ = -0.28;
          rForeX = THREE.MathUtils.lerp(-1.25, -0.25, p);
          wSocketX = Math.PI * 0.5;
        } else if (combatLayer.weaponStyle === 'rifle') {
          spineY = 0.36;
          spineX = -0.08 * recoil;
          rArmX = -1.46 + recoil;
          rArmZ = -0.22;
          rForeX = -0.18;
          lArmX = -1.28;
          lArmZ = 0.22;
          lForeX = -0.35;
          wSocketX = Math.PI * 0.88;
        } else {
          hipY = Math.max(hipY, 1.06 + swingCurve * 0.08);
          spineX = THREE.MathUtils.lerp(-0.18, 0.22, p);
          spineY = 0.28;
          rArmX = THREE.MathUtils.lerp(-2.25, -1.35, p);
          rArmZ = -0.32;
          rForeX = -0.22;
          lArmX = -1.15;
          lArmZ = 0.38;
          wSocketX = Math.PI * 0.68;
          wSocketZ = p * Math.PI * 2;
        }
      } else if (cs === 'staff_spin') {
        const easeP = p * p * (3 - 2 * p);
        spineY = easeP * Math.PI * 2;
        rArmX = -1.35;
        rArmZ = -0.65;
        lArmX = -1.1;
        lArmZ = 0.58;
        wSocketX = Math.PI * 0.85;
        wSocketZ = easeP * Math.PI * 4;
      } else if (cs === 'weapon_throw') {
        spineY = THREE.MathUtils.lerp(-0.95, 0.95, p);
        spineX = THREE.MathUtils.lerp(-0.2, 0.38, p);
        rArmX = THREE.MathUtils.lerp(-2.45, 0.42, p);
        rArmZ = -0.35;
        rForeX = -0.08;
        lArmX = -0.65;
        lArmZ = 0.65;
        wSocketX = Math.PI * 0.85;
        wSocketZ = p > 0.35 ? p * Math.PI * 6 : 0;
      } else if (cs === 'ground_slam') {
        const drop = p < 0.45 ? p / 0.45 : 1;
        hipY = THREE.MathUtils.lerp(1.22, 0.78, drop);
        spineX = THREE.MathUtils.lerp(-0.35, 0.62, drop);
        rArmX = THREE.MathUtils.lerp(-2.5, 0.32, drop);
        rArmZ = -0.28;
        lArmX = THREE.MathUtils.lerp(-2.35, 0.25, drop);
        lArmZ = 0.28;
        wSocketX = Math.PI * 0.92;
        if (!combatLayer.isMoving) {
          lThighX = -0.72 * drop;
          lShinX = 1.05 * drop;
          rThighX = 0.38 * drop;
          rShinX = 0.85 * drop;
        }
      }
    }

    // PASS 3: ACTIVE RAGDOLL SPRING-DAMPER & FOOT PLACEMENT IK LAYERING
    if (footIk && state !== 'knockdown' && state !== 'death' && state !== 'airborne') {
      hipY = Math.max(0.28, hipY - footIk.pelvisDrop);
      rootRotX += footIk.bodyTiltX;
      rootRotZ += footIk.bodyTiltZ;
      if (footIk.leftFootY > 0.04) {
        lThighX -= footIk.leftFootY * 0.85;
        lShinX += footIk.leftFootY * 1.1;
      }
      if (footIk.rightFootY > 0.04) {
        rThighX -= footIk.rightFootY * 0.85;
        rShinX += footIk.rightFootY * 1.1;
      }
    }

    let headXTarget = -spineX * 0.5;
    if (ragdollOffset && state !== 'death') {
      hipY = Math.max(0.26, hipY - ragdollOffset.hipDrop);
      rootRotX += ragdollOffset.pitch * 0.65;
      rootRotZ += ragdollOffset.roll * 0.65;
      rootRotY += ragdollOffset.yaw;
      spineX += ragdollOffset.pitch * 0.45;
      spineY += ragdollOffset.spineTwist;
      headXTarget += ragdollOffset.headSnap;
      lThighX -= ragdollOffset.kneeBuckle * 0.42;
      lShinX += ragdollOffset.kneeBuckle * 0.78;
      rThighX -= ragdollOffset.kneeBuckle * 0.36;
      rShinX += ragdollOffset.kneeBuckle * 0.68;
      if (ragdollOffset.armFlail > 0.05) {
        lArmZ += ragdollOffset.armFlail * 0.72;
        rArmZ -= ragdollOffset.armFlail * 0.72;
        lArmX -= ragdollOffset.armFlail * 0.5;
        rArmX -= ragdollOffset.armFlail * 0.5;
      }
    }

    const effLambda = ragdollOffset && ragdollOffset.freezeStiff > 0 ? 5.5 : lambda;

    hips.position.y = THREE.MathUtils.damp(hips.position.y, hipY, effLambda, dt);

    const wrapPI = (a: number) => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

    // Zero ugly X/Z backward tumbling flips — hips pitch and bank smoothly
    hips.rotation.x = THREE.MathUtils.damp(wrapPI(hips.rotation.x), rootRotX, 14, dt);
    hips.rotation.z = THREE.MathUtils.damp(wrapPI(hips.rotation.z), rootRotZ, 13, dt);

    // Continuous 360° Y-axis spin ONLY for dedicated flight/evasion spin states.
    // Combat spin attacks use their crisp progress-synced ease-in-out rootRotY curve so strikes look sharp & intentional!
    const isProgressSpinAttack = Boolean(
      state === 'attack3' ||
        state === 'heavy_attack' ||
        state === 'skill' ||
        (combatLayer &&
          (combatLayer.style === 'spinning_slash' ||
            combatLayer.style === 'axe_spin' ||
            combatLayer.style === 'spear_spin' ||
            combatLayer.style === 'dual_spin' ||
            combatLayer.style === 'spinning_kick' ||
            combatLayer.style === 'backflip')),
    );

    const isContinuousSpin =
      !isProgressSpinAttack &&
      (state === 'aerial_spin' ||
        state === 'spiral_flight' ||
        state === 'double_jump' ||
        state === 'triple_jump' ||
        state === 'dodge' ||
        state === 'roll' ||
        state === 'evasive' ||
        state === 'direction_cut');

    if (isProgressSpinAttack) {
      // Follow sculpted martial anticipation -> whip-spin -> settle squarely facing target
      spinWasActive = false;
      spinAngularVel = 0;
      spinYAccum = rootRotY;
      spinSettleTarget = Math.round(rootRotY / (Math.PI * 2)) * (Math.PI * 2);
      hips.rotation.y = rootRotY;
    } else if (isContinuousSpin) {
      if (!spinWasActive) {
        spinDirLocked = turnLean < -0.1 ? -1 : 1;
        spinWasActive = true;
      }
      const targetSpinSpeed =
        state === 'spiral_flight'
          ? ENGINE_TUNING_100.spiralAscentSpinSpeed * 0.85
          : state === 'aerial_spin' || state === 'triple_jump'
            ? 9.6
            : state === 'double_jump'
              ? 8.8
              : 10.4;
      spinAngularVel = THREE.MathUtils.damp(spinAngularVel, targetSpinSpeed * spinDirLocked, 11, dt);
      spinYAccum += spinAngularVel * dt;
      hips.rotation.y = spinYAccum;
    } else {
      if (spinWasActive) {
        const twoPi = Math.PI * 2;
        const turns = spinYAccum / twoPi;
        const frac = turns - Math.floor(turns);
        spinSettleTarget =
          spinDirLocked > 0
            ? (frac > 0.15 ? Math.ceil(turns) : Math.floor(turns)) * twoPi
            : (frac < 0.85 ? Math.floor(turns) : Math.ceil(turns)) * twoPi;
        spinWasActive = false;
      }
      spinAngularVel = THREE.MathUtils.damp(spinAngularVel, 0, 12, dt);
      const targetY = spinSettleTarget + (ragdollOffset ? ragdollOffset.yaw : 0);
      spinYAccum = THREE.MathUtils.damp(spinYAccum, targetY, 13, dt);
      if (Math.abs(spinYAccum - targetY) < 0.002) {
        spinYAccum = 0;
        spinSettleTarget = 0;
      }
      hips.rotation.y = spinYAccum;
    }
    spine.rotation.x = THREE.MathUtils.damp(spine.rotation.x, spineX, effLambda, dt);
    spine.rotation.y = THREE.MathUtils.damp(
      wrapPI(spine.rotation.y),
      wrapPI(spineY),
      effLambda,
      dt,
    );
    if (state !== 'hit' && state !== 'hit_reaction' && state !== 'stagger' && state !== 'stun') {
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x, headXTarget, effLambda, dt);
    } else if (ragdollOffset) {
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x, -0.34 + ragdollOffset.headSnap * 0.65, effLambda, dt);
    }

    leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, lArmX, effLambda, dt);
    leftArm.shoulder.rotation.y = THREE.MathUtils.damp(leftArm.shoulder.rotation.y, lArmY, effLambda, dt);
    leftArm.shoulder.rotation.z = THREE.MathUtils.damp(leftArm.shoulder.rotation.z, lArmZ, effLambda, dt);
    leftArm.forearm.rotation.x = THREE.MathUtils.damp(leftArm.forearm.rotation.x, lForeX, effLambda, dt);

    rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, rArmX, 20, dt);
    rightArm.shoulder.rotation.y = THREE.MathUtils.damp(rightArm.shoulder.rotation.y, rArmY, 20, dt);
    rightArm.shoulder.rotation.z = THREE.MathUtils.damp(rightArm.shoulder.rotation.z, rArmZ, 20, dt);
    rightArm.forearm.rotation.x = THREE.MathUtils.damp(rightArm.forearm.rotation.x, rForeX, 20, dt);

    weaponSocket.rotation.x = THREE.MathUtils.damp(weaponSocket.rotation.x, wSocketX, 22, dt);
    weaponSocket.rotation.z = THREE.MathUtils.damp(weaponSocket.rotation.z, wSocketZ, 22, dt);
    offhandSocket.rotation.x = THREE.MathUtils.damp(offhandSocket.rotation.x, offSocketX, 22, dt);
    offhandSocket.rotation.z = THREE.MathUtils.damp(offhandSocket.rotation.z, offSocketZ, 22, dt);

    leftLeg.thigh.rotation.x = THREE.MathUtils.damp(leftLeg.thigh.rotation.x, lThighX, effLambda, dt);
    leftLeg.shin.rotation.x = THREE.MathUtils.damp(leftLeg.shin.rotation.x, lShinX, effLambda, dt);
    rightLeg.thigh.rotation.x = THREE.MathUtils.damp(rightLeg.thigh.rotation.x, rThighX, effLambda, dt);
    rightLeg.shin.rotation.x = THREE.MathUtils.damp(rightLeg.shin.rotation.x, rShinX, effLambda, dt);

    capePivot.rotation.x = THREE.MathUtils.damp(capePivot.rotation.x, capeX, 10, dt);
    capeSeg2Pivot.rotation.x = THREE.MathUtils.damp(
      capeSeg2Pivot.rotation.x,
      0.16 + Math.sin(elapsed * 5.2) * 0.14 + moveSpeedNorm * 0.25,
      10,
      dt,
    );
  };

  return {
    root,
    hips,
    weaponSocket,
    getWeaponTipWorld: (out) => weaponTipMarker.getWorldPosition(out),
    getWeaponBaseWorld: (out) => weaponBaseMarker.getWorldPosition(out),
    getLeftFootWorld: (out) => {
      root.updateMatrixWorld(true);
      return leftLeg.bootSlot.getWorldPosition(out);
    },
    getRightFootWorld: (out) => {
      root.updateMatrixWorld(true);
      return rightLeg.bootSlot.getWorldPosition(out);
    },
    consumeFootstepSide: () => {
      const side = pendingFootstepSide;
      pendingFootstepSide = null;
      return side;
    },
    applyAppearance,
    setEvolutionTier,
    setShieldVisible,
    triggerShieldImpact,
    setTransformAura,
    setStealth,
    setTeamRingColor,
    setLodTier: (tier: 'high' | 'medium' | 'low') => {
      if (lodTier === tier) return;
      lodTier = tier;
      const showFine = tier === 'high';
      const showMed = tier !== 'low';
      contactShadow.visible = showFine;
      teamRing.visible = showMed && teamRingMat.color.getHex() !== 0;
      evoRing.visible = showFine && currentEvolutionTier >= 2;
      backSlot.visible = showMed;
      tailSlot.visible = showFine;
      leftArm.pauldronSlot.visible = showMed;
      rightArm.pauldronSlot.visible = showMed;
      capePivot.visible = showMed && currentAppearance.capeEnabled;
      offhandSocket.visible = showMed;
      for (let i = 0; i < animWeaponOrbits.length; i++) animWeaponOrbits[i].visible = showFine;
      for (let i = 0; i < animWeaponRunes.length; i++) animWeaponRunes[i].visible = showFine;
    },
    updateAnimation,
    dispose: () => {
      clearSlot(helmSlot);
      clearSlot(armorSlot);
      clearSlot(weaponSocket);
      clearSlot(offhandSocket);
      clearSlot(backSlot);
      clearSlot(tailSlot);
      clearSlot(leftArm.pauldronSlot);
      clearSlot(rightArm.pauldronSlot);
      clearSlot(leftLeg.bootSlot);
      clearSlot(rightLeg.bootSlot);
      geosToDispose.forEach((g) => g.dispose());
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}
