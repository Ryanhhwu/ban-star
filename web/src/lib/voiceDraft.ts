import { BrawlerMapStat } from '@/types/brawl';
import {
  getBrawlerStaticInfo,
  normalizeZhHomophone,
  SPOKEN_ALIASES,
} from '@/lib/zhTwMap';

export function playVoiceBeep(kind: 'start' | 'stop' | 'ok'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'start') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.07);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'stop') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(440, now + 0.07);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      osc.frequency.setValueAtTime(1046, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  } catch {
    // Ignore audio errors
  }
}

export type VoiceAction =
  | { type: 'stop_voice' }
  | { type: 'clear_all' }
  | { type: 'pick'; target: 'enemy' | 'ally' | 'ban'; brawlers: BrawlerMapStat[] };

interface MatchCandidate {
  brawler: BrawlerMapStat;
  pattern: string;
  normPattern: string;
}

function buildCandidates(allBrawlers: BrawlerMapStat[]): MatchCandidate[] {
  const list: MatchCandidate[] = [];
  for (const b of allBrawlers) {
    const en = b.name.toLowerCase();
    const zh = getBrawlerStaticInfo(b.name).zh.toLowerCase();
    const aliases = SPOKEN_ALIASES[b.name.toUpperCase()] ?? [];

    const patterns = new Set([en, zh, ...aliases.map((a) => a.toLowerCase())]);
    for (const p of patterns) {
      if (p.length >= 1) {
        list.push({
          brawler: b,
          pattern: p,
          normPattern: normalizeZhHomophone(p),
        });
      }
    }
  }
  // Sort longest pattern first so greedy matching prefers full names
  return list.sort((a, b) => b.pattern.length - a.pattern.length);
}

/**
 * Extracts multiple brawlers from a continuous Chinese/English transcript
 * even when there are no spaces between brawler names (e.g. "雪莉莫提斯貝兒").
 */
function extractBrawlersFromSpeech(
  phrase: string,
  allBrawlers: BrawlerMapStat[]
): BrawlerMapStat[] {
  const candidates = buildCandidates(allBrawlers);
  const found: BrawlerMapStat[] = [];
  const seenIds = new Set<number>();

  // Strip filler words
  let remaining = phrase
    .toLowerCase()
    .replace(/[，,、。.!！?？]/g, ' ')
    .replace(/(和|跟|與|還有|以及|加上)/g, ' ');
  let normRemaining = normalizeZhHomophone(remaining);

  // Pass 1: exact English / Chinese / alias substring matches (longest first)
  for (const c of candidates) {
    if (seenIds.has(c.brawler.id)) continue;
    if (remaining.includes(c.pattern)) {
      seenIds.add(c.brawler.id);
      found.push(c.brawler);
      remaining = remaining.replace(c.pattern, ' ');
      normRemaining = normalizeZhHomophone(remaining);
    }
  }

  // Pass 2: homophone-normalized substring matches on whatever wasn't matched yet
  for (const c of candidates) {
    if (seenIds.has(c.brawler.id)) continue;
    if (c.normPattern.length >= 2 && normRemaining.includes(c.normPattern)) {
      seenIds.add(c.brawler.id);
      found.push(c.brawler);
      normRemaining = normRemaining.replace(c.normPattern, ' ');
    }
  }

  return found;
}

export function parseVoiceCommand(
  rawTranscript: string,
  allBrawlers: BrawlerMapStat[]
): VoiceAction | null {
  const text = rawTranscript.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  if (
    /關閉語音|停止語音|關閉麥克風|結束語音|stop voice|close voice|turn off voice/.test(
      lower
    ) ||
    lower === '關閉' ||
    lower === '停止'
  ) {
    return { type: 'stop_voice' };
  }

  if (/^(清空|重選|全部清除|重置|clear)$/.test(lower)) {
    return { type: 'clear_all' };
  }

  let target: 'enemy' | 'ally' | 'ban' | null = null;
  let rest = text;

  if (/^(禁用|禁|被禁|ban)\s*/i.test(text)) {
    target = 'ban';
    rest = text.replace(/^(禁用|禁|被禁|ban)\s*/i, '');
  } else if (/^(敵方|敵人|對手|對面|enemy)\s*/i.test(text)) {
    target = 'enemy';
    rest = text.replace(/^(敵方|敵人|對手|對面|enemy)\s*/i, '');
  } else if (/^(我方|隊友|友方|我們|ally)\s*/i.test(text)) {
    target = 'ally';
    rest = text.replace(/^(我方|隊友|友方|我們|ally)\s*/i, '');
  }

  if (!target || !rest.trim()) return null;

  const matched = extractBrawlersFromSpeech(rest, allBrawlers);
  if (matched.length === 0) return null;
  return { type: 'pick', target, brawlers: matched };
}
