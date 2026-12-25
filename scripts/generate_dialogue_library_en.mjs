import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'DIALOGUE');
const VI_CAT_DIR = path.join(OUT_DIR, 'categories');
const EN_CAT_DIR = path.join(OUT_DIR, 'categories_en');

fs.mkdirSync(EN_CAT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 1. LOAD EXISTING 50 VOICE PROFILES & DEDUP AGAINST EXISTING 21,500 LINES
// ---------------------------------------------------------------------------
const VOICE_PROFILES = JSON.parse(
  fs.readFileSync(path.join(OUT_DIR, 'voice_profiles.json'), 'utf8'),
);
const MALE_VOICES = VOICE_PROFILES.filter((v) => v.gender === 'male');
const FEMALE_VOICES = VOICE_PROFILES.filter((v) => v.gender === 'female');

const existingSeen = new Set();
const existingIds = new Set();
if (fs.existsSync(VI_CAT_DIR)) {
  for (const f of fs.readdirSync(VI_CAT_DIR)) {
    if (!f.endsWith('.json')) continue;
    const rows = JSON.parse(fs.readFileSync(path.join(VI_CAT_DIR, f), 'utf8'));
    if (Array.isArray(rows)) {
      for (const r of rows) {
        existingIds.add(r.id);
        existingSeen.add(String(r.text || '').toLowerCase().replace(/\s+/g, ' ').trim());
      }
    }
  }
}

// Deterministic PRNG for reproducible English edition
let rngState = 0x20261225;
function rand() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 0xffffffff;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}

// ---------------------------------------------------------------------------
// 2. 16 PARALLEL ENGLISH CATEGORY DEFINITIONS (TOTAL = 21,500 UNIQUE LINES)
// ---------------------------------------------------------------------------
const EN_CATEGORY_SPECS = [
  {
    id: 'taunt_insult',
    labelEn: 'Taunts & Trash Talk',
    targetCount: 2000,
    events: ['PLAYER_SEE_ENEMY', 'PLAYER_ATTACK_START', 'ALLY_ARGUMENT'],
    priority: 4,
    cooldown: 3.2,
    emotions: ['anger', 'defiant', 'sarcastic', 'confident', 'hatred', 'teasing'],
    openers: [
      'Hey clown,', 'Listen up, coward,', 'You talk big,', 'What the hell,',
      'Step up, rookie,', 'Oh look who it is,', 'Keep barking,', 'Fuck you,',
      'Motherfucker,', 'You piece of trash,', 'Hey dumbass,', 'Come here, fool,',
      'Damn amateur,', 'Drop the act,', 'Seriously, bro?', 'You absolute joke,',
      'Still standing there?', 'Eyes on me,', 'Try harder, kid,', 'Listen here, bitch,',
      'Big mouth, tiny skill,', 'Who invited you?', 'Wake up already,', 'Right here, loser,'
    ],
    cores: [
      'step forward and duel me one-on-one like a real fighter',
      'you swing so slowly I have time to brew a whole cup of coffee',
      'I can wipe your entire squad solo without even breaking a sweat',
      'stop hiding behind your allies and face me head on',
      'one clean combo is all it takes to send you back to spawn',
      'all that shiny armor just to get folded in two seconds flat',
      'bring ten more buddies and I will still flatten every single one',
      'your trash talk is louder than your actual damage numbers',
      'I am standing still for three seconds go ahead and try to hit me',
      'playing dirty still will not save you from getting wrecked today',
      'you walked straight into the wrong lane at the worst possible time',
      'let me show you how to actually swing that overgrown weapon',
      'your whole team is about to become a highlight reel clip',
      'keep running circles and you are only delaying the inevitable',
      'that weak little slash barely scratched the dust off my boots',
      'I have been hunting for someone who can actually make me try',
      'talk all the shit you want while you still have health left',
      'your footwork looks like you are fighting on wet ice',
      'unleash every single skill you have I will tank it all',
      'you look terrified already and I have not even powered up'
    ],
    closers: [
      'come get wrecked!', 'zero chance, pal!', 'too slow, rookie!', 'stop crying already!',
      'eat dirt!', 'I own this arena!', 'wake the hell up!', 'sit back down!',
      'not even close!', 'go back to training!', 'don’t run now!', 'lights out soon!',
      'total mismatch!', 'bring your best!', 'you are finished!', 'pathetic!'
    ],
  },
  {
    id: 'chase_flee',
    labelEn: 'Chase & Escape',
    targetCount: 1500,
    events: ['PLAYER_START_CHASE', 'PLAYER_TARGET_ESCAPES', 'PLAYER_CATCH_TARGET', 'PLAYER_LOW_HEALTH'],
    priority: 3,
    cooldown: 2.8,
    emotions: ['panic', 'excited', 'anger', 'rage', 'defiant', 'despair'],
    openers: [
      'Stop right there,', 'Get back here,', 'Wait a second,', 'Run for your lives,',
      'Holy shit,', 'Oh god no,', 'After that bastard,', 'Don’t fucking run,',
      'Cover my back,', 'Fall back now,', 'Too many of them,', 'Hold up, coward,',
      'Catch him fast,', 'Cut them off,', 'My HP is gone,', 'Save my ass,',
      'No way you escape,', 'Back off, back off,', 'Locked on target,', 'Keep sprinting,'
    ],
    cores: [
      'where the hell do you think you are running off to',
      'there are way too many enemies closing in from every angle',
      'I am not done kicking your sorry ass across this battlefield',
      'one tiny tap and I am dead someone block for me right now',
      'you talked so much smack and now you sprint like a terrified rabbit',
      'cut them off by the stone bridge before they slip out of range',
      'my lungs are on fire and this maniac is still chasing my tail',
      'I finally caught up to you there is nowhere left to hide',
      'stop zig-zagging left and right and stand your ground like a warrior',
      'fall back to the ridge before they surround and wipe our squad',
      'you can leap to the clouds and I will still hunt you down',
      'I am one pixel of health away from kissing the dirt right now',
      'pull out immediately they outnumber us three to one over here',
      'your boots must have rockets strapped on with that crazy speed',
      'do not ditch me alone inside this pack of bloodthirsty raiders',
      'keep pushing forward we are two steps behind their fleeing flank',
      'turn around and finish the duel you started five seconds ago',
      'dive past the cliff edge to shake them off our trail fast'
    ],
    closers: [
      'no escape!', 'move, move, move!', 'cover me now!', 'got you locked!',
      'turn and fight!', 'too damn fast!', 'save yourself!', 'cornered at last!',
      'keep running!', 'almost got him!', 'stay alive!', 'don’t look back!',
      'end of the line!', 'right behind you!'
    ],
  },
  {
    id: 'mass_brawl',
    labelEn: 'Mass Battle Chaos',
    targetCount: 2000,
    events: ['MASS_BATTLE_START', 'MASS_BATTLE_CHAOS', 'ARMY_CHARGE'],
    priority: 4,
    cooldown: 3.0,
    emotions: ['rage', 'excited', 'panic', 'anger', 'defiant', 'confident'],
    openers: [
      'All hands in,', 'Charge straight ahead,', 'Total madness,', 'Hold the damn line,',
      'Break their formation,', 'Holy shit, look!', 'Full-scale brawl,', 'Push the center,',
      'What a clusterfuck,', 'Open fire now,', 'Stand your ground,', 'No retreat,',
      'Wave incoming,', 'Brace for impact,', 'Sweep the frontline,', 'Unleash everything,',
      'Pure anarchy,', 'Eyes everywhere,', 'Forward march,', 'Bloodbath alert,'
    ],
    cores: [
      'a hundred warriors just collided right in the middle of the map',
      'drop every single area-of-effect skill straight into that pile',
      'I cannot even tell friend from foe anymore just keep swinging',
      'they surrounded us on all four sides carve a bloody path out',
      'our left flank cracked while the right wing fights for dear life',
      'steel sparks and shockwaves are tearing the whole skyline apart',
      'focus down that glowing frontline carry before they recover',
      'this entire valley just turned into a roaring furnace of war',
      'keep the formation tight do not let them split our squad in two',
      'anyone still healthy step up and shield the backline casters',
      'that might be the wildest mass fight I have seen all season',
      'shockwave after shockwave is launching fighters straight into orbit',
      'stop chasing stragglers and collapse straight on the main clash',
      'the noise of clashing blades is deafening and I love every second',
      'do not wander off alone or the swarm will swallow you whole',
      'rip right through their shield wall and crack the entire center',
      'enemies are pouring in like a tidal wave seal off the middle lane',
      'my arms are burning and we still have fifty hostiles standing',
      'every single hero is screaming battle cries across the smoke',
      'throw the kitchen sink at them before their next wave arrives'
    ],
    closers: [
      'tear them apart!', 'no mercy today!', 'hold the center!', 'pure madness!',
      'crush every line!', 'keep swinging!', 'break right through!', 'all-out war!',
      'never back down!', 'drop them all!', 'wipe the field!', 'go, go, go!',
      'chaos reigns!', 'stay together!'
    ],
  },
  {
    id: 'boss_fight',
    labelEn: 'Boss Raid & Slaying',
    targetCount: 2000,
    events: ['BOSS_SPAWN', 'BOSS_ROAR', 'BOSS_ATTACK', 'BOSS_RAGE', 'BOSS_LOW_HEALTH', 'BOSS_DEFEATED'],
    priority: 2,
    cooldown: 2.5,
    emotions: ['panic', 'rage', 'excited', 'defiant', 'anger', 'celebration'],
    openers: [
      'Watch out, Boss!', 'Holy shit, that size!', 'Boss is raging,', 'Aim for the head,',
      'Back the fuck up,', 'Finish this titan,', 'Red zone alert!', 'It is almost down,',
      'Incoming slam,', 'Dragon incoming,', 'Spread out now,', 'Break its guard,',
      'Sound the alarm,', 'Second phase!', 'Focus the Boss,', 'Watch the tail,',
      'Dodge the blast,', 'Target acquired,', 'Massive threat,', 'Burn it down,'
    ],
    cores: [
      'that colossal monster is as tall as the entire mountain ridge',
      'clear out of the crimson circle before that arena slam hits',
      'stop hacking at its toes and strike straight at its exposed head',
      'its health bar just flipped crimson entering full berserk rage',
      'dodge the breath attack it just inhaled to scorch the whole lane',
      'a single stomp from that beast launched ten fighters into the sky',
      'keep up non-stop pressure so it never gets a window to heal',
      'a second giant boss is dropping in from the storm clouds brace up',
      'we finally cracked through that diamond-hard armor plating',
      'only a sliver of health remains dump every ultimate right now',
      'that shockwave roar just rattled my bones from fifty meters away',
      'clip the joints on its wings to ground that flying nightmare',
      'being huge means nothing when a hundred heroes dogpile your face',
      'whoever holds aggro kite it wide while the squad recovers health',
      'that sweeping tail just cleared an entire frontline shield wall',
      'the titan finally hit the dirt and my hands are still shaking',
      'how many bosses can possibly spawn in one ridiculous wave',
      'split into left and right pincers never bunch up in front of it',
      'one clean swipe nearly vaporized half my health pool on contact',
      'frontline tanks hold the beast steady while everyone unloads'
    ],
    closers: [
      'scatter now!', 'drop every ult!', 'headshot window!', 'keep hitting!',
      'dodge the flame!', 'almost dead!', 'titan down!', 'stay focused!',
      'no mistakes!', 'pure nightmare!', 'shatter that armor!', 'burn phase!',
      'one more push!', 'what a raid!'
    ],
  },
  {
    id: 'ally_call',
    labelEn: 'Team Callouts & Rescue',
    targetCount: 1500,
    events: ['ALLY_CALL_HELP', 'ALLY_RESCUE', 'ALLY_ABANDONED'],
    priority: 1,
    cooldown: 2.6,
    emotions: ['panic', 'anger', 'excited', 'confident', 'despair', 'defiant'],
    openers: [
      'Hey, over here!', 'Need backup fast,', 'I am coming,', 'Don’t die on me,',
      'Get back here,', 'Watch my flank,', 'Regroup right now,', 'On your six,',
      'Shield me quick,', 'Stay with me,', 'Push on three,', 'Help the left,',
      'You left me?!', 'Got your back,', 'Hold for two,', 'Rescue inbound,',
      'Heads up, buddy,', 'Peel for me,', 'Move together,', 'Rally to me,'
    ],
    cores: [
      'the left flank is getting crushed hard rotate over and help hold',
      'you lock the front while I swing wide behind their backline',
      'I just dove straight through hellfire to pull your ass out alive',
      'did you seriously leave me solo against five angry berserkers',
      'drop a shield right now because I am soaking the entire wave',
      'stick shoulder to shoulder so they stop picking us off one by one',
      'I am tanking the boss here go breathe and come back swinging',
      'need two teammates on the right ridge to shut down those archers',
      'give me three seconds for cooldowns then we collapse together',
      'if you had not blocked that hit I would be flat on the ground',
      'chain your combo right now I just stunned three of their carries',
      'turn back and swing again I am covering your retreat from behind',
      'enemies are diving our healers drop everything and intercept',
      'ping the hotspot in mid and rally every survivor onto the mark',
      'I cannot hold four brawlers solo send someone over immediately',
      'thanks for the clutch save I owe you double after this match',
      'take a breath stop panicking and lock onto my battle line',
      'sync our ultimates on the boss stagger and wipe this phase clean'
    ],
    closers: [
      'hurry up!', 'right behind you!', 'hold steady!', 'move now!',
      'you owe me!', 'push together!', 'stay alive!', 'got your back!',
      'do not fold!', 'all in together!', 'clutch save!', 'keep fighting!',
      'on my mark!', 'rally fast!'
    ],
  },
  {
    id: 'revenge_provoke',
    labelEn: 'Revenge & Grudges',
    targetCount: 1500,
    events: ['PLAYER_SEE_ENEMY', 'ALLY_ARGUMENT', 'PLAYER_KILL_ENEMY'],
    priority: 4,
    cooldown: 3.4,
    emotions: ['hatred', 'rage', 'anger', 'defiant', 'sarcastic', 'confident'],
    openers: [
      'Remember my face?', 'I found your ass,', 'Payback time,', 'You cheap bastard,',
      'Finally caught you,', 'Settle the score,', 'Thought you escaped?', 'Backstabber!',
      'We meet again,', 'Missed me, loser?', 'Debt collector here,', 'No hiding now,',
      'Blood for blood,', 'I remember that,', 'Your turn to bleed,', 'End of the grudge,',
      'Found you lurking,', 'Karma arrived,', 'You started this,', 'Time to pay,'
    ],
    cores: [
      'you stabbed me in the back five minutes ago now look me in the eyes',
      'I kept receipts from last round and today I collect with interest',
      'jumping me four-on-one made you think I would forget your ugly face',
      'this whole map can flip sides but you personally hit the dirt today',
      'you just kicked the wrong hornet nest brace for a storm of steel',
      'running across the valley will not help I tracked you the whole way',
      'stop begging now because you laughed loud when I dropped earlier',
      'this exact strike is dedicated to every cheap trick you pulled',
      'however many times I go down I will drag you down twice as hard',
      'hiding in the side brush could not save you from my revenge run',
      'swapping your armor tint does not erase the target on your back',
      'you talked huge off a lucky crit now let us see the real fight',
      'I have been waiting this entire match just to return that favor',
      'every single cheap shot you landed gets paid back in full right now',
      'this is pure karma delivered express to the worst rat on the field',
      'no more teammates to save you from the grudge you earned today'
    ],
    closers: [
      'taste that!', 'we are even now!', 'no mercy!', 'pay up!',
      'regret it yet?', 'got my revenge!', 'sleep tight!', 'receipts collected!',
      'told you so!', 'overdue debt!', 'sweet justice!', 'never forget!',
      'cry about it!', 'done and dusted!'
    ],
  },
  {
    id: 'hurt_pain',
    labelEn: 'Hit Reactions & Pain',
    targetCount: 1200,
    events: ['PLAYER_GET_HIT', 'PLAYER_LOW_HEALTH'],
    priority: 4,
    cooldown: 2.2,
    emotions: ['pain', 'anger', 'panic', 'rage', 'despair', 'defiant'],
    openers: [
      'Ow, fuck!', 'Shit, that hurt!', 'God damn it,', 'Argh, you bastard,',
      'Holy crap,', 'Damn my ribs,', 'Ugh, cheap hit,', 'Ouch, that stings,',
      'Armor cracked!', 'Blindside shot!', 'Brutal strike!', 'Gah, heavy blow,',
      'Barely standing,', 'Still breathing,', 'Right on target,', 'Oof, nasty,'
    ],
    cores: [
      'that heavy slash nearly shook the weapon clean out of my grip',
      'catching me mid-dodge was cheap as hell now I am officially mad',
      'hits like a runaway freight train I need half a second to reset',
      'my health bar just evaporated from full to red in one heartbeat',
      'my chest plate cracked right down the middle off that critical blow',
      'nobody peeled that bruiser off me so I ate the full combo straight',
      'half a second slower and that hit would have vaporized me completely',
      'my vision is swimming a little but my feet are planted solid',
      'you woke up the angry version of me and you will regret it fast',
      'every bruise just fuels the counterattack I am about to unleash',
      'that felt like getting slammed with an iron anvil straight to the ribs',
      'bleeding from three hits straight and still refusing to go down',
      'okay respect the power on that swing now it is my turn to answer',
      'one tiny step back to patch up then I come right back swinging'
    ],
    closers: [
      'you will pay!', 'not down yet!', 'cheap bastard!', 'hit me again!',
      'damn you!', 'bring it on!', 'still standing!', 'round not over!',
      'that burned!', 'never quitting!', 'watch the clapback!', 'tight spot!'
    ],
  },
  {
    id: 'death_revive',
    labelEn: 'Death, Defeat & Revive',
    targetCount: 800,
    events: ['PLAYER_DEATH', 'PLAYER_REVIVE', 'DEFEAT'],
    priority: 3,
    cooldown: 3.5,
    emotions: ['despair', 'rage', 'anger', 'hatred', 'defiant', 'excited'],
    openers: [
      'I am back, baby!', 'Fuck, seriously?', 'Who killed me?', 'Not over yet,',
      'Back from the dead,', 'Total bullshit,', 'Respawn complete,', 'Round two starts,',
      'Dropped so close!', 'Revenge respawn,', 'Shaking it off,', 'Here I come,'
    ],
    cores: [
      'I went down with literally one pixel left on that enemy health bar',
      'round two begins right now and nobody gets off easy this time',
      'enjoy the lucky five-on-one takedown while you still have breath',
      'brushing off the dust and charging straight back into the storm',
      'losing that clash stings like hell but we always hit back harder',
      'the respawn gate is open whoever laughed on my corpse watch out',
      'one trip down just reminded me never to sleep on their flank',
      'we regrouped tougher smarter and ready to flip the whole scoreboard',
      'one death from me costs your entire squad ten deaths in return',
      'back on my feet amidst the roar of war with fresh cooldowns ready',
      'the defeat hurts now but the rematch is going to be pure fireworks',
      'I marked every single name on that kill feed for immediate payback'
    ],
    closers: [
      'round two!', 'run now!', 'payback time!', 'damn it!',
      'next time!', 'I am furious!', 'fresh start!', 'watch out!',
      'never surrender!', 'back in action!', 'you are marked!', 'lock in!'
    ],
  },
  {
    id: 'kill_steal',
    labelEn: 'Kill Steal & Credit Wars',
    targetCount: 1000,
    events: ['ALLY_STEAL_KILL', 'PLAYER_KILL_ENEMY', 'ALLY_ARGUMENT'],
    priority: 4,
    cooldown: 3.0,
    emotions: ['anger', 'sarcastic', 'excited', 'teasing', 'defiant', 'rage'],
    openers: [
      'Hey, my kill!', 'Stop ks-ing, bro,', 'Thanks for softening,', 'Hands off my prey,',
      'Unbelievable,', 'My boss frag!', 'Sneaky vulture,', 'Seriously dude?!',
      'Credit thief!', 'Fastest steal ever,', 'Classic teammate,', 'Check the charts,'
    ],
    cores: [
      'I dealt ninety-nine percent of the damage and you tapped it once',
      'pull that last-hit vulture move again and you are tanking solo',
      'look at the damage scoreboard before flexing that stolen badge',
      'back off one meter and let me land the clean finishing blow myself',
      'thanks for holding the kill line steady while I cashed the bounty',
      'you swooped in faster than lightning just to steal one tiny tap',
      'without me shredding that armor you would never even touch it',
      'quit smirking over there and hand back my highlight clip immediately',
      'I timed that execution to the millisecond and you jumped straight in',
      'I will let this one slide once next boss belongs purely to me',
      'stealing a boss kill in front of the whole lobby takes serious nerve',
      'you can keep the badge I will keep carrying the actual war effort'
    ],
    closers: [
      'my frag!', 'no shame!', 'cheap vulture!', 'check the stats!',
      'nice try!', 'owe me one!', 'so shameless!', 'stay back next time!',
      'robbed blind!', 'unbelievable!', 'too greedy!', 'classic move!'
    ],
  },
  {
    id: 'skills_ultimate',
    labelEn: 'Skills & Ultimates',
    targetCount: 1200,
    events: ['PLAYER_ATTACK_START', 'PLAYER_SPIN_ATTACK', 'PLAYER_ATTACK_HIT'],
    priority: 3,
    cooldown: 2.8,
    emotions: ['excited', 'confident', 'rage', 'defiant', 'anger'],
    openers: [
      'Clear the way!', 'Eat my ultimate!', 'Watch this power!', 'Full power unleashed!',
      'Feel the wrath!', 'Incoming wipeout!', 'Maximum output!', 'Behold this strike!',
      'Sky-breaker ready!', 'Zero survivors,', 'Brace for shockwave,', 'Here comes thunder!'
    ],
    cores: [
      'this three-sixty blade storm is about to shred everything nearby',
      'channeling every ounce of power into one sky-splitting slash',
      'fire and lightning crashing down together straight over your heads',
      'kiss your shields goodbye this technique snaps armor clean in two',
      'gravity vortex pulling the entire enemy clump into ground zero',
      'spinning through the frontline like a hurricane made of razor steel',
      'saved this ultimate since minute one strictly for this exact moment',
      'that impact just fractured the stone floor across half the arena',
      'no dodge roll on earth clears the blast radius coming your way',
      'unleashing a relentless barrage of phantom slashes straight ahead',
      'charging core energy past the redline stand clear of the center',
      'watch the whole battlefield shake when this combo touches down'
    ],
    closers: [
      'boom!', 'shattered!', 'dodge that!', 'obliterated!',
      'lights out!', 'total ruin!', 'critical blast!', 'pure devastation!',
      'witness greatness!', 'clean wipe!', 'unstoppable!', 'impact!'
    ],
  },
  {
    id: 'fly_jump_dash',
    labelEn: 'Aerial, Jump & Dash',
    targetCount: 1000,
    events: ['PLAYER_JUMP', 'PLAYER_FLY', 'PLAYER_DASH', 'PLAYER_DODGE'],
    priority: 5,
    cooldown: 3.1,
    emotions: ['excited', 'confident', 'teasing', 'sarcastic', 'anger'],
    openers: [
      'Catch me upstairs!', 'Too slow, pal!', 'Coming in hot!', 'Missed by a mile!',
      'Watch me fly!', 'Blink and lose!', 'Airspace is mine!', 'Sky drop inbound!',
      'Smooth like silk,', 'Ghost step engaged,', 'Up in the clouds,', 'Speed demon mode,'
    ],
    cores: [
      'taking this fight straight above the clouds let us see if you fly',
      'just dashed clean through your entire combo without a single scratch',
      'diving down from orbit like a burning meteor onto your helmet',
      'you are swinging at empty air while I circle right above your head',
      'high-speed dash straight behind your spine good luck reacting fast',
      'flipped mid-air to dodge five back-to-back swings in pure style',
      'bounced off the cliffside and turned the ambush upside down instantly',
      'sparks flew off the dirt as I slid millimeters past that deadly slam',
      'crossing the whole canyon in a single breath without touching ground',
      'vanished from your front line and reappeared straight in your blind spot',
      'aerial combat is my living room and you are totally uninvited',
      'dropping straight out of the storm clouds for the cleanest slam yet'
    ],
    closers: [
      'missed me!', 'speed demon!', 'up top!', 'touchdown!',
      'can’t touch this!', 'too quick!', 'clean dodge!', 'dizzy yet?',
      'air superiority!', 'whoosh!', 'try again!', 'ankle breaker!'
    ],
  },
  {
    id: 'siege_war',
    labelEn: 'Siege & Fortress War',
    targetCount: 1000,
    events: ['SIEGE_GATE_BREAK', 'ARMY_CHARGE', 'MASS_BATTLE_START'],
    priority: 2,
    cooldown: 3.0,
    emotions: ['rage', 'excited', 'confident', 'anger', 'defiant'],
    openers: [
      'Break that gate!', 'Storm the fortress!', 'Hold the wall!', 'The gate is down!',
      'Breach, breach, breach!', 'Siege push now!', 'Artillery fire!', 'Take the keep!',
      'Battering ram in,', 'Rally at the arch,', 'Push the courtyard,', 'Defend the banner,'
    ],
    cores: [
      'the heavy iron gate finally cracked wide open under our relentless push',
      'pour every single unit through the breach and seize the courtyard',
      'they are turtling hard behind those ramparts blow the wall wide open',
      'protect the siege frontline and overwhelm the archers up on the ledges',
      'smash the northern watchtower first to silence their long-range volley',
      'do not let a single defender slip back to lock the inner stronghold',
      'our victory banner is inches from flying high over this citadel',
      'stone bricks are trembling one more full wave collapses the defense',
      'their guards are starting to scatter press the breach and wipe clean',
      'whoever controls this fortress controls the fate of the whole war',
      'shields up push straight through the flaming arrow rain together',
      'the fortress core is exposed strike hard before reinforcements land'
    ],
    closers: [
      'move in!', 'take the keep!', 'forward!', 'crush the defense!',
      'victory awaits!', 'no stopping!', 'breach secured!', 'claim the castle!',
      'charge the walls!', 'total siege!', 'smash through!', 'for glory!'
    ],
  },
  {
    id: 'victory_celebrate',
    labelEn: 'Victory & Celebration',
    targetCount: 800,
    events: ['VICTORY', 'BOSS_DEFEATED'],
    priority: 2,
    cooldown: 3.5,
    emotions: ['celebration', 'excited', 'confident', 'sarcastic', 'teasing'],
    openers: [
      'Hell yeah, we won!', 'Easy game, baby!', 'Victory is ours!', 'What a slaughter!',
      'Total domination!', 'Champions right here!', 'Flawless sweep!', 'GGs all around!',
      'Told you so!', 'Curtain call,', 'Map cleared clean!', 'Pure dominance,'
    ],
    cores: [
      'told you from the start nobody could stop our squad today',
      'every single boss and rival dropped flat right at our boots',
      'pure teamwork insane reflexes and zero mercy start to finish',
      'that was the wildest battle of my entire life and we crushed it',
      'everyone trash-talking early went dead silent when the dust cleared',
      'anyone doubting our power can stare straight at that scoreboard',
      'save the replay right now that deserves to live in legend forever',
      'dropping the final titan gave me full-body goosebumps honestly',
      'not a single army on this continent could stall our momentum',
      'every fighter left it all out there and earned the crown tonight'
    ],
    closers: [
      'GGs!', 'unstoppable!', 'champions!', 'party time!',
      'legendary!', 'undefeated!', 'what a run!', 'respect the squad!',
      'pure perfection!', 'we run this!', 'hall of fame!', 'lights out!'
    ],
  },
  {
    id: 'comedy_roast',
    labelEn: 'Comedy & Roasts',
    targetCount: 1500,
    events: ['PLAYER_ATTACK_MISS', 'PLAYER_DODGE', 'ALLY_ARGUMENT'],
    priority: 5,
    cooldown: 3.4,
    emotions: ['sarcastic', 'teasing', 'excited', 'confident'],
    openers: [
      'Haha, what was that?', 'Are you blind, bro?', 'Nice air swing!', 'Forgot breakfast?',
      'Comedy gold here,', 'Bro lagged out,', 'Put the sword down,', 'Wait, seriously?',
      'Clip that whiff!', 'Ten out of ten,', 'My grandma swings harder,', 'Free entertainment,'
    ],
    cores: [
      'are we actually fighting or did you register for a dance recital',
      'ten swings and zero hits even the giant boss looks sorry for you',
      'that dodge roll looked like you dropped a brick on your keyboard',
      'all that glowing armor just to trip and eat gravel in three seconds',
      'you just terrified a whole squad of invisible flies with that slash',
      'was that lag or did your brain unplug right before pressing attack',
      'holding a sword twice your height and swinging it like a feather duster',
      'I thought you were the main carry turns out you are comic relief',
      'firing an arrow point-blank and still sailing three meters overhead',
      'miss one more combo like that and I will laugh too hard to block',
      'that battle cry sounded fierce until you tripped over your own cape',
      'do you need a giant flashing arrow painted straight onto the target',
      'even the training dummy would have parried that slow windup easily',
      'you rolled three times straight directly into the boss stomp zone',
      'maybe try swinging with your eyes open next round just a suggestion',
      'that whiff created a breeze nice enough for a summer picnic'
    ],
    closers: [
      'hilarious!', 'uninstall please!', 'embarrassing!', 'keep dancing!',
      'so bad!', 'classic whiff!', 'I am crying!', 'try again!',
      'comedy central!', 'nice try tho!', 'hall of shame!', 'what a clip!'
    ],
  },
  {
    id: 'free_banter',
    labelEn: 'Free Battlefield Banter',
    targetCount: 1500,
    events: ['PLAYER_SEE_ENEMY', 'ALLY_CALL_HELP', 'ALLY_ARGUMENT', 'MASS_BATTLE_START'],
    priority: 5,
    cooldown: 3.8,
    emotions: ['confident', 'teasing', 'excited', 'sarcastic', 'anger', 'celebration'],
    openers: [
      'Hey, quick thought,', 'Real talk,', 'Not gonna lie,', 'Between us,',
      'Heads up, squad,', 'Funny story,', 'Listen closely,', 'Gotta admit,',
      'Funny thing is,', 'Just noticed,', 'Pro tip,', 'Truth be told,'
    ],
    cores: [
      'this freshly forged blade slices heavy plate like warm butter',
      'the rival squad is rotating way smarter than in last match',
      'almost got roasted by dragon fire earlier saved only by a lucky roll',
      'giant brawls like this hit harder than three shots of espresso',
      'feels like those two bosses are actually coordinating attacks today',
      'every scratch on this armor tells a wild story from past wars',
      'stay close to my flank and we split the glory right down the middle',
      'if we clear this massive wave alive victory drinks are on me',
      'loudest trash-talkers at minute zero always drop first in combat',
      'keep glancing at the minimap so nobody blind-sides our rear line',
      'fighting under thunder and lightning makes every duel pure cinema',
      'been holding one nasty surprise move waiting for the perfect angle',
      'nothing wakes you up faster than hearing a boss roar behind you',
      'watch how fast their confidence vanishes once our tanks push in',
      'good teamwork beats raw brute force nine times out of ten here',
      'wait until you see the shockwave when we sync these ultimates'
    ],
    closers: [
      'stay sharp!', 'just saying!', 'you feel me?', 'good luck!',
      'let’s roll!', 'enjoy the show!', 'mark my words!', 'keep eyes peeled!',
      'wild day!', 'ready up!', 'bring the heat!', 'game on!'
    ],
  },
  {
    id: 'special_situation',
    labelEn: 'Special Climax Commentary',
    targetCount: 1000,
    events: ['BOSS_SPAWN', 'BOSS_RAGE', 'SIEGE_GATE_BREAK', 'MASS_BATTLE_CHAOS', 'VICTORY'],
    priority: 2,
    cooldown: 3.6,
    emotions: ['excited', 'panic', 'celebration', 'defiant', 'rage'],
    openers: [
      'Insane turning point!', 'Pure cinema right now!', 'Unbelievable chaos!', 'Historic moment!',
      'Red alert!', 'Total eruption!', 'Plot twist incoming!', 'Destiny calls!',
      'Thunder awakens!', 'Miracle alert!', 'Absolute peak!', 'Chills everywhere!'
    ],
    cores: [
      'two colossal bosses just tore the sky open straight over the warzone',
      'a hundred warriors clash head-on under a roaring curtain of lightning',
      'only a handful of defenders remain holding the line inside the storm',
      'colliding ultimates sent shockwaves rippling across the entire valley',
      'the fortress gate shattered and an endless tide of steel poured inside',
      'with three seconds left on the clock one crit flipped the entire fight',
      'an enraged dragon spread massive wings blotting out the sun overhead',
      'one fearless fighter popped rage and dropped three rivals back to back',
      'every single hero on the map converged onto one explosive final stand',
      'fire meets thunder at ground zero turning night straight into daylight',
      'against impossible odds the battered squad just swung momentum back',
      'this single clash will be replayed and talked about for seasons ahead'
    ],
    closers: [
      'unforgettable!', 'sheer insanity!', 'what a clash!', 'legendary!',
      'goosebumps!', 'jaw-dropping!', 'pure hype!', 'history made!',
      'unreal scene!', 'blink and miss it!', 'electric!', 'peak cinema!'
    ],
  },
];

const CONTEXT_TAGS_BY_CAT = {
  taunt_insult: ['taunt', 'pvp', 'insult', 'aggro', 'english'],
  chase_flee: ['chase', 'flee', 'movement', 'survival', 'english'],
  mass_brawl: ['mass_battle', 'chaos', 'squad', 'frontline', 'english'],
  boss_fight: ['boss', 'raid', 'danger', 'headshot', 'english'],
  ally_call: ['ally', 'teamwork', 'rescue', 'callout', 'english'],
  revenge_provoke: ['revenge', 'grudge', 'duel', 'payback', 'english'],
  hurt_pain: ['hurt', 'damage', 'reaction', 'low_hp', 'english'],
  death_revive: ['death', 'revive', 'respawn', 'defeat', 'english'],
  kill_steal: ['kill_steal', 'credit', 'argument', 'last_hit', 'english'],
  skills_ultimate: ['skill', 'ultimate', 'spin', 'burst', 'english'],
  fly_jump_dash: ['flight', 'jump', 'dash', 'aerial', 'english'],
  siege_war: ['siege', 'gate', 'war', 'objective', 'english'],
  victory_celebrate: ['victory', 'celebrate', 'gg', 'hype', 'english'],
  comedy_roast: ['comedy', 'roast', 'sarcasm', 'funny', 'english'],
  free_banter: ['banter', 'social', 'ambient', 'lore', 'english'],
  special_situation: ['event', 'special', 'climax', 'dramatic', 'english'],
};

const EN_MID_TAGS = [
  '',
  ' right in the middle of this madness',
  ' while the whole map is burning',
  ' before your squad even blinks',
  ' with zero hesitation',
  ' while explosions rattle the sky',
  ' right in front of both armies',
  ' at full throttle',
  ' in this absolute bloodbath',
  ' while the ground shakes underneath',
  ' under a storm of steel and fire',
  ' without taking a single step back',
  ' as the crowd roars overhead',
  ' straight through the blinding smoke',
  ' with everything on the line',
  ' while the horns of war blast loud',
];

const EN_FLAVORS = [
  '',
  ' — mark my words!',
  ' — watch closely!',
  ' — not joking!',
  ' — listen up!',
  ' — pure fact!',
  ' — nobody stops this!',
  ' — remember this!',
  ' — let’s make it count!',
  ' — hype is real!',
];

const AUTHORED_EN_SIGNATURES = {
  taunt_insult: [
    ['Bring it on right now, coward!', 'PLAYER_SEE_ENEMY', 'defiant', 0],
    ['Think you can actually land a hit on me?', 'PLAYER_SEE_ENEMY', 'sarcastic', 0],
    ['I will take your entire squad at once!', 'PLAYER_SEE_ENEMY', 'confident', 0],
    ['Step up, dumbass, stop stalling!', 'PLAYER_ATTACK_START', 'rage', 2],
    ['You lost your damn mind?', 'ALLY_ARGUMENT', 'anger', 1],
  ],
  chase_flee: [
    ['Freeze! Do not move a muscle!', 'PLAYER_START_CHASE', 'anger', 0],
    ['Damn, how is that guy running so fast?!', 'PLAYER_START_CHASE', 'excited', 1],
    ['Get back here, we are not finished!', 'PLAYER_TARGET_ESCAPES', 'anger', 0],
    ['Run! Run! Do not stand in the open!', 'PLAYER_LOW_HEALTH', 'panic', 0],
    ['Oh crap, they are swarming me hard!', 'PLAYER_LOW_HEALTH', 'panic', 1],
  ],
  boss_fight: [
    ['Whoa, what the hell is that giant monster?!', 'BOSS_SPAWN', 'excited', 1],
    ['Boss spotted! All hands lock in!', 'BOSS_SPAWN', 'panic', 0],
    ['It is raging hard—clear the red zone!', 'BOSS_RAGE', 'panic', 0],
    ['Fire incoming! Scatter immediately!', 'BOSS_ATTACK', 'panic', 0],
    ['Aim for the wings and bring it crashing down!', 'BOSS_ATTACK', 'confident', 0],
    ['Almost dead! Dump everything right now!', 'BOSS_LOW_HEALTH', 'excited', 0],
    ['Boss down! What an insane fight!', 'BOSS_DEFEATED', 'celebration', 0],
    ['All that size and it still hit the floor!', 'BOSS_DEFEATED', 'sarcastic', 0],
  ],
  ally_call: [
    ['Hey, rotate over here right now!', 'ALLY_CALL_HELP', 'anger', 0],
    ['Take the left flank, I will swing behind!', 'ALLY_CALL_HELP', 'confident', 0],
    ['Seriously, you left me behind?!', 'ALLY_ABANDONED', 'anger', 0],
    ['Hang tight, I am coming to save you!', 'ALLY_RESCUE', 'confident', 0],
    ['Get back up, we still have a war to win!', 'ALLY_RESCUE', 'confident', 0],
  ],
  kill_steal: [
    ['Hey! That Boss kill was mine!', 'ALLY_STEAL_KILL', 'rage', 0],
    ['Step back, let me finish it off!', 'ALLY_STEAL_KILL', 'anger', 0],
    ['I literally did all the work on that guy!', 'ALLY_STEAL_KILL', 'rage', 0],
  ],
  comedy_roast: [
    ['Are you fighting monsters or mowing the lawn?', 'PLAYER_ATTACK_MISS', 'teasing', 0],
    ['How did you miss every single swing?!', 'PLAYER_ATTACK_MISS', 'sarcastic', 0],
    ['Did that Boss even eat breakfast today?', 'BOSS_LOW_HEALTH', 'teasing', 0],
  ],
  victory_celebrate: [
    ['We actually won! Pure greatness!', 'VICTORY', 'celebration', 0],
    ['What a match, squad played out of their minds!', 'VICTORY', 'celebration', 0],
    ['Told you guys we had this locked!', 'VICTORY', 'confident', 0],
  ],
  death_revive: [
    ['Oh come on, that was so close!', 'DEFEAT', 'despair', 0],
    ['Next round I am sweeping the whole map!', 'DEFEAT', 'defiant', 0],
    ['I am back! Who dropped me earlier?', 'PLAYER_REVIVE', 'anger', 0],
  ],
  fly_jump_dash: [
    ['Chase it into the sky! Do not lose sight!', 'PLAYER_FLY', 'excited', 0],
    ['Dropping straight down from the clouds!', 'PLAYER_FLY', 'confident', 0],
    ['Caught up to your trail—no more running!', 'PLAYER_CATCH_TARGET', 'confident', 0],
  ],
};

function normalizeText(s) {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

function estimateProfanity(text) {
  const lower = text.toLowerCase();
  if (/(motherfucker|fuck you|son of a bitch|don’t fucking|don't fucking|get the fuck|fucking|clusterfuck)/i.test(lower)) return 3;
  if (/(fuck|holy shit|bastard|asshole|bitch|shit|dick|ass\b)/i.test(lower)) return 2;
  if (/(damn|hell|crap|idiot|loser|dumbass|coward|trash|stupid|pathetic)/i.test(lower)) return 1;
  return 0;
}

function buildEnglishCategory(spec, globalSeen, globalSeqRef) {
  const lines = [];
  const localSeen = new Set();

  const tryAdd = (text, event, emotion, explicitProf, extraTag) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    const norm = normalizeText(clean);
    if (!clean || norm.length < 4) return false;
    if (localSeen.has(norm) || globalSeen.has(norm) || existingSeen.has(norm)) return false;

    const idNum = globalSeqRef.value++;
    const id = `DLG_EN_${spec.id.toUpperCase().slice(0, 6)}_${String(idNum).padStart(5, '0')}`;
    if (existingIds.has(id)) return false;

    localSeen.add(norm);
    globalSeen.add(norm);

    const voice = idNum % 10 < 6
      ? MALE_VOICES[idNum % MALE_VOICES.length]
      : FEMALE_VOICES[idNum % FEMALE_VOICES.length];
    const prof = explicitProf !== undefined ? explicitProf : estimateProfanity(clean);
    const urgency = prof >= 3 || emotion === 'panic' || emotion === 'rage' ? 5 : emotion === 'anger' || emotion === 'excited' ? 4 : 3;
    const tags = [...CONTEXT_TAGS_BY_CAT[spec.id]];
    if (extraTag) tags.push(extraTag);

    lines.push({
      id,
      text: clean,
      language: 'en',
      voiceId: voice.voiceId,
      gender: voice.gender,
      personality: voice.personalityGroup,
      triggerEvent: event,
      category: spec.id,
      emotion,
      profanityLevel: prof,
      urgency,
      priority: spec.priority,
      cooldownSec: spec.cooldown,
      subtitle: clean,
      audioAsset: {
        provider: 'auto',
        voiceVi: voice.baseVoiceVi,
        voiceEn: voice.baseVoiceEn,
        geminiVoice: voice.geminiVoice,
        rate: voice.rate,
        pitchShiftCents: voice.pitchShiftCents,
      },
      contextTags: tags,
      variationGroup: `${spec.id}_${emotion}_en`,
    });
    return true;
  };

  // 1. Hand-authored English anchor lines
  const authored = AUTHORED_EN_SIGNATURES[spec.id] || [];
  for (const [text, ev, em, prof] of authored) {
    tryAdd(text, ev, em, prof, 'signature');
  }

  // 2. Diverse multi-clause natural English sampling
  let guard = 0;
  const maxGuard = spec.targetCount * 40;
  while (lines.length < spec.targetCount && guard < maxGuard) {
    guard++;
    const o = pick(spec.openers);
    const c = pick(spec.cores);
    const m = rand() < 0.62 ? pick(EN_MID_TAGS) : '';
    const cl = pick(spec.closers);
    const pf = rand() < 0.35 ? pick(EN_FLAVORS) : '';
    const style = guard % 4;
    let full = '';
    if (style === 0) full = `${o} ${c}${m} — ${cl}`;
    else if (style === 1) full = `${o} ${c}${m}! ${cl.charAt(0).toUpperCase()}${cl.slice(1)}${pf}`;
    else if (style === 2) full = `${c.charAt(0).toUpperCase()}${c.slice(1)}${m} — ${o.replace(/,$/, '')}! ${cl}`;
    else full = `${o} ${c}${pf} ${cl}`;

    tryAdd(full, pick(spec.events), pick(spec.emotions));
  }

  // 3. Deterministic top-up if random sampling leaves any shortfall
  if (lines.length < spec.targetCount) {
    outer: for (let i = 0; i < spec.openers.length; i++) {
      for (let j = 0; j < spec.cores.length; j++) {
        for (let k = 0; k < EN_MID_TAGS.length; k++) {
          for (let l = 0; l < spec.closers.length; l++) {
            const full = `${spec.openers[i]} ${spec.cores[j]}${EN_MID_TAGS[k]} (${spec.closers[l]})`;
            tryAdd(full, spec.events[(i + j) % spec.events.length], spec.emotions[(k + l) % spec.emotions.length]);
            if (lines.length >= spec.targetCount) break outer;
          }
        }
      }
    }
  }

  return lines;
}

// ---------------------------------------------------------------------------
// 3. 320 ENGLISH MULTI-TURN CONVERSATIONS (A -> B -> C)
// ---------------------------------------------------------------------------
function buildEnglishConversations() {
  const seedChains = [
    {
      group: 'chase_banter',
      triggerEvent: 'PLAYER_START_CHASE',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'giang_ho', text: 'Hey coward, wait up for me!' },
        { role: 'B', gender: 'male', personality: 'hoang_loan', text: 'Move faster! Their whole squad is closing in!' },
        { role: 'C', gender: 'female', personality: 'nu_giang_ho', text: 'Turn and fight! Who is scared of them?' },
      ],
    },
    {
      group: 'boss_chaos',
      triggerEvent: 'BOSS_RAGE',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'tre_trau', text: 'Whoa, there are way too many!' },
        { role: 'B', gender: 'female', personality: 'nu_tu_tin', text: 'Hold the Boss steady! I am swinging behind it!' },
        { role: 'C', gender: 'male', personality: 'hoang_loan', text: 'Fuck! It is charging up its ultimate blast!' },
      ],
    },
    {
      group: 'kill_steal_fight',
      triggerEvent: 'ALLY_STEAL_KILL',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'tranh_cong', text: 'Hey, I nearly killed that guy myself!' },
        { role: 'B', gender: 'female', personality: 'nu_ca_khia', text: 'Too slow, pal! Thanks for the free frag!' },
        { role: 'C', gender: 'male', personality: 'hai_huoc', text: 'Stop arguing, the Boss is about to flatten both of you!' },
      ],
    },
    {
      group: 'boss_spawn_shock',
      triggerEvent: 'BOSS_SPAWN',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'tre_trau', text: 'Damn, that thing is as big as a mountain!' },
        { role: 'B', gender: 'male', personality: 'day_dan', text: 'Aim straight for the head, stop hitting its ankles!' },
        { role: 'C', gender: 'female', personality: 'nu_nong_tinh', text: 'Come down here and duel me one-on-one!' },
      ],
    },
    {
      group: 'ally_abandoned',
      triggerEvent: 'ALLY_ABANDONED',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'hoang_loan', text: 'Seriously, you ditched me back there?!' },
        { role: 'B', gender: 'male', personality: 'ca_khia', text: 'Not my fault you sprint like a turtle!' },
        { role: 'A', gender: 'male', personality: 'giang_ho', text: 'Get back here and cover me right now!' },
      ],
    },
    {
      group: 'siege_push',
      triggerEvent: 'SIEGE_GATE_BREAK',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'female', personality: 'nu_giang_ho', text: 'Smash the gate open, faster!' },
        { role: 'B', gender: 'male', personality: 'cuc_suc', text: 'They packed half the army behind these walls!' },
        { role: 'C', gender: 'male', personality: 'hung_hang', text: 'Crack it wide open and flood the courtyard!' },
      ],
    },
    {
      group: 'roast_miss',
      triggerEvent: 'PLAYER_ATTACK_MISS',
      minProfanity: 0,
      turns: [
        { role: 'A', gender: 'female', personality: 'nu_ca_khia', text: 'Are we fighting or putting on a dance show?' },
        { role: 'B', gender: 'male', personality: 'tre_trau', text: 'Relax, the wind threw off my blade angle!' },
        { role: 'C', gender: 'male', personality: 'hai_huoc', text: 'Even the Boss stopped swinging to laugh at that!' },
      ],
    },
    {
      group: 'aerial_dogfight',
      triggerEvent: 'PLAYER_FLY',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'tre_trau', text: 'Chase it straight through the clouds!' },
        { role: 'B', gender: 'female', personality: 'nu_tinh_nghich', text: 'Damn, it moves faster than lightning up here!' },
        { role: 'A', gender: 'male', personality: 'tu_tin', text: 'Watch this meteor drop straight onto its skull!' },
      ],
    },
    {
      group: 'surrounded_rescue',
      triggerEvent: 'ALLY_RESCUE',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'female', personality: 'nu_hai_huoc', text: 'We are completely boxed in over here!' },
        { role: 'B', gender: 'male', personality: 'day_dan', text: 'Coming in hot! Do not drop before I land!' },
        { role: 'A', gender: 'female', personality: 'nu_giang_ho', text: 'Clutch save! I owe you double after this!' },
      ],
    },
    {
      group: 'victory_flex',
      triggerEvent: 'VICTORY',
      minProfanity: 1,
      turns: [
        { role: 'A', gender: 'male', personality: 'hung_hang', text: 'Hell yeah, we took the crown!' },
        { role: 'B', gender: 'female', personality: 'nu_tu_tin', text: 'Told you nobody could stop our squad!' },
        { role: 'C', gender: 'male', personality: 'hai_huoc', text: 'Insane match everybody, drinks are on me!' },
      ],
    },
    {
      group: 'double_boss',
      triggerEvent: 'BOSS_SPAWN',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'hoang_loan', text: 'Why are there two giant bosses at once?!' },
        { role: 'B', gender: 'female', personality: 'nu_lanh_lung', text: 'Split into two teams and burn them separately.' },
        { role: 'C', gender: 'male', personality: 'giang_ho', text: 'Holy shit, fire is sweeping both lanes!' },
      ],
    },
    {
      group: 'revenge_clash',
      triggerEvent: 'PLAYER_SEE_ENEMY',
      minProfanity: 2,
      turns: [
        { role: 'A', gender: 'male', personality: 'giang_ho', text: 'Remember me? Payback starts right now!' },
        { role: 'B', gender: 'male', personality: 'ca_khia', text: 'Who are you? You folded too fast last time!' },
        { role: 'A', gender: 'male', personality: 'cuc_suc', text: 'Step closer and let me refresh your memory!' },
      ],
    },
  ];

  const chains = [];
  let seq = 1;
  for (const s of seedChains) {
    chains.push({ id: `CONV_EN_${String(seq++).padStart(4, '0')}`, language: 'en', ...s });
  }
  const openersA = [
    'Heads up, their whole wave is pushing across!',
    'Team, focus fire on that frontline target!',
    'Crap, my armor just cracked wide open!',
    'The Boss just turned straight toward me!',
    'Anyone see where that coward slipped off to?',
    'Hold steady for three seconds, ultimate ready!',
    'Right flank is breaking—lock down the line!',
    'That loudmouth talks big and sprints faster!',
    'I am one swing away from dropping this giant!',
  ];
  const repliesB = [
    'Relax, I am flanking behind to lock them down!',
    'Step left so you do not block my combo arc!',
    'That hit like a truck—pop rage right now!',
    'Push in, I am right behind with backup!',
    'They ducked behind the ridge, cut them off!',
    'Dump everything straight into its weak spot!',
    'Forget them, crack this gate and we win!',
    'Watch closely, I will show you the clean finish!',
  ];
  const closersC = [
    'Lights out for them, squad!',
    'Do not let a single one walk away!',
    'Holy shit, that explosion hit massive!',
    'Keep swinging—fear nothing out here!',
    'Best highlight clip of the entire match!',
    'Clear out of the red blast circle fast!',
  ];
  const events = [
    'MASS_BATTLE_CHAOS',
    'BOSS_RAGE',
    'BOSS_ATTACK',
    'PLAYER_START_CHASE',
    'ALLY_CALL_HELP',
    'ALLY_STEAL_KILL',
    'SIEGE_GATE_BREAK',
    'VICTORY',
  ];

  for (let i = 0; i < openersA.length; i++) {
    for (let j = 0; j < repliesB.length; j++) {
      for (let k = 0; k < 4; k++) {
        if (chains.length >= 320) break;
        const cText = closersC[(i + j + k) % closersC.length];
        chains.push({
          id: `CONV_EN_${String(seq++).padStart(4, '0')}`,
          language: 'en',
          group: `auto_en_chain_${i % 6}`,
          triggerEvent: events[(i + j + k) % events.length],
          minProfanity: (i + k) % 3,
          turns: [
            { role: 'A', gender: i % 2 === 0 ? 'male' : 'female', personality: i % 2 === 0 ? 'giang_ho' : 'nu_giang_ho', text: openersA[i] },
            { role: 'B', gender: j % 2 === 0 ? 'female' : 'male', personality: j % 2 === 0 ? 'nu_tu_tin' : 'day_dan', text: repliesB[j] },
            { role: 'C', gender: k % 2 === 0 ? 'male' : 'female', personality: k % 2 === 0 ? 'tre_trau' : 'nu_ca_khia', text: cText },
          ],
        });
      }
    }
  }
  return chains;
}

// ---------------------------------------------------------------------------
// 4. GENERATE & WRITE ENGLISH EDITION + UPDATE MANIFEST
// ---------------------------------------------------------------------------
const globalSeenEn = new Set();
const globalSeqRef = { value: 1 };
const enCategoryStats = [];
const enEmotionCounts = {};
const enProfCounts = { 0: 0, 1: 0, 2: 0, 3: 0 };
let enTotal = 0;
let enMale = 0;
let enFemale = 0;

for (const spec of EN_CATEGORY_SPECS) {
  const lines = buildEnglishCategory(spec, globalSeenEn, globalSeqRef);
  const fileName = `${spec.id}.json`;
  const filePath = path.join(EN_CAT_DIR, fileName);
  const payload = JSON.stringify(lines);
  fs.writeFileSync(filePath, payload, 'utf8');
  const sha256 = crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);

  let male = 0;
  let female = 0;
  for (const line of lines) {
    if (line.gender === 'male') male++; else female++;
    enEmotionCounts[line.emotion] = (enEmotionCounts[line.emotion] || 0) + 1;
    enProfCounts[line.profanityLevel] = (enProfCounts[line.profanityLevel] || 0) + 1;
  }

  enTotal += lines.length;
  enMale += male;
  enFemale += female;

  enCategoryStats.push({
    id: spec.id,
    labelEn: spec.labelEn,
    file: `/DIALOGUE/categories_en/${fileName}`,
    targetCount: spec.targetCount,
    actualCount: lines.length,
    viCount: 0,
    enCount: lines.length,
    maleCount: male,
    femaleCount: female,
    sizeBytes: Buffer.byteLength(payload, 'utf8'),
    sha256,
    events: spec.events,
    priority: spec.priority,
  });
}

const enConversations = buildEnglishConversations();
fs.writeFileSync(
  path.join(OUT_DIR, 'conversations_en.json'),
  JSON.stringify(enConversations, null, 2),
  'utf8',
);

// Merge cleanly into dialogue_manifest.json preserving all original VI counts & metadata
const manifestPath = path.join(OUT_DIR, 'dialogue_manifest.json');
const prevManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const viBaseTotal = Array.isArray(prevManifest.categories)
  ? prevManifest.categories.reduce((acc, c) => acc + (c.actualCount || 0), 0)
  : prevManifest.totalLines;
const viBaseVi = Array.isArray(prevManifest.categories)
  ? prevManifest.categories.reduce((acc, c) => acc + (c.viCount || 0), 0)
  : prevManifest.languages?.vi || 0;
const viBaseEn = Array.isArray(prevManifest.categories)
  ? prevManifest.categories.reduce((acc, c) => acc + (c.enCount || 0), 0)
  : prevManifest.languages?.en || 0;
const viBaseMale = Array.isArray(prevManifest.categories)
  ? prevManifest.categories.reduce((acc, c) => acc + (c.maleCount || 0), 0)
  : prevManifest.genders?.male || 0;
const viBaseFemale = Array.isArray(prevManifest.categories)
  ? prevManifest.categories.reduce((acc, c) => acc + (c.femaleCount || 0), 0)
  : prevManifest.genders?.female || 0;

const combinedEmotions = { ...(prevManifest.baseEmotionCounts || prevManifest.emotionCounts || {}) };
for (const [k, v] of Object.entries(enEmotionCounts)) {
  combinedEmotions[k] = (combinedEmotions[k] || 0) + v;
}

const baseProf = prevManifest.baseProfanityCounts || prevManifest.profanityCounts || { 0: 0, 1: 0, 2: 0, 3: 0 };
const combinedProf = {
  0: (baseProf[0] || 0) + enProfCounts[0],
  1: (baseProf[1] || 0) + enProfCounts[1],
  2: (baseProf[2] || 0) + enProfCounts[2],
  3: (baseProf[3] || 0) + enProfCounts[3],
};

const updatedManifest = {
  ...prevManifest,
  version: '3.0.0',
  generatedAt: new Date().toISOString(),
  totalLines: viBaseTotal + enTotal,
  uniqueTexts: existingSeen.size + globalSeenEn.size,
  viEditionLines: viBaseTotal,
  enEditionLines: enTotal,
  languages: {
    vi: viBaseVi,
    en: viBaseEn + enTotal,
  },
  genders: {
    male: viBaseMale + enMale,
    female: viBaseFemale + enFemale,
  },
  enConversationChainsCount: enConversations.length,
  baseEmotionCounts: prevManifest.baseEmotionCounts || prevManifest.emotionCounts,
  baseProfanityCounts: baseProf,
  emotionCounts: combinedEmotions,
  profanityCounts: combinedProf,
  enProfanityCounts: enProfCounts,
  enCategories: enCategoryStats,
};

fs.writeFileSync(manifestPath, JSON.stringify(updatedManifest, null, 2), 'utf8');

console.log(`Generated ${enTotal} unique English lines across ${enCategoryStats.length} categories + ${enConversations.length} English conversation chains.`);
console.log(`Combined library: ${updatedManifest.totalLines} lines (VI=${updatedManifest.languages.vi}, EN=${updatedManifest.languages.en}) | EN profanity:`, enProfCounts);
