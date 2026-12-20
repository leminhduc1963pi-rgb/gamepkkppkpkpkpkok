import * as THREE from 'three';
import { SpeechBubble } from '../types/game';
import { FighterRuntime } from './CombatSystem';

export type BanterTrigger =
  | 'start'
  | 'engage'
  | 'attack'
  | 'skill'
  | 'cast'
  | 'ultimate'
  | 'hit'
  | 'dodge'
  | 'knockback'
  | 'kill'
  | 'berserk'
  | 'victory';

const BANTER_POOLS: Record<BanterTrigger, string[]> = {
  start: [
    'Xuất kích toàn lực, quét sạch chiến trường!',
    'Ai cản đường hôm nay đều phải trả giá!',
    'Chiến thần giáng lâm, chuẩn bị nghênh chiến!',
  ],
  engage: [
    'Đứng lại con chó này!',
    'Mày chạy đâu cho thoát hả con trai?!',
    'Hôm nay tao đập chết mày luôn!',
    'Lại đây solo 1-1 xem thằng nào gục!',
    'Gáy lên đi, lát tao cho tắt điện!',
    'Thằng ranh kia, nhìn đểu bố mày à?!',
  ],
  attack: [
    'Xem chiêu nhanh như chớp đây!',
    'Một đòn phá tan phòng tuyến!',
    'Đỡ nổi đường quyền này không?!',
  ],
  skill: [
    'Nếm mùi tuyệt kỹ siêu nhiên đây!',
    'Nguyên tố cuồng nộ, trút xuống đầu mày!',
    'Không-thời gian nghiền nát tất cả!',
  ],
  cast: [
    'Ăn trọn chiêu này đi con chó!',
    'Tao đấm cho không trượt phát nào!',
    'Bay màu nhé em trai, đừng khóc!',
    'Một chưởng tiễn mày về thành dưỡng sức!',
    'Né được tao gọi bằng sư phụ luôn!',
    'Nếm mùi tuyệt kỹ của bố mày đi!',
  ],
  ultimate: [
    'KHAI MỞ TỐI THƯỢNG! THIÊN ĐỊA SỤP ĐỔ!',
    'TẬN THẾ GIÁNG LÂM, KHÔNG AI CÒN ĐƯỜNG LUI!',
    'TUYỆT KỸ VÔ SONG · HỦY DIỆT TOÀN BỘ!',
  ],
  hit: [
    'Á đù chơi hội đồng à?!',
    'Gãi ngứa cho bố mày đấy à?!',
    'Đau phết đấy thằng chó, đợi đấy!',
    'Chỉ có thế thôi à? Non lắm em ơi!',
    'Cứ đánh đi, lát tao vả cho rụng răng!',
  ],
  dodge: [
    'Hụt rồi cưng ơi, chậm như rùa!',
    'Tốc độ ánh sáng, đố mày chạm được!',
    'Né nhẹ như lông hồng!',
  ],
  knockback: [
    'Văng xa tám thước đi con!',
    'Bay lên trời mà đếm sao đi!',
    'Một cú chấn địa cho mày tỉnh ngủ!',
  ],
  kill: [
    'Non lắm con trai, về bú sữa đi!',
    'Gáy tiếp đi bố xem nào!',
    'Tuổi gì đòi cân với anh hả?!',
    'Một mạng gọn ơ, thằng tiếp theo đâu?!',
    'Chưa đủ trình đâu em ơi, cày thêm đi!',
  ],
  berserk: [
    'BẬT NỘ RỒI! CẢ LŨ CHẾT VỚI TAO!',
    'ĐỪNG HÒNG CHẠY, HÔM NAY TAO CÂN HẾT!',
    'SỨC MẠNH CUỒNG NỘ, ĐỨA NÀO BƯỚC LÊN?!',
  ],
  victory: [
    'Chiến thắng vang dội! Huyền thoại bất bại!',
    'Chiến trường này thuộc về chúng ta!',
  ],
};

interface ActiveBanter {
  id: number;
  fighterId: string;
  speaker: string;
  team: 'teamA' | 'teamB';
  text: string;
  worldPos: THREE.Vector3;
  life: number;
  createdAt: number;
}

export class BanterSystem {
  private readonly active: ActiveBanter[] = [];
  private readonly lastSpokeAt = new Map<string, number>();
  private seq = 1;
  private readonly _proj = new THREE.Vector3();

  public trySpeak(fighter: FighterRuntime, trigger: BanterTrigger, elapsed: number, force = false): string | null {
    if (fighter.dead) return null;
    const prev = this.lastSpokeAt.get(fighter.id) ?? -99;
    const cooldown = force ? 1.2 : 3.4;
    if (elapsed - prev < cooldown) return null;
    if (!force && this.active.length >= 6) return null;

    const pool = BANTER_POOLS[trigger];
    const text = pool[Math.floor(Math.random() * pool.length)];

    // Replace existing bubble for same fighter so text never overlaps itself
    const existingIdx = this.active.findIndex((b) => b.fighterId === fighter.id);
    if (existingIdx >= 0) {
      this.active.splice(existingIdx, 1);
    }

    this.lastSpokeAt.set(fighter.id, elapsed);
    this.active.push({
      id: this.seq++,
      fighterId: fighter.id,
      speaker: fighter.charDef.name,
      team: fighter.team,
      text,
      worldPos: fighter.pos,
      life: 2.5,
      createdAt: performance.now(),
    });
    return text;
  }

  public updateAndProject(
    dt: number,
    camera: THREE.PerspectiveCamera,
    viewportW: number,
    viewportH: number,
    isMultistream: boolean,
  ): SpeechBubble[] {
    for (let i = this.active.length - 1; i >= 0; i--) {
      this.active[i].life -= dt;
      if (this.active[i].life <= 0) {
        this.active.splice(i, 1);
      }
    }

    if (isMultistream) return [];

    const out: SpeechBubble[] = [];
    for (let i = 0; i < this.active.length; i++) {
      const b = this.active[i];
      this._proj.set(b.worldPos.x, b.worldPos.y + 2.65, b.worldPos.z).project(camera);
      if (this._proj.z < -1 || this._proj.z > 1) continue;
      const sx = (this._proj.x + 1) * 0.5 * viewportW;
      const sy = (-this._proj.y + 1) * 0.5 * viewportH;
      if (sx < -80 || sx > viewportW + 80 || sy < -40 || sy > viewportH + 40) continue;
      out.push({
        id: b.id,
        fighterId: b.fighterId,
        speaker: b.speaker,
        team: b.team,
        text: b.text,
        x: sx,
        y: sy,
        createdAt: b.createdAt,
      });
    }
    return out;
  }

  public clear() {
    this.active.length = 0;
    this.lastSpokeAt.clear();
  }
}
