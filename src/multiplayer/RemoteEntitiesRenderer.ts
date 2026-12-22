import * as THREE from 'three';
import { CHARACTER_DATABASE } from '../engine/CharacterDatabase';
import { createHeroRig, HeroAnimState, HeroRig } from '../engine/characterRig';
import type { ProceduralTextureSet } from '../engine/textures';
import type { VfxSystem } from '../engine/vfx';
import type { CombatEventPacket, RemoteBossSnapshot, RemotePlayerSnapshot, RoomStatePacket } from './MultiplayerClient';

interface PeerVisualEntity {
  id: string;
  characterId: string;
  rig: HeroRig;
  targetPos: THREE.Vector3;
  targetYaw: number;
  animState: HeroAnimState;
  dead: boolean;
  hp: number;
  maxHp: number;
  team: 'teamA' | 'teamB';
  nameSprite: THREE.Sprite;
  hpBarFill: THREE.Mesh;
  animTimer: number;
}

function makeNameplateTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 52;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
    ctx.fillRect(8, 8, 240, 36);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 240, 36);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 22), 128, 26);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class RemoteEntitiesRenderer {
  private readonly group = new THREE.Group();
  private readonly peers = new Map<string, PeerVisualEntity>();
  private bossGroup: THREE.Group | null = null;
  private bossAuraRing: THREE.Mesh | null = null;
  private telegraphRing: THREE.Mesh | null = null;
  private bossLabelSprite: THREE.Sprite | null = null;
  private bossTargetPos = new THREE.Vector3();
  private bossTargetYaw = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly textures: ProceduralTextureSet,
    private readonly vfx: VfxSystem,
    private readonly getGroundHeightAt: (x: number, z: number) => number,
  ) {
    this.group.name = 'OnlineMultiplayerEntities';
    this.scene.add(this.group);
  }

  public syncPacket(packet: RoomStatePacket | null, selfPlayerId: string | null) {
    if (!packet) {
      this.clearAll();
      return;
    }

    const activeIds = new Set<string>();
    for (const p of packet.players) {
      if (p.id === selfPlayerId) continue;
      activeIds.add(p.id);
      this.upsertPeer(p);
    }

    for (const [id, peer] of this.peers.entries()) {
      if (!activeIds.has(id)) {
        this.disposePeer(peer);
        this.peers.delete(id);
      }
    }

    this.syncBoss(packet.boss);
  }

  public handleCombatEvent(evt: CombatEventPacket) {
    const gy = this.getGroundHeightAt(evt.x, evt.z);
    const y = Math.max(gy + 0.6, evt.y);
    if (evt.kind === 'damage' || evt.kind === 'boss_hit') {
      const col = evt.kind === 'boss_hit' ? 0xf43f5e : evt.isCrit ? 0xfacc15 : 0x38bdf8;
      this.vfx.spawnBurst(evt.x, y, evt.z, col, evt.isCrit ? 18 : 10, 8, 0.75);
      this.vfx.spawnShockwave(evt.x, gy + 0.25, evt.z, col, 0.4, evt.isCrit ? 4.8 : 3.2, 0.38);
    } else if (evt.kind === 'dodge' || evt.kind === 'dodged') {
      this.vfx.spawnAfterimage(evt.x, gy, evt.z, 0, 0x38bdf8);
    } else if (evt.kind === 'kill') {
      this.vfx.spawnChiExplosion(evt.x, y, evt.z, 0xf97316, 5.5);
    }
  }

  public update(dt: number, elapsed: number) {
    const lerpAlpha = Math.min(1, dt * 14);
    for (const peer of this.peers.values()) {
      peer.rig.root.position.lerp(peer.targetPos, lerpAlpha);
      let dYaw = peer.targetYaw - peer.rig.root.rotation.y;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      peer.rig.root.rotation.y += dYaw * lerpAlpha;
      peer.animTimer += dt;
      peer.rig.updateAnimation(dt, elapsed, peer.dead ? 'death' : peer.animState, peer.animTimer, 0.5);
      const hpRatio = Math.max(0.01, Math.min(1, peer.hp / Math.max(1, peer.maxHp)));
      peer.hpBarFill.scale.x = hpRatio;
      peer.hpBarFill.visible = !peer.dead;
    }

    if (this.bossGroup && this.bossGroup.visible) {
      this.bossGroup.position.lerp(this.bossTargetPos, Math.min(1, dt * 10));
      this.bossGroup.rotation.y = this.bossTargetYaw;
      if (this.bossAuraRing) {
        this.bossAuraRing.rotation.z = elapsed * 1.4;
      }
    }
    if (this.telegraphRing && this.telegraphRing.visible) {
      const pulse = 0.85 + Math.sin(elapsed * 16) * 0.15;
      this.telegraphRing.scale.set(pulse, pulse, 1);
    }
  }

  private upsertPeer(p: RemotePlayerSnapshot) {
    const gy = this.getGroundHeightAt(p.x, p.z);
    const targetY = Math.max(gy, p.y);
    let peer = this.peers.get(p.id);
    if (!peer) {
      const def = CHARACTER_DATABASE.find((c) => c.id === p.characterId) || CHARACTER_DATABASE[0];
      const rig = createHeroRig(
        {
          skinColor: def.skinColor,
          primaryColor: def.primaryColor,
          accentColor: def.accentColor,
          armor: def.armor,
          helm: def.helm,
          boots: def.boots,
          capeEnabled: def.capeEnabled,
          weapon: def.weapon,
          auraColor: def.auraColor,
          scale: def.scale || 1.0,
          backAccessory: def.backAccessory,
          outfitStyle: def.outfitStyle,
          race: def.race,
          bodyMorph: def.bodyMorph,
          evolutionTier: def.defaultEvolutionTier,
        },
        this.textures,
        true,
      );
      rig.setTeamRingColor(p.team === 'teamA' ? 0x38bdf8 : 0xf43f5e);
      rig.root.position.set(p.x, targetY, p.z);
      rig.root.rotation.y = p.yaw;

      const plateTex = makeNameplateTexture(`${p.displayName}`, p.team === 'teamA' ? '#38bdf8' : '#fb7185');
      const spriteMat = new THREE.SpriteMaterial({ map: plateTex, transparent: true, depthTest: false });
      const nameSprite = new THREE.Sprite(spriteMat);
      nameSprite.position.set(0, 3.35, 0);
      nameSprite.scale.set(2.8, 0.58, 1);
      rig.root.add(nameSprite);

      const barBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.DoubleSide }),
      );
      barBg.position.set(0, 2.85, 0);
      rig.root.add(barBg);

      const hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.44, 0.1),
        new THREE.MeshBasicMaterial({ color: p.team === 'teamA' ? 0x22c55e : 0xf43f5e, side: THREE.DoubleSide }),
      );
      hpBarFill.position.set(0, 2.85, 0.01);
      rig.root.add(hpBarFill);

      this.group.add(rig.root);
      peer = {
        id: p.id,
        characterId: p.characterId,
        rig,
        targetPos: new THREE.Vector3(p.x, targetY, p.z),
        targetYaw: p.yaw,
        animState: (p.animState as HeroAnimState) || 'idle',
        dead: p.dead,
        hp: p.hp,
        maxHp: p.maxHp,
        team: p.team,
        nameSprite,
        hpBarFill,
        animTimer: 0,
      };
      this.peers.set(p.id, peer);
    }

    peer.targetPos.set(p.x, targetY, p.z);
    peer.targetYaw = p.yaw;
    peer.animState = (p.animState as HeroAnimState) || 'idle';
    peer.dead = p.dead;
    peer.hp = p.hp;
    peer.maxHp = p.maxHp;
    peer.rig.root.visible = p.connected || !p.dead;
  }

  private syncBoss(boss: RemoteBossSnapshot | null) {
    if (!boss || boss.dead) {
      if (this.bossGroup) this.bossGroup.visible = false;
      if (this.telegraphRing) this.telegraphRing.visible = false;
      return;
    }

    if (!this.bossGroup) {
      const grp = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x7c1d13,
        emissive: 0x991b1b,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.55,
      });
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 1), bodyMat);
      body.position.y = 5.4;
      grp.add(body);

      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(2.8, 4.2, 6),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.5 }),
      );
      crown.position.y = 10.2;
      grp.add(crown);

      const auraRing = new THREE.Mesh(
        new THREE.RingGeometry(5.5, 6.4, 36),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
      );
      auraRing.rotation.x = -Math.PI / 2;
      auraRing.position.y = 0.35;
      grp.add(auraRing);
      this.bossAuraRing = auraRing;

      const labelTex = makeNameplateTexture(`SERVER BOSS: ${boss.name}`, '#facc15');
      const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }));
      labelSprite.position.set(0, 14.5, 0);
      labelSprite.scale.set(9.5, 1.8, 1);
      grp.add(labelSprite);
      this.bossLabelSprite = labelSprite;

      this.group.add(grp);
      this.bossGroup = grp;
    }

    const gy = this.getGroundHeightAt(boss.x, boss.z);
    this.bossGroup.visible = true;
    this.bossTargetPos.set(boss.x, gy, boss.z);
    this.bossTargetYaw = boss.yaw;
    if (this.bossAuraRing) {
      const ringMat = this.bossAuraRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(boss.phase === 3 ? 0xd946ef : boss.phase === 2 ? 0xef4444 : 0xf59e0b);
    }

    if (boss.telegraph && boss.telegraph.active) {
      if (!this.telegraphRing) {
        this.telegraphRing = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 1.0, 40),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.75 }),
        );
        this.telegraphRing.rotation.x = -Math.PI / 2;
        this.group.add(this.telegraphRing);
      }
      const tgY = this.getGroundHeightAt(boss.telegraph.x, boss.telegraph.z);
      this.telegraphRing.visible = true;
      this.telegraphRing.position.set(boss.telegraph.x, tgY + 0.3, boss.telegraph.z);
      this.telegraphRing.geometry.dispose();
      this.telegraphRing.geometry = new THREE.RingGeometry(
        Math.max(0.5, boss.telegraph.radius - 1.2),
        boss.telegraph.radius,
        40,
      );
    } else if (this.telegraphRing) {
      this.telegraphRing.visible = false;
    }
  }

  private disposePeer(peer: PeerVisualEntity) {
    this.group.remove(peer.rig.root);
    const mat = peer.nameSprite.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.dispose();
    peer.hpBarFill.geometry.dispose();
    (peer.hpBarFill.material as THREE.Material).dispose();
    peer.rig.dispose();
  }

  public clearAll() {
    for (const peer of this.peers.values()) {
      this.disposePeer(peer);
    }
    this.peers.clear();
    if (this.bossGroup) {
      this.group.remove(this.bossGroup);
      if (this.bossLabelSprite) {
        const sm = this.bossLabelSprite.material as THREE.SpriteMaterial;
        sm.map?.dispose();
        sm.dispose();
      }
      this.bossGroup = null;
      this.bossAuraRing = null;
      this.bossLabelSprite = null;
    }
    if (this.telegraphRing) {
      this.group.remove(this.telegraphRing);
      this.telegraphRing.geometry.dispose();
      (this.telegraphRing.material as THREE.Material).dispose();
      this.telegraphRing = null;
    }
  }

  public dispose() {
    this.clearAll();
    this.scene.remove(this.group);
  }
}
