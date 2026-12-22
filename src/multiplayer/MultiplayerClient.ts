import { apiRequest, getMemorySessionToken } from '../platform/onlinePortalClient';

export type MultiplayerRoomMode =
  | 'public_realm'
  | 'private_room'
  | 'test_battle'
  | 'boss_coop'
  | 'arena_pvp';

export interface MultiplayerModeSpecView {
  id: MultiplayerRoomMode;
  nameVi: string;
  nameEn: string;
  descVi: string;
  maxPlayers: number;
  pvpEnabled: boolean;
  hasBoss: boolean;
  minPlayersToStart: number;
}

export interface BattleRoomSummary {
  id: string;
  code: string;
  name: string;
  mode: MultiplayerRoomMode;
  shardId: string;
  mapId: string;
  isPrivate: boolean;
  maxPlayers: number;
  playerCount: number;
  connectedCount: number;
  bossHpPct: number | null;
  roundNumber: number;
  teamAKills: number;
  teamBKills: number;
  createdAt: number;
}

export interface RemotePlayerSnapshot {
  id: string;
  handle: string;
  displayName: string;
  characterId: string;
  weaponStyle: string;
  team: 'teamA' | 'teamB';
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  dead: boolean;
  animState: string;
  kills: number;
  deaths: number;
  connected: boolean;
  lastInputSeq: number;
}

export interface RemoteBossSnapshot {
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
  lastAction: string;
  telegraph: {
    active: boolean;
    kind: 'meteor_ring' | 'fire_breath' | 'cataclysm';
    x: number;
    z: number;
    radius: number;
    detonateAt: number;
  } | null;
}

export interface RoomStatePacket {
  serverTs: number;
  roomId: string;
  mode: MultiplayerRoomMode;
  teamAKills: number;
  teamBKills: number;
  roundNumber: number;
  interestStats: {
    visibleCount: number;
    totalInRoom: number;
    radiusM: number;
  };
  players: RemotePlayerSnapshot[];
  boss: RemoteBossSnapshot | null;
}

export interface CombatEventPacket {
  kind: 'damage' | 'dodged' | 'dodge' | 'kill' | 'swing' | 'boss_hit';
  actorId: string;
  actorName?: string;
  targetId?: string;
  targetName?: string;
  amount?: number;
  isCrit?: boolean;
  slot?: number;
  x: number;
  y: number;
  z: number;
}

export interface RoomChatPacket {
  id: string;
  handle: string;
  displayName: string;
  team: 'teamA' | 'teamB';
  text: string;
  at: number;
}

export interface MatchRecordView {
  id: string;
  roomId: string;
  mode: MultiplayerRoomMode;
  summary: string;
  winnerTeam: string;
  endedAt: number;
}

export interface MultiplayerConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
  pingMs: number;
  room: BattleRoomSummary | null;
  selfPlayerId: string | null;
  selfTeam: 'teamA' | 'teamB' | null;
  selfHp: number;
  selfMaxHp: number;
  latestState: RoomStatePacket | null;
  chatLog: RoomChatPacket[];
  notices: string[];
  lastError: string | null;
}

export const MultiplayerRestApi = {
  getModes: () => apiRequest<{ modes: MultiplayerModeSpecView[] }>('/api/multiplayer/modes'),
  getRooms: () => apiRequest<{ rooms: BattleRoomSummary[]; ccu: number; totalRooms: number }>('/api/multiplayer/rooms'),
  createRoom: (payload: { mode: MultiplayerRoomMode; name?: string; shardId?: string; maxPlayers?: number }) =>
    apiRequest<{ room: BattleRoomSummary }>('/api/multiplayer/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  matchmake: (mode: MultiplayerRoomMode, shardId = 'asia-vn-s1') =>
    apiRequest<{ room: BattleRoomSummary }>('/api/multiplayer/matchmake', {
      method: 'POST',
      body: JSON.stringify({ mode, shardId }),
    }),
  getMatches: () => apiRequest<{ matches: MatchRecordView[] }>('/api/multiplayer/matches'),
  getStats: () =>
    apiRequest<{
      ccu: number;
      activeRooms: number;
      totalRooms: number;
      avgTickMs: number;
      maxTickMs: number;
      matchesRecorded: number;
    }>('/api/multiplayer/stats'),
};

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectToken: string | null = null;
  private inputSeq = 0;
  private lastInputSentAt = 0;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private explicitDisconnect = false;

  public state: MultiplayerConnectionState = {
    status: 'disconnected',
    pingMs: 0,
    room: null,
    selfPlayerId: null,
    selfTeam: null,
    selfHp: 1800,
    selfMaxHp: 1800,
    latestState: null,
    chatLog: [],
    notices: [],
    lastError: null,
  };

  private onChange?: (st: MultiplayerConnectionState) => void;
  private onCombatEvent?: (evt: CombatEventPacket) => void;
  private onMatchResult?: (rec: MatchRecordView) => void;

  public setCallbacks(cbs: {
    onChange?: (st: MultiplayerConnectionState) => void;
    onCombatEvent?: (evt: CombatEventPacket) => void;
    onMatchResult?: (rec: MatchRecordView) => void;
  }) {
    this.onChange = cbs.onChange;
    this.onCombatEvent = cbs.onCombatEvent;
    this.onMatchResult = cbs.onMatchResult;
  }

  private emitState() {
    this.onChange?.({ ...this.state });
  }

  private pushNotice(text: string) {
    this.state.notices = [text, ...this.state.notices].slice(0, 12);
    this.emitState();
  }

  public connectAndJoin(opts: {
    roomId?: string;
    code?: string;
    mode?: MultiplayerRoomMode;
    team?: 'teamA' | 'teamB';
    characterId?: string;
    weaponStyle?: string;
    roomPreview?: BattleRoomSummary;
  }) {
    this.explicitDisconnect = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'join_room',
          roomId: opts.roomId,
          code: opts.code,
          mode: opts.mode,
          team: opts.team,
          characterId: opts.characterId,
          weaponStyle: opts.weaponStyle,
        }),
      );
      return;
    }

    this.closeSocketOnly();
    this.state.status = 'connecting';
    this.state.lastError = null;
    if (opts.roomPreview) this.state.room = opts.roomPreview;
    this.emitState();

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const token = getMemorySessionToken() || '';
    const wsUrl = `${proto}//${window.location.host}/ws/battle${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.state.status = 'connected';
      this.state.lastError = null;
      this.emitState();
      ws.send(
        JSON.stringify({
          type: 'join_room',
          roomId: opts.roomId,
          code: opts.code,
          mode: opts.mode,
          team: opts.team,
          characterId: opts.characterId,
          weaponStyle: opts.weaponStyle,
          reconnectToken: this.reconnectToken || undefined,
        }),
      );
      if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'ping', clientTs: performance.now() }));
        }
      }, 2500);
    };

    ws.onmessage = (ev) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      const type = String(msg.type || '');
      if (type === 'pong') {
        const sentAt = Number(msg.clientTs) || 0;
        if (sentAt > 0) {
          this.state.pingMs = Math.max(1, Math.round(performance.now() - sentAt));
          this.emitState();
        }
        return;
      }
      if (type === 'error') {
        this.state.lastError = String(msg.message || 'Lỗi phòng chơi');
        this.pushNotice(`Lỗi: ${this.state.lastError}`);
        return;
      }
      if (type === 'joined_room') {
        const selfP = msg.selfPlayer as { id: string; team: 'teamA' | 'teamB'; reconnectToken: string; hp: number; maxHp: number };
        this.state.room = msg.room as BattleRoomSummary;
        this.state.selfPlayerId = selfP.id;
        this.state.selfTeam = selfP.team;
        this.state.selfHp = selfP.hp;
        this.state.selfMaxHp = selfP.maxHp;
        this.reconnectToken = selfP.reconnectToken;
        this.pushNotice(
          msg.reconnected
            ? `Đã tự động kết nối lại phòng ${this.state.room.name}!`
            : `Đã vào phòng ${this.state.room.name} [Mã: ${this.state.room.code}]`,
        );
        return;
      }
      if (type === 'left_room') {
        this.state.room = null;
        this.state.selfPlayerId = null;
        this.state.latestState = null;
        this.emitState();
        return;
      }
      if (type === 'system_notice') {
        this.pushNotice(String(msg.text || ''));
        return;
      }
      if (type === 'room_chat') {
        this.state.chatLog = [msg as unknown as RoomChatPacket, ...this.state.chatLog].slice(0, 40);
        this.emitState();
        return;
      }
      if (type === 'combat_event') {
        this.onCombatEvent?.(msg as unknown as CombatEventPacket);
        return;
      }
      if (type === 'match_result') {
        const rec = msg.record as MatchRecordView;
        this.pushNotice(`Kết quả trận: ${rec.summary}`);
        this.onMatchResult?.(rec);
        return;
      }
      if (type === 'state') {
        const pkt = msg as unknown as RoomStatePacket;
        this.state.latestState = pkt;
        const me = pkt.players.find((p) => p.id === this.state.selfPlayerId);
        if (me) {
          this.state.selfHp = me.hp;
          this.state.selfMaxHp = me.maxHp;
        }
        this.emitState();
      }
    };

    ws.onclose = () => {
      if (this.pingTimer !== null) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      if (this.explicitDisconnect) {
        this.state.status = 'disconnected';
        this.emitState();
        return;
      }
      if (this.reconnectToken && this.state.room) {
        this.state.status = 'reconnecting';
        this.pushNotice('Mất kết nối tạm thời — Đang tự kết nối lại trong 20s...');
        this.reconnectTimer = window.setTimeout(() => {
          this.connectAndJoin({
            roomId: this.state.room?.id,
            characterId: opts.characterId,
            weaponStyle: opts.weaponStyle,
          });
        }, 1600);
      } else {
        this.state.status = 'disconnected';
        this.emitState();
      }
    };
  }

  public sendPlayerPose(pose: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    vx: number;
    vy: number;
    vz: number;
    animState: string;
    characterId: string;
    weaponStyle: string;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.state.selfPlayerId) return;
    const now = performance.now();
    if (now - this.lastInputSentAt < 48) return; // 20Hz throttle
    this.lastInputSentAt = now;
    this.inputSeq += 1;
    this.ws.send(
      JSON.stringify({
        type: 'input',
        seq: this.inputSeq,
        ...pose,
      }),
    );
  }

  public sendAttack(slot = 0, targetId?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.state.selfPlayerId) return;
    this.ws.send(JSON.stringify({ type: 'attack', slot, targetId }));
  }

  public sendDodge() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.state.selfPlayerId) return;
    this.ws.send(JSON.stringify({ type: 'dodge' }));
  }

  public sendRoomChat(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.state.selfPlayerId) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    this.ws.send(JSON.stringify({ type: 'chat_room', text: trimmed }));
  }

  public leaveAndDisconnect() {
    this.explicitDisconnect = true;
    this.reconnectToken = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_room' }));
    }
    this.closeSocketOnly();
    this.state.status = 'disconnected';
    this.state.room = null;
    this.state.selfPlayerId = null;
    this.state.latestState = null;
    this.emitState();
  }

  private closeSocketOnly() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
  }
}
