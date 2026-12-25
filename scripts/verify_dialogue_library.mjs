import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIALOGUE_DIR = path.join(ROOT, 'DIALOGUE');

const TARGET_COUNTS = {
  taunt_insult: 2000,
  chase_flee: 1500,
  mass_brawl: 2000,
  boss_fight: 2000,
  ally_call: 1500,
  revenge_provoke: 1500,
  hurt_pain: 1200,
  death_revive: 800,
  kill_steal: 1000,
  skills_ultimate: 1200,
  fly_jump_dash: 1000,
  siege_war: 1000,
  victory_celebrate: 800,
  comedy_roast: 1500,
  free_banter: 1500,
  special_situation: 1000,
};

const manifest = JSON.parse(fs.readFileSync(path.join(DIALOGUE_DIR, 'dialogue_manifest.json'), 'utf8'));
const voices = JSON.parse(fs.readFileSync(path.join(DIALOGUE_DIR, 'voice_profiles.json'), 'utf8'));
const conversations = JSON.parse(fs.readFileSync(path.join(DIALOGUE_DIR, 'conversations.json'), 'utf8'));
const conversationsEnPath = path.join(DIALOGUE_DIR, 'conversations_en.json');
const conversationsEn = fs.existsSync(conversationsEnPath)
  ? JSON.parse(fs.readFileSync(conversationsEnPath, 'utf8'))
  : [];

const validVoiceIds = new Set(voices.map((v) => v.voiceId));
const seenText = new Set();
const seenIds = new Set();
let duplicateTexts = 0;
let duplicateIds = 0;
let invalidFields = 0;
let totalLines = 0;
let viEditionLines = 0;
let enEditionLines = 0;
const catFailures = [];
const allLines = [];

for (const subDir of ['categories', 'categories_en']) {
  for (const [catId, minTarget] of Object.entries(TARGET_COUNTS)) {
    const fp = path.join(DIALOGUE_DIR, subDir, `${catId}.json`);
    if (!fs.existsSync(fp)) {
      catFailures.push(`Missing file: ${subDir}/${catId}.json`);
      continue;
    }
    const arr = JSON.parse(fs.readFileSync(fp, 'utf8'));
    if (arr.length < minTarget) {
      catFailures.push(`${subDir}/${catId}: ${arr.length} < ${minTarget}`);
    }
    for (const row of arr) {
      totalLines++;
      if (subDir === 'categories') viEditionLines++;
      else enEditionLines++;
      if (seenIds.has(row.id)) duplicateIds++;
      seenIds.add(row.id);

      const norm = String(row.text || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (seenText.has(norm)) duplicateTexts++;
      seenText.add(norm);

      if (
        !row.id ||
        !row.text ||
        !row.subtitle ||
        !validVoiceIds.has(row.voiceId) ||
        (row.gender !== 'male' && row.gender !== 'female') ||
        (row.language !== 'vi' && row.language !== 'en') ||
        typeof row.profanityLevel !== 'number' ||
        row.profanityLevel < 0 ||
        row.profanityLevel > 3 ||
        !row.triggerEvent ||
        !row.emotion ||
        !row.audioAsset
      ) {
        invalidFields++;
      }
      allLines.push(row);
    }
  }
}

const maleVoices = voices.filter((v) => v.gender === 'male').length;
const femaleVoices = voices.filter((v) => v.gender === 'female').length;

// Simulate TEST 01 - TEST 12 selection, cooldown & repetition prevention
const t0 = performance.now();
const testScenarios = [
  { id: 'TEST 01', name: 'Hai nhân vật đuổi bắt và chửi nhau', units: 2, events: ['PLAYER_START_CHASE', 'PLAYER_TARGET_ESCAPES', 'ALLY_ARGUMENT'] },
  { id: 'TEST 02', name: '10 nhân vật hỗn chiến', units: 10, events: ['MASS_BATTLE_START', 'PLAYER_ATTACK_HIT', 'PLAYER_GET_HIT'] },
  { id: 'TEST 03', name: '50 nhân vật vừa chạy vừa đánh', units: 50, events: ['PLAYER_START_CHASE', 'PLAYER_DASH', 'PLAYER_ATTACK_START'] },
  { id: 'TEST 04', name: '100 nhân vật chửi nhau và gọi đồng đội', units: 100, events: ['ALLY_CALL_HELP', 'ALLY_ARGUMENT', 'MASS_BATTLE_CHAOS'] },
  { id: 'TEST 05', name: '300 nhân vật chiến đấu với nhiều Boss', units: 300, events: ['BOSS_SPAWN', 'BOSS_ATTACK', 'BOSS_RAGE'] },
  { id: 'TEST 06', name: '500 nhân vật hỗn chiến nhiều phe', units: 500, events: ['MASS_BATTLE_CHAOS', 'ARMY_CHARGE', 'PLAYER_KILL_ENEMY'] },
  { id: 'TEST 07', name: '1.000 nhân vật chiến đấu cùng lúc', units: 1000, events: ['MASS_BATTLE_CHAOS', 'PLAYER_GET_HIT', 'BOSS_ROAR'] },
  { id: 'TEST 08', name: 'Boss khổng lồ xuất hiện và nổi giận', units: 100, events: ['BOSS_SPAWN', 'BOSS_ROAR', 'BOSS_RAGE'] },
  { id: 'TEST 09', name: 'Đồng đội bị bao vây và gọi cứu viện', units: 60, events: ['ALLY_CALL_HELP', 'ALLY_RESCUE', 'ALLY_ABANDONED'] },
  { id: 'TEST 10', name: 'Nhân vật truy đuổi Boss đang bay', units: 40, events: ['PLAYER_FLY', 'PLAYER_START_CHASE', 'BOSS_ATTACK'] },
  { id: 'TEST 11', name: 'Trận chiến công thành', units: 200, events: ['SIEGE_GATE_BREAK', 'ARMY_CHARGE', 'VICTORY'] },
  { id: 'TEST 12', name: 'Nhiều nhân vật nam nữ tranh kết liễu Boss', units: 80, events: ['ALLY_STEAL_KILL', 'BOSS_LOW_HEALTH', 'BOSS_DEFEATED'] },
];

const byEvent = new Map();
for (const l of allLines) {
  if (!byEvent.has(l.triggerEvent)) byEvent.set(l.triggerEvent, []);
  byEvent.get(l.triggerEvent).push(l);
}

const recentGlobal = new Set();
const testResults = [];
for (const sc of testScenarios) {
  const s0 = performance.now();
  let picked = 0;
  let dupes = 0;
  let maleHits = 0;
  let femaleHits = 0;
  let profHits = 0;
  const localPicked = new Set();
  const draws = 40;
  for (let i = 0; i < draws; i++) {
    const ev = sc.events[i % sc.events.length];
    const pool = byEvent.get(ev) || allLines;
    let chosen = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const cand = pool[(i * 97 + attempt * 31 + sc.units * 13) % pool.length];
      if (!recentGlobal.has(cand.id) && !localPicked.has(cand.id)) {
        chosen = cand;
        break;
      }
    }
    if (!chosen) {
      chosen = pool[i % pool.length];
      dupes++;
    }
    picked++;
    localPicked.add(chosen.id);
    recentGlobal.add(chosen.id);
    if (recentGlobal.size > 160) {
      const first = recentGlobal.values().next().value;
      recentGlobal.delete(first);
    }
    if (chosen.gender === 'male') maleHits++; else femaleHits++;
    if (chosen.profanityLevel >= 2) profHits++;
  }
  const elapsedMs = Number((performance.now() - s0).toFixed(2));
  testResults.push({
    id: sc.id,
    name: sc.name,
    units: sc.units,
    picked,
    dupes,
    maleHits,
    femaleHits,
    profanityPct: Math.round((profHits / Math.max(1, picked)) * 100),
    selectLatencyMs: elapsedMs,
    pass: picked === draws && dupes === 0 && elapsedMs < 25,
  });
}

const totalMs = Number((performance.now() - t0).toFixed(2));
const report = {
  verifiedAt: new Date().toISOString(),
  allChecksPassed:
    totalLines >= 43000 &&
    viEditionLines >= 21500 &&
    enEditionLines >= 21500 &&
    catFailures.length === 0 &&
    duplicateTexts === 0 &&
    duplicateIds === 0 &&
    invalidFields === 0 &&
    voices.length >= 50 &&
    maleVoices >= 20 &&
    femaleVoices >= 20 &&
    conversations.length >= 200 &&
    conversationsEn.length >= 200 &&
    testResults.every((t) => t.pass),
  totalLines,
  viEditionLines,
  enEditionLines,
  uniqueTexts: seenText.size,
  duplicateTexts,
  duplicateIds,
  invalidFields,
  voiceProfiles: voices.length,
  maleVoices,
  femaleVoices,
  conversationChains: conversations.length,
  conversationChainsEn: conversationsEn.length,
  languages: manifest.languages,
  profanityCounts: manifest.profanityCounts,
  catFailures,
  stressTestMs: totalMs,
  testResults,
};

fs.writeFileSync(path.join(DIALOGUE_DIR, 'verification_report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
if (!report.allChecksPassed) {
  process.exit(1);
}
