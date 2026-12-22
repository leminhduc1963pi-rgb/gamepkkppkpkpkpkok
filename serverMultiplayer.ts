import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import type { Express, Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type { PortalBridgeHandle, ServerShardId } from './serverPortal.ts';

export type MultiplayerRoomMode =
  | 'public_realm'
  | 'private_room'
  | 'test_battle'
  | 'boss_coop'
  | 'arena_pvp';

export interface MultiplayerModeSpec {
  id: MultiplayerRoomMode;
  nameVi: string;
  nameEn: string;
  descVi: string;
  maxPlayers: number;
  pvpEnabled: boolean;
  hasBoss: boolean;
  minPlayersToStart: number;
}

export const MULTIPLAYER_MODE_SPECS: MultiplayerModeSpec[] = [
  {
    id: 'public_realm',
    nameVi: 'Phòng Công Khai (Open World)',
    nameEn: 'Public Realm',
    descVi: 'Khu vực chung đông người lên tới 16 chiến binh, tự do di chuyển, giao lưu và săn Quái/Boss tuần tra.',
    maxPlayers: 16,
    pvpEnabled: false,
    hasBoss: true,
    minPlayersToStart: 1,
  },
  {
    id: 'private_room',
    nameVi: 'Phòng Riêng (Mã Mời 6 Ký Tự)',
    nameEn: 'Private Room',
    descVi: 'Tạo phòng riêng với mã mời bảo mật cho bạn bè/bang hội tự do tập luyện hoặc đấu giao hữu.',
    maxPlayers: 12,
    pvpEnabled: true,
    hasBoss: false,
    minPlayersToStart: 1,
  },
  {
    id: 'test_battle',
    nameVi: 'Phòng Thử Chiến Đấu Online',
    nameEn: 'Test Battle Sync',
    descVi: 'Phòng kiểm thử thời gian thực 2–16 người: đồng bộ vị trí, xoay hướng, đòn đánh, né đòn & tụt HP.',
    maxPlayers: 16,
    pvpEnabled: true,
    hasBoss: false,
    minPlayersToStart: 1,
  },
  {
    id: 'boss_coop',
    nameVi: 'Săn Boss Co-op (Server Boss HP)',
    nameEn: 'Boss Co-op Raid',
    descVi: 'Tổ đội 1–8 người cùng hạ Tam Đầu Hỏa Long. Máu Boss, 3 Phase & kỹ năng do Server điều phối 100%.',
    maxPlayers: 8,
    pvpEnabled: false,
    hasBoss: true,
    minPlayersToStart: 1,
  },
  {
    id: 'arena_pvp',
    nameVi: 'Đấu Trường PvP (Team A vs Team B)',
    nameEn: 'Arena PvP',
    descVi: 'Thi đấu đối kháng công bằng 1v1 hoặc 5v5. Không Pay-to-Win, lưu thắng/thua & điểm xếp hạng.',
    maxPlayers: 10,
    pvpEnabled: true,
    hasBoss: false,
    minPlayersToStart: 2,
  },
];

export interface RoomBossState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  dead: boolean;
  respawnInSec: number;
  targetPlayerId: string | null;
  lastAction: string;
  lastActionAt: number;
  nextSkillAt: number;
  telegraph: {
    active: boolean;
    kind: 'meteor_ring' | 'fire_breath' | 'cataclysm';
    x: number;
    z: number;
    radius: number;
    detonateAt: number;
  } | null;
}

export interface RoomPlayerState {
  id: string;
  uid: string | null;
  handle: string;
  displayName: string;
  characterId: string;
  weaponStyle: string;
  team: 'teamA' | 'teamB';
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  dead: boolean;
  respawnAt: number;
  animState: string;
  kills: number;
  deaths: number;
  damageDealt: number;
  iFramesUntil: number;
  lastBasicAttackAt: number;
  lastSkillAt: Record<number, number>;
  lastInputSeq: number;
  lastInputAt: number;
  antiCheatFlags: number;
  connected: boolean;
  reconnectDeadline: number;
  reconnectToken: string;
  joinedAt: number;
}

export interface BattleRoom {
  id: string;
  code: string;
  name: string;
  mode: MultiplayerRoomMode;
  shardId: ServerShardId;
  mapId: string;
  isPrivate: boolean;
  persistent: boolean;
  maxPlayers: number;
  createdAt: number;
  lastActiveAt: number;
  roundNumber: number;
  roundEndsAt: number | null;
  teamAKills: number;
  teamBKills: number;
  players: Map<string, RoomPlayerState>;
  boss: RoomBossState | null;
  damageByPlayer: Map<string, number>;
}

export interface PersistedMatchRecord {
  id: string;
  roomId: string;
  mode: MultiplayerRoomMode;
  shardId: ServerShardId;
  summary: string;
  winnerTeam: 'teamA' | 'teamB' | 'coop_victory' | 'draw';
  participants: Array<{
    uid: string | null;
    handle: string;
    team: 'teamA' | 'teamB';
    kills: number;
    deaths: number;
    damageDealt: number;
  }>;
  durationSec: number;
  endedAt: number;
}

export interface MultiplayerLiveStats {
  ccu: number;
  activeRooms: number;
  totalRooms: number;
  avgTickMs: number;
  maxTickMs: number;
  ticksTotal: number;
  matchesRecorded: number;
  uptimeSec: number;
}

export interface MultiplayerMatchRewardHookPayload {
  uid: string;
  handle: string;
  mode: MultiplayerRoomMode;
  won: boolean;
  kills: number;
  bossKilled: number;
  coinsReward: number;
  battlePassXp: number;
}

interface WsClientMeta {
  ws: WebSocket;
  clientId: string;
  uid: string | null;
  handle: string;
  displayName: string;
  characterId: string;
  weaponStyle: string;
  roomId: string | null;
  playerId: string | null;
  connectedAt: number;
  lastMsgAt: number;
}

const INTEREST_RADIUS_M = 195;
const MAX_PEER_BROADCAST = 28;
const TICK_INTERVAL_MS = 50; // 20 Hz server authoritative tick
const RECONNECT_GRACE_MS = 20_000;

function sanitizeShort(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
}

function genInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

function createRoomBoss(mode: MultiplayerRoomMode): RoomBossState | null {
  if (mode !== 'boss_coop' && mode !== 'public_realm') return null;
  const maxHp = mode === 'boss_coop' ? 18000 : 12000;
  return {
    id: `srv_boss_${mode}`,
    name: mode === 'boss_coop' ? 'Tam Đầu Hỏa Long Titan' : 'Hắc Long Tuần Tra',
    x: 0,
    y: 0,
    z: -48,
    yaw: 0,
    hp: maxHp,
    maxHp,
    phase: 1,
    dead: false,
    respawnInSec: 0,
    targetPlayerId: null,
    lastAction: 'Xuất Hiện Chiến Trường',
    lastActionAt: Date.now(),
    nextSkillAt: Date.now() + 4500,
    telegraph: null,
  };
}

export function registerMultiplayerServer(
  app: Express,
  httpServer: http.Server,
  baseDir: string,
  portal: PortalBridgeHandle,
  onMatchReward?: (payload: MultiplayerMatchRewardHookPayload) => void,
) {
  const startedAt = Date.now();
  const dataDir = path.resolve(baseDir, '.portal_data');
  const matchesFile = path.join(dataDir, 'multiplayer_matches.json');
  fs.mkdirSync(dataDir, { recursive: true });

  let matchHistory: PersistedMatchRecord[] = [];
  try {
    if (fs.existsSync(matchesFile)) {
      const parsed = JSON.parse(fs.readFileSync(matchesFile, 'utf8'));
      if (Array.isArray(parsed)) matchHistory = parsed.slice(0, 120);
    }
  } catch {
    matchHistory = [];
  }

  let matchSaveTimer: ReturnType<typeof setTimeout> | null = null;
  const persistMatches = () => {
    if (matchSaveTimer) clearTimeout(matchSaveTimer);
    matchSaveTimer = setTimeout(() => {
      matchSaveTimer = null;
      const tmp = path.join(dataDir, `multiplayer_matches.${process.pid}.tmp`);
      fs.promises
        .writeFile(tmp, JSON.stringify(matchHistory.slice(0, 120), null, 2), 'utf8')
        .then(() => fs.promises.rename(tmp, matchesFile))
        .catch(() => undefined);
    }, 120);
  };

  const rooms = new Map<string, BattleRoom>();
  const wsClients = new Map<WebSocket, WsClientMeta>();
  const tickStats = {
    ticksTotal: 0,
    accumMs: 0,
    avgTickMs: 0.4,
    maxTickMs: 1.2,
  };

  const seedDefaultRoom = (
    id: string,
    code: string,
    name: string,
    mode: MultiplayerRoomMode,
    shardId: ServerShardId,
    maxPlayers: number,
  ) => {
    rooms.set(id, {
      id,
      code,
      name,
      mode,
      shardId,
      mapId: mode === 'boss_coop' ? 'dragon_citadel' : mode === 'arena_pvp' ? 'celestial_arena' : 'celestial_plains',
      isPrivate: false,
      persistent: true,
      maxPlayers,
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
      roundNumber: 1,
      roundEndsAt: mode === 'arena_pvp' ? Date.now() + 180_000 : null,
      teamAKills: 0,
      teamBKills: 0,
      players: new Map(),
      boss: createRoomBoss(mode),
      damageByPlayer: new Map(),
    });
  };

  seedDefaultRoom('room_public_s1', 'PUBVN1', 'Thế Giới Mở Châu Á S1', 'public_realm', 'asia-vn-s1', 16);
  seedDefaultRoom('room_test_sync', 'TEST01', 'Phòng Thử Chiến Đấu Online', 'test_battle', 'asia-vn-s1', 16);
  seedDefaultRoom('room_boss_raid', 'BOSS01', 'Săn Tam Đầu Hỏa Long (Co-op)', 'boss_coop', 'asia-vn-s1', 8);
  seedDefaultRoom('room_arena_pvp', 'PVP001', 'Đấu Trường PK Tỷ Thí 5v5', 'arena_pvp', 'asia-vn-s1', 10);

  const sendWs = (ws: WebSocket, payload: Record<string, unknown>) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastRoom = (room: BattleRoom, payload: Record<string, unknown>, excludeClientId?: string) => {
    const serialized = JSON.stringify(payload);
    for (const meta of wsClients.values()) {
      if (meta.roomId === room.id && meta.clientId !== excludeClientId && meta.ws.readyState === WebSocket.OPEN) {
        meta.ws.send(serialized);
      }
    }
  };

  const serializeRoomSummary = (r: BattleRoom) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    mode: r.mode,
    shardId: r.shardId,
    mapId: r.mapId,
    isPrivate: r.isPrivate,
    maxPlayers: r.maxPlayers,
    playerCount: r.players.size,
    connectedCount: Array.from(r.players.values()).filter((p) => p.connected).length,
    bossHpPct: r.boss ? Math.round((r.boss.hp / Math.max(1, r.boss.maxHp)) * 100) : null,
    roundNumber: r.roundNumber,
    teamAKills: r.teamAKills,
    teamBKills: r.teamBKills,
    createdAt: r.createdAt,
  });

  const finalizeMatchRecord = (
    room: BattleRoom,
    winnerTeam: PersistedMatchRecord['winnerTeam'],
    summary: string,
    bossKilledCount = 0,
  ) => {
    const participants = Array.from(room.players.values()).map((p) => ({
      uid: p.uid,
      handle: p.handle,
      team: p.team,
      kills: p.kills,
      deaths: p.deaths,
      damageDealt: Math.round(p.damageDealt),
    }));

    const rec: PersistedMatchRecord = {
      id: `match_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      roomId: room.id,
      mode: room.mode,
      shardId: room.shardId,
      summary,
      winnerTeam,
      participants,
      durationSec: Math.max(5, Math.round((Date.now() - room.createdAt) / 1000)),
      endedAt: Date.now(),
    };
    matchHistory.unshift(rec);
    if (matchHistory.length > 120) matchHistory = matchHistory.slice(0, 120);
    persistMatches();

    for (const p of room.players.values()) {
      if (!p.uid) continue;
      const won =
        winnerTeam === 'coop_victory' ||
        (winnerTeam !== 'draw' && winnerTeam === p.team);
      const coinsReward = bossKilledCount > 0 ? 180 : won ? 140 : 60;
      const bpXp = bossKilledCount > 0 ? 120 : won ? 100 : 45;
      portal.recordServerMatchOutcome(p.uid, {
        bossKilled: bossKilledCount,
        monstersKilled: p.kills,
        scenarioCompleted: won ? 1 : 0,
        loyaltyPoints: won ? 25 : 10,
      });
      onMatchReward?.({
        uid: p.uid,
        handle: p.handle,
        mode: room.mode,
        won,
        kills: p.kills,
        bossKilled: bossKilledCount,
        coinsReward,
        battlePassXp: bpXp,
      });
    }

    broadcastRoom(room, {
      type: 'match_result',
      record: rec,
    });
  };

  const leaveCurrentRoom = (meta: WsClientMeta, reason: 'explicit' | 'disconnect') => {
    if (!meta.roomId || !meta.playerId) return;
    const room = rooms.get(meta.roomId);
    if (!room) {
      meta.roomId = null;
      meta.playerId = null;
      return;
    }
    const p = room.players.get(meta.playerId);
    if (p) {
      if (reason === 'explicit') {
        room.players.delete(meta.playerId);
        broadcastRoom(room, {
          type: 'system_notice',
          text: `${p.displayName} (@${p.handle}) đã rời phòng.`,
        });
      } else {
        p.connected = false;
        p.reconnectDeadline = Date.now() + RECONNECT_GRACE_MS;
        broadcastRoom(room, {
          type: 'player_disconnected',
          playerId: p.id,
          handle: p.handle,
          graceSec: Math.round(RECONNECT_GRACE_MS / 1000),
        });
      }
    }
    meta.roomId = null;
    meta.playerId = null;
  };

  const joinRoomForClient = (
    meta: WsClientMeta,
    opts: {
      roomId?: string;
      code?: string;
      mode?: MultiplayerRoomMode;
      team?: 'teamA' | 'teamB';
      reconnectToken?: string;
    },
  ) => {
    // Support seamless Auto-Reconnect via reconnectToken
    if (opts.reconnectToken) {
      for (const room of rooms.values()) {
        for (const p of room.players.values()) {
          if (p.reconnectToken === opts.reconnectToken && Date.now() <= p.reconnectDeadline) {
            leaveCurrentRoom(meta, 'explicit');
            p.connected = true;
            p.reconnectDeadline = 0;
            meta.roomId = room.id;
            meta.playerId = p.id;
            room.lastActiveAt = Date.now();
            sendWs(meta.ws, {
              type: 'joined_room',
              reconnected: true,
              room: serializeRoomSummary(room),
              selfPlayer: {
                id: p.id,
                team: p.team,
                reconnectToken: p.reconnectToken,
                hp: p.hp,
                maxHp: p.maxHp,
              },
            });
            broadcastRoom(
              room,
              {
                type: 'player_reconnected',
                playerId: p.id,
                handle: p.handle,
              },
              meta.clientId,
            );
            return;
          }
        }
      }
    }

    let targetRoom: BattleRoom | undefined;
    if (opts.roomId) targetRoom = rooms.get(opts.roomId);
    if (!targetRoom && opts.code) {
      const upper = opts.code.trim().toUpperCase();
      targetRoom = Array.from(rooms.values()).find((r) => r.code === upper);
    }
    if (!targetRoom && opts.mode) {
      targetRoom = Array.from(rooms.values()).find(
        (r) => r.mode === opts.mode && !r.isPrivate && r.players.size < r.maxPlayers,
      );
    }
    if (!targetRoom) {
      sendWs(meta.ws, { type: 'error', message: 'Không tìm thấy phòng chơi phù hợp hoặc mã mời không đúng.' });
      return;
    }
    if (targetRoom.players.size >= targetRoom.maxPlayers) {
      // Allow same uid reconnect even if room full
      const existingByUid = meta.uid
        ? Array.from(targetRoom.players.values()).find((p) => p.uid === meta.uid && !p.connected)
        : undefined;
      if (!existingByUid) {
        sendWs(meta.ws, { type: 'error', message: 'Phòng đã đầy. Vui lòng chọn phòng khác hoặc tạo phòng mới.' });
        return;
      }
    }

    leaveCurrentRoom(meta, 'explicit');

    // Check if uid already has disconnected slot in this room
    const existingSlot = meta.uid
      ? Array.from(targetRoom.players.values()).find((p) => p.uid === meta.uid)
      : undefined;

    if (existingSlot) {
      existingSlot.connected = true;
      existingSlot.reconnectDeadline = 0;
      existingSlot.characterId = meta.characterId;
      existingSlot.weaponStyle = meta.weaponStyle;
      meta.roomId = targetRoom.id;
      meta.playerId = existingSlot.id;
      targetRoom.lastActiveAt = Date.now();
      sendWs(meta.ws, {
        type: 'joined_room',
        reconnected: true,
        room: serializeRoomSummary(targetRoom),
        selfPlayer: {
          id: existingSlot.id,
          team: existingSlot.team,
          reconnectToken: existingSlot.reconnectToken,
          hp: existingSlot.hp,
          maxHp: existingSlot.maxHp,
        },
      });
      return;
    }

    let teamA = 0;
    let teamB = 0;
    for (const p of targetRoom.players.values()) {
      if (p.team === 'teamA') teamA += 1;
      else teamB += 1;
    }
    let assignedTeam: 'teamA' | 'teamB' = 'teamA';
    if (targetRoom.mode === 'arena_pvp' || targetRoom.mode === 'test_battle' || targetRoom.mode === 'private_room') {
      if (opts.team === 'teamA' || opts.team === 'teamB') {
        assignedTeam = opts.team;
      } else {
        assignedTeam = teamA <= teamB ? 'teamA' : 'teamB';
      }
    }

    const spawnAngle = Math.random() * Math.PI * 2;
    const spawnDist = targetRoom.mode === 'boss_coop' ? 28 : 18 + Math.random() * 14;
    const spawnX = assignedTeam === 'teamA' ? -18 + Math.cos(spawnAngle) * 8 : 18 + Math.cos(spawnAngle) * 8;
    const spawnZ = targetRoom.mode === 'boss_coop' ? 26 : Math.sin(spawnAngle) * spawnDist * 0.4;

    const playerId = `pl_${crypto.randomBytes(4).toString('hex')}`;
    const reconnectToken = crypto.randomBytes(12).toString('hex');
    const maxHp = 1800;

    const slot: RoomPlayerState = {
      id: playerId,
      uid: meta.uid,
      handle: meta.handle,
      displayName: meta.displayName,
      characterId: meta.characterId,
      weaponStyle: meta.weaponStyle,
      team: assignedTeam,
      x: spawnX,
      y: 0,
      z: spawnZ,
      yaw: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      hp: maxHp,
      maxHp,
      mp: 400,
      maxMp: 400,
      dead: false,
      respawnAt: 0,
      animState: 'idle',
      kills: 0,
      deaths: 0,
      damageDealt: 0,
      iFramesUntil: Date.now() + 2000,
      lastBasicAttackAt: 0,
      lastSkillAt: {},
      lastInputSeq: 0,
      lastInputAt: Date.now(),
      antiCheatFlags: 0,
      connected: true,
      reconnectDeadline: 0,
      reconnectToken,
      joinedAt: Date.now(),
    };

    targetRoom.players.set(playerId, slot);
    targetRoom.lastActiveAt = Date.now();
    meta.roomId = targetRoom.id;
    meta.playerId = playerId;

    sendWs(meta.ws, {
      type: 'joined_room',
      reconnected: false,
      room: serializeRoomSummary(targetRoom),
      selfPlayer: {
        id: slot.id,
        team: slot.team,
        reconnectToken: slot.reconnectToken,
        hp: slot.hp,
        maxHp: slot.maxHp,
        x: slot.x,
        z: slot.z,
      },
    });
    broadcastRoom(
      targetRoom,
      {
        type: 'system_notice',
        text: `${slot.displayName} (@${slot.handle}) [${slot.team === 'teamA' ? 'Phe Lam' : 'Phe Đỏ'}] đã tham chiến!`,
      },
      meta.clientId,
    );
  };

  // --- WEBSOCKET SERVER (/ws/battle) ---
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });

  httpServer.on('upgrade', (req, socket, head) => {
    const rawUrl = req.url || '';
    let pathname = '';
    try {
      const parsed = new URL(rawUrl, 'http://localhost');
      pathname = parsed.pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname !== '/ws/battle') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws, req) => {
    let tokenParam = '';
    try {
      const parsed = new URL(req.url || '', 'http://localhost');
      tokenParam = parsed.searchParams.get('token') || '';
    } catch {
      tokenParam = '';
    }
    const authUser = portal.resolveUserByToken(tokenParam);
    const clientId = `ws_${crypto.randomBytes(4).toString('hex')}`;
    const guestTag = clientId.slice(-4).toUpperCase();

    const meta: WsClientMeta = {
      ws,
      clientId,
      uid: authUser ? authUser.uid : null,
      handle: authUser ? authUser.handle : `Guest_${guestTag}`,
      displayName: authUser ? authUser.displayName : `Chiến Binh ${guestTag}`,
      characterId: authUser?.showcaseHeroes?.[0] || 'hero_01',
      weaponStyle: 'sword',
      roomId: null,
      playerId: null,
      connectedAt: Date.now(),
      lastMsgAt: Date.now(),
    };
    wsClients.set(ws, meta);

    sendWs(ws, {
      type: 'welcome',
      clientId,
      authenticated: Boolean(authUser),
      handle: meta.handle,
      displayName: meta.displayName,
      tickHz: 20,
      interestRadiusM: INTEREST_RADIUS_M,
      reconnectGraceSec: Math.round(RECONNECT_GRACE_MS / 1000),
    });

    ws.on('message', (rawData) => {
      meta.lastMsgAt = Date.now();
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString('utf8')) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      const type = String(msg.type || '');

      if (type === 'ping') {
        sendWs(ws, { type: 'pong', clientTs: Number(msg.clientTs) || 0, serverTs: Date.now() });
        return;
      }

      if (type === 'auth') {
        const token = typeof msg.token === 'string' ? msg.token : '';
        const u = portal.resolveUserByToken(token);
        if (u) {
          meta.uid = u.uid;
          meta.handle = u.handle;
          meta.displayName = u.displayName;
        }
        if (typeof msg.characterId === 'string') meta.characterId = sanitizeShort(msg.characterId, 32) || meta.characterId;
        if (typeof msg.weaponStyle === 'string') meta.weaponStyle = sanitizeShort(msg.weaponStyle, 24) || meta.weaponStyle;
        sendWs(ws, {
          type: 'auth_ok',
          authenticated: Boolean(meta.uid),
          handle: meta.handle,
          displayName: meta.displayName,
        });
        return;
      }

      if (type === 'join_room') {
        if (typeof msg.characterId === 'string') meta.characterId = sanitizeShort(msg.characterId, 32) || meta.characterId;
        if (typeof msg.weaponStyle === 'string') meta.weaponStyle = sanitizeShort(msg.weaponStyle, 24) || meta.weaponStyle;
        joinRoomForClient(meta, {
          roomId: typeof msg.roomId === 'string' ? msg.roomId : undefined,
          code: typeof msg.code === 'string' ? msg.code : undefined,
          mode: typeof msg.mode === 'string' ? (msg.mode as MultiplayerRoomMode) : undefined,
          team: msg.team === 'teamA' || msg.team === 'teamB' ? msg.team : undefined,
          reconnectToken: typeof msg.reconnectToken === 'string' ? msg.reconnectToken : undefined,
        });
        return;
      }

      if (type === 'leave_room') {
        leaveCurrentRoom(meta, 'explicit');
        sendWs(ws, { type: 'left_room' });
        return;
      }

      if (!meta.roomId || !meta.playerId) return;
      const room = rooms.get(meta.roomId);
      const player = room?.players.get(meta.playerId);
      if (!room || !player) return;

      if (type === 'chat_room') {
        const text = sanitizeShort(msg.text, 180);
        if (!text) return;
        broadcastRoom(room, {
          type: 'room_chat',
          id: `rc_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          handle: player.handle,
          displayName: player.displayName,
          team: player.team,
          text,
          at: Date.now(),
        });
        return;
      }

      if (type === 'input' && !player.dead) {
        const now = Date.now();
        const nx = Number(msg.x);
        const ny = Number(msg.y);
        const nz = Number(msg.z);
        const nyaw = Number(msg.yaw);
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) return;

        // Anti-cheat: speed-cap bounding against elapsed dt
        const dtSec = Math.max(0.03, Math.min(0.6, (now - player.lastInputAt) / 1000));
        const dx = nx - player.x;
        const dz = nz - player.z;
        const dist = Math.hypot(dx, dz);
        const maxAllowedDist = 115 * dtSec + 8.5; // allows supersprint/flight bursts cleanly
        if (dist > maxAllowedDist) {
          const scale = maxAllowedDist / dist;
          player.x += dx * scale;
          player.z += dz * scale;
          player.antiCheatFlags += 1;
        } else {
          player.x = Math.max(-540, Math.min(540, nx));
          player.z = Math.max(-540, Math.min(540, nz));
        }
        player.y = Math.max(-25, Math.min(260, ny));
        if (Number.isFinite(nyaw)) player.yaw = nyaw;
        player.vx = Number.isFinite(Number(msg.vx)) ? Number(msg.vx) : 0;
        player.vy = Number.isFinite(Number(msg.vy)) ? Number(msg.vy) : 0;
        player.vz = Number.isFinite(Number(msg.vz)) ? Number(msg.vz) : 0;
        player.animState = sanitizeShort(msg.animState, 24) || 'idle';
        if (typeof msg.characterId === 'string') player.characterId = sanitizeShort(msg.characterId, 32) || player.characterId;
        if (typeof msg.weaponStyle === 'string') player.weaponStyle = sanitizeShort(msg.weaponStyle, 24) || player.weaponStyle;
        player.lastInputSeq = Math.max(player.lastInputSeq, Number(msg.seq) || 0);
        player.lastInputAt = now;
        room.lastActiveAt = now;
        return;
      }

      if (type === 'dodge' && !player.dead) {
        const now = Date.now();
        if (now < player.iFramesUntil + 250) return;
        player.iFramesUntil = now + 520;
        player.animState = 'dodge';
        broadcastRoom(room, {
          type: 'combat_event',
          kind: 'dodge',
          actorId: player.id,
          actorName: player.displayName,
          x: player.x,
          y: player.y,
          z: player.z,
        });
        return;
      }

      if (type === 'respawn' && player.dead) {
        const now = Date.now();
        if (now >= player.respawnAt) {
          player.dead = false;
          player.hp = player.maxHp;
          player.mp = player.maxMp;
          player.iFramesUntil = now + 2000;
          player.x = player.team === 'teamA' ? -20 : 20;
          player.z = (Math.random() - 0.5) * 14;
        }
        return;
      }

      if (type === 'attack' && !player.dead) {
        const now = Date.now();
        const skillSlot = Math.max(0, Math.min(4, Math.round(Number(msg.slot) || 0)));
        const cooldownMs = skillSlot === 0 ? 240 : skillSlot === 4 ? 5500 : 2100;
        const lastUsed = skillSlot === 0 ? player.lastBasicAttackAt : (player.lastSkillAt[skillSlot] || 0);
        if (now - lastUsed < cooldownMs) {
          return;
        }
        if (skillSlot === 0) player.lastBasicAttackAt = now;
        else player.lastSkillAt[skillSlot] = now;

        const basePower = skillSlot === 0 ? 135 : skillSlot === 4 ? 420 : 240;
        const maxRange = skillSlot === 0 ? 8.5 : skillSlot === 4 ? 22 : 14;
        const isCrit = Math.random() < 0.24;
        const dmgAmount = Math.round(basePower * (isCrit ? 1.55 : 1.0));
        const spec = MULTIPLAYER_MODE_SPECS.find((m) => m.id === room.mode);
        const pvpAllowed = Boolean(spec?.pvpEnabled);
        const requestedTargetId = typeof msg.targetId === 'string' ? msg.targetId : '';

        let hitSomething = false;

        // 1. Check Boss hit (server authoritative)
        if (room.boss && !room.boss.dead && (requestedTargetId === room.boss.id || !requestedTargetId)) {
          const b = room.boss;
          const distBoss = Math.hypot(b.x - player.x, b.z - player.z);
          if (distBoss <= maxRange + 8.5) {
            hitSomething = true;
            b.hp = Math.max(0, b.hp - dmgAmount);
            b.targetPlayerId = player.id;
            player.damageDealt += dmgAmount;
            room.damageByPlayer.set(player.id, (room.damageByPlayer.get(player.id) || 0) + dmgAmount);

            const hpPct = (b.hp / Math.max(1, b.maxHp)) * 100;
            const prevPhase = b.phase;
            if (hpPct <= 30) b.phase = 3;
            else if (hpPct <= 65) b.phase = 2;
            if (b.phase !== prevPhase) {
              broadcastRoom(room, {
                type: 'system_notice',
                text: `${b.name} bước vào PHASE ${b.phase}! Hãy né đòn AoE cảnh báo đỏ!`,
              });
            }

            broadcastRoom(room, {
              type: 'combat_event',
              kind: 'damage',
              actorId: player.id,
              targetId: b.id,
              targetName: b.name,
              amount: dmgAmount,
              isCrit,
              slot: skillSlot,
              x: b.x,
              y: b.y + 4,
              z: b.z,
            });

            if (b.hp <= 0) {
              b.dead = true;
              b.respawnInSec = 15;
              b.telegraph = null;
              player.kills += 1;
              finalizeMatchRecord(
                room,
                'coop_victory',
                `Tổ đội đã hạ gục ${b.name}! Đòn kết liễu bởi @${player.handle}`,
                1,
              );
            }
          }
        }

        // 2. Check PvP target hits (range + i-frame validated)
        if (pvpAllowed && !hitSomething) {
          let bestTarget: RoomPlayerState | null = null;
          let bestDist = maxRange + 2.5;
          for (const other of room.players.values()) {
            if (other.id === player.id || other.dead) continue;
            if (room.mode === 'arena_pvp' && other.team === player.team) continue;
            if (requestedTargetId && other.id !== requestedTargetId) continue;
            const d = Math.hypot(other.x - player.x, other.z - player.z);
            if (d <= bestDist) {
              bestDist = d;
              bestTarget = other;
            }
          }

          if (bestTarget) {
            hitSomething = true;
            if (now < bestTarget.iFramesUntil) {
              broadcastRoom(room, {
                type: 'combat_event',
                kind: 'dodged',
                actorId: player.id,
                targetId: bestTarget.id,
                x: bestTarget.x,
                y: bestTarget.y + 1.8,
                z: bestTarget.z,
              });
            } else {
              bestTarget.hp = Math.max(0, bestTarget.hp - dmgAmount);
              player.damageDealt += dmgAmount;
              broadcastRoom(room, {
                type: 'combat_event',
                kind: 'damage',
                actorId: player.id,
                targetId: bestTarget.id,
                targetName: bestTarget.displayName,
                amount: dmgAmount,
                isCrit,
                slot: skillSlot,
                x: bestTarget.x,
                y: bestTarget.y + 1.8,
                z: bestTarget.z,
              });

              if (bestTarget.hp <= 0) {
                bestTarget.dead = true;
                bestTarget.deaths += 1;
                bestTarget.respawnAt = now + 4000;
                player.kills += 1;
                if (player.team === 'teamA') room.teamAKills += 1;
                else room.teamBKills += 1;

                broadcastRoom(room, {
                  type: 'combat_event',
                  kind: 'kill',
                  actorId: player.id,
                  actorName: player.displayName,
                  targetId: bestTarget.id,
                  targetName: bestTarget.displayName,
                  x: bestTarget.x,
                  y: bestTarget.y + 2,
                  z: bestTarget.z,
                });

                if (room.mode === 'arena_pvp' && (room.teamAKills >= 5 || room.teamBKills >= 5)) {
                  const winTeam = room.teamAKills >= 5 ? 'teamA' : 'teamB';
                  finalizeMatchRecord(
                    room,
                    winTeam,
                    `Arena PvP Vòng #${room.roundNumber}: ${winTeam === 'teamA' ? 'Phe Lam' : 'Phe Đỏ'} thắng ${room.teamAKills}-${room.teamBKills}!`,
                    0,
                  );
                  room.roundNumber += 1;
                  room.teamAKills = 0;
                  room.teamBKills = 0;
                  room.roundEndsAt = now + 180_000;
                  for (const rp of room.players.values()) {
                    rp.dead = false;
                    rp.hp = rp.maxHp;
                    rp.iFramesUntil = now + 2000;
                  }
                }
              }
            }
          }
        }

        if (!hitSomething) {
          broadcastRoom(room, {
            type: 'combat_event',
            kind: 'swing',
            actorId: player.id,
            slot: skillSlot,
            x: player.x,
            y: player.y + 1.4,
            z: player.z,
          });
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(meta, 'disconnect');
      wsClients.delete(ws);
    });
  });

  // --- 20Hz SERVER AUTHORITATIVE SIMULATION LOOP ---
  setInterval(() => {
    const t0 = performance.now();
    const now = Date.now();

    for (const [roomId, room] of rooms.entries()) {
      // Expire disconnected player slots after 20s grace window
      for (const [pid, p] of room.players.entries()) {
        if (!p.connected && p.reconnectDeadline > 0 && now > p.reconnectDeadline) {
          room.players.delete(pid);
          broadcastRoom(room, {
            type: 'system_notice',
            text: `${p.displayName} đã hết thời gian kết nối lại (20s).`,
          });
        }
        if (p.dead && p.respawnAt > 0 && now >= p.respawnAt) {
          p.dead = false;
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          p.iFramesUntil = now + 2000;
        }
      }

      // Clean non-persistent empty rooms after 15 mins idle
      if (!room.persistent && room.players.size === 0 && now - room.lastActiveAt > 15 * 60_000) {
        rooms.delete(roomId);
        continue;
      }

      // Step Server-Authoritative Boss
      if (room.boss) {
        const b = room.boss;
        if (b.dead) {
          b.respawnInSec = Math.max(0, b.respawnInSec - TICK_INTERVAL_MS / 1000);
          if (b.respawnInSec <= 0) {
            b.dead = false;
            b.hp = b.maxHp;
            b.phase = 1;
            b.x = 0;
            b.z = -48;
            b.telegraph = null;
            b.lastAction = 'Hồi Sinh Toàn Lực';
            room.damageByPlayer.clear();
            broadcastRoom(room, {
              type: 'system_notice',
              text: `${b.name} đã tái sinh! Chuẩn bị nghênh chiến!`,
            });
          }
        } else if (room.players.size > 0) {
          // Pick nearest living connected player
          let target: RoomPlayerState | null = null;
          let minD = 9999;
          for (const p of room.players.values()) {
            if (p.dead || !p.connected) continue;
            const d = Math.hypot(p.x - b.x, p.z - b.z);
            if (d < minD) {
              minD = d;
              target = p;
            }
          }
          if (target) {
            b.targetPlayerId = target.id;
            const dx = target.x - b.x;
            const dz = target.z - b.z;
            b.yaw = Math.atan2(dx, dz);
            const moveSpd = b.phase === 3 ? 11.5 : b.phase === 2 ? 9.0 : 6.8;
            if (minD > 8.5) {
              const step = moveSpd * (TICK_INTERVAL_MS / 1000);
              b.x += (dx / minD) * step;
              b.z += (dz / minD) * step;
            }

            if (b.telegraph && b.telegraph.active && now >= b.telegraph.detonateAt) {
              const tg = b.telegraph;
              b.telegraph = null;
              const skillDmg = b.phase === 3 ? 420 : b.phase === 2 ? 310 : 220;
              for (const p of room.players.values()) {
                if (p.dead || now < p.iFramesUntil) continue;
                const d = Math.hypot(p.x - tg.x, p.z - tg.z);
                if (d <= tg.radius) {
                  p.hp = Math.max(0, p.hp - skillDmg);
                  broadcastRoom(room, {
                    type: 'combat_event',
                    kind: 'boss_hit',
                    actorId: b.id,
                    targetId: p.id,
                    amount: skillDmg,
                    x: p.x,
                    y: p.y + 1.5,
                    z: p.z,
                  });
                  if (p.hp <= 0) {
                    p.dead = true;
                    p.deaths += 1;
                    p.respawnAt = now + 4500;
                  }
                }
              }
            } else if (!b.telegraph && now >= b.nextSkillAt) {
              const kind = b.phase === 3 ? 'cataclysm' : b.phase === 2 ? 'meteor_ring' : 'fire_breath';
              const radius = b.phase === 3 ? 16 : b.phase === 2 ? 12.5 : 9.5;
              b.telegraph = {
                active: true,
                kind,
                x: target.x,
                z: target.z,
                radius,
                detonateAt: now + 1150,
              };
              b.lastAction =
                kind === 'cataclysm' ? 'Hỏa Ngục Hủy Diệt' : kind === 'meteor_ring' ? 'Vòng Thiên Thạch' : 'Long Hỏa Phun Trào';
              b.lastActionAt = now;
              b.nextSkillAt = now + (b.phase === 3 ? 3400 : 4800);
            }
          }
        }
      }

      if (room.players.size === 0) continue;

      // Broadcast per-player Spatial Interest Management filtered snapshot
      const allPlayers = Array.from(room.players.values());
      for (const meta of wsClients.values()) {
        if (meta.roomId !== room.id || !meta.playerId || meta.ws.readyState !== WebSocket.OPEN) continue;
        const viewer = room.players.get(meta.playerId);
        if (!viewer) continue;

        const visiblePlayers = allPlayers
          .map((p) => ({
            p,
            distSq: (p.x - viewer.x) ** 2 + (p.z - viewer.z) ** 2,
          }))
          .filter((item) => item.p.id === viewer.id || item.distSq <= INTEREST_RADIUS_M * INTEREST_RADIUS_M)
          .sort((a, b) => a.distSq - b.distSq)
          .slice(0, MAX_PEER_BROADCAST)
          .map(({ p }) => ({
            id: p.id,
            handle: p.handle,
            displayName: p.displayName,
            characterId: p.characterId,
            weaponStyle: p.weaponStyle,
            team: p.team,
            x: Math.round(p.x * 100) / 100,
            y: Math.round(p.y * 100) / 100,
            z: Math.round(p.z * 100) / 100,
            yaw: Math.round(p.yaw * 1000) / 1000,
            hp: p.hp,
            maxHp: p.maxHp,
            dead: p.dead,
            animState: p.animState,
            kills: p.kills,
            deaths: p.deaths,
            connected: p.connected,
            lastInputSeq: p.lastInputSeq,
          }));

        sendWs(meta.ws, {
          type: 'state',
          serverTs: now,
          roomId: room.id,
          mode: room.mode,
          teamAKills: room.teamAKills,
          teamBKills: room.teamBKills,
          roundNumber: room.roundNumber,
          interestStats: {
            visibleCount: visiblePlayers.length,
            totalInRoom: allPlayers.length,
            radiusM: INTEREST_RADIUS_M,
          },
          players: visiblePlayers,
          boss: room.boss,
        });
      }
    }

    const elapsedMs = performance.now() - t0;
    tickStats.ticksTotal += 1;
    tickStats.accumMs += elapsedMs;
    if (elapsedMs > tickStats.maxTickMs) tickStats.maxTickMs = Math.round(elapsedMs * 100) / 100;
    if (tickStats.ticksTotal % 20 === 0) {
      tickStats.avgTickMs = Math.round((tickStats.accumMs / 20) * 100) / 100;
      tickStats.accumMs = 0;
    }
  }, TICK_INTERVAL_MS).unref();

  // --- REST API FOR ROOM BROWSER, MATCHMAKING & TELEMETRY ---
  app.get('/api/multiplayer/modes', (_req, res) => {
    res.json({ modes: MULTIPLAYER_MODE_SPECS });
  });

  app.get('/api/multiplayer/rooms', (_req, res) => {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => !r.isPrivate)
      .map(serializeRoomSummary);
    res.json({
      rooms: publicRooms,
      ccu: wsClients.size,
      totalRooms: rooms.size,
    });
  });

  app.post('/api/multiplayer/rooms', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Thiếu xác thực nguồn gốc hợp lệ.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const rawMode = String(body.mode || 'private_room') as MultiplayerRoomMode;
    const spec = MULTIPLAYER_MODE_SPECS.find((m) => m.id === rawMode) || MULTIPLAYER_MODE_SPECS[1];
    const shardId: ServerShardId =
      body.shardId === 'asia-sea-s2' || body.shardId === 'global-s3' ? body.shardId : 'asia-vn-s1';
    const isPrivate = rawMode === 'private_room' ? true : Boolean(body.isPrivate);
    const roomName = sanitizeShort(body.name, 48) || `${spec.nameVi} #${Math.floor(100 + Math.random() * 900)}`;
    const maxPlayers = Math.max(2, Math.min(spec.maxPlayers, Number(body.maxPlayers) || spec.maxPlayers));
    const id = `room_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const code = genInviteCode();

    const room: BattleRoom = {
      id,
      code,
      name: roomName,
      mode: spec.id,
      shardId,
      mapId: spec.id === 'boss_coop' ? 'dragon_citadel' : spec.id === 'arena_pvp' ? 'celestial_arena' : 'celestial_plains',
      isPrivate,
      persistent: false,
      maxPlayers,
      createdAt: Date.now(),
      lastActiveAt: Date.now(),
      roundNumber: 1,
      roundEndsAt: spec.id === 'arena_pvp' ? Date.now() + 180_000 : null,
      teamAKills: 0,
      teamBKills: 0,
      players: new Map(),
      boss: createRoomBoss(spec.id),
      damageByPlayer: new Map(),
    };
    rooms.set(id, room);
    res.status(201).json({ room: serializeRoomSummary(room) });
  });

  app.post('/api/multiplayer/matchmake', (req: Request, res: Response) => {
    if (!portal.verifyCsrf(req)) {
      res.status(403).json({ error: 'Thiếu xác thực nguồn gốc hợp lệ.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const rawMode = String(body.mode || 'public_realm') as MultiplayerRoomMode;
    const spec = MULTIPLAYER_MODE_SPECS.find((m) => m.id === rawMode) || MULTIPLAYER_MODE_SPECS[0];
    const shardId: ServerShardId =
      body.shardId === 'asia-sea-s2' || body.shardId === 'global-s3' ? body.shardId : 'asia-vn-s1';

    let candidate = Array.from(rooms.values())
      .filter((r) => r.mode === spec.id && !r.isPrivate && r.players.size < r.maxPlayers)
      .sort((a, b) => b.players.size - a.players.size)[0];

    if (!candidate) {
      const id = `room_mm_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      candidate = {
        id,
        code: genInviteCode(),
        name: `${spec.nameVi} (Auto)`,
        mode: spec.id,
        shardId,
        mapId: spec.id === 'boss_coop' ? 'dragon_citadel' : 'celestial_plains',
        isPrivate: false,
        persistent: false,
        maxPlayers: spec.maxPlayers,
        createdAt: Date.now(),
        lastActiveAt: Date.now(),
        roundNumber: 1,
        roundEndsAt: spec.id === 'arena_pvp' ? Date.now() + 180_000 : null,
        teamAKills: 0,
        teamBKills: 0,
        players: new Map(),
        boss: createRoomBoss(spec.id),
        damageByPlayer: new Map(),
      };
      rooms.set(id, candidate);
    }

    res.json({ room: serializeRoomSummary(candidate) });
  });

  app.get('/api/multiplayer/matches', (_req, res) => {
    res.json({ matches: matchHistory.slice(0, 30) });
  });

  const getMultiplayerLiveStats = (): MultiplayerLiveStats => ({
    ccu: wsClients.size,
    activeRooms: Array.from(rooms.values()).filter((r) => r.players.size > 0).length,
    totalRooms: rooms.size,
    avgTickMs: tickStats.avgTickMs,
    maxTickMs: tickStats.maxTickMs,
    ticksTotal: tickStats.ticksTotal,
    matchesRecorded: matchHistory.length,
    uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
  });

  app.get('/api/multiplayer/stats', (_req, res) => {
    res.json(getMultiplayerLiveStats());
  });

  return {
    getMultiplayerLiveStats,
  };
}
