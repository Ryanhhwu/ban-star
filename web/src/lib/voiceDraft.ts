import { BrawlerMapStat, MapIndexEntry } from '@/types/brawl';
import {
  getBrawlerStaticInfo,
  getMapZhName,
  normalizeZhHomophone,
  SPOKEN_ALIASES,
} from '@/lib/zhTwMap';
import { phoneticSimilarity } from '@/lib/pinyinLight';

export type VoicePrefix = 'enemy' | 'ally' | 'ban' | 'map';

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
  | { type: 'undo_last' }
  | { type: 'set_prefix'; prefix: VoicePrefix }
  | { type: 'select_map'; map: MapIndexEntry; nextPrefix: VoicePrefix }
  | {
      type: 'pick';
      target: 'enemy' | 'ally' | 'ban';
      brawlers: BrawlerMapStat[];
    };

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
  return list.sort((a, b) => b.pattern.length - a.pattern.length);
}

function extractBrawlersFromSpeech(
  phrase: string,
  allBrawlers: BrawlerMapStat[]
): BrawlerMapStat[] {
  const candidates = buildCandidates(allBrawlers);
  const found: BrawlerMapStat[] = [];
  const seenIds = new Set<number>();

  let remaining = phrase
    .toLowerCase()
    .replace(/[，,、。.!！?？]/g, ' ')
    .replace(/(和|跟|與|還有|以及|加上)/g, ' ');
  let normRemaining = normalizeZhHomophone(remaining);

  // Pass 1: exact English / Chinese / alias substring matches
  for (const c of candidates) {
    if (seenIds.has(c.brawler.id)) continue;
    if (remaining.includes(c.pattern)) {
      seenIds.add(c.brawler.id);
      found.push(c.brawler);
      remaining = remaining.replace(c.pattern, ' ');
      normRemaining = normalizeZhHomophone(remaining);
    }
  }

  // Pass 2: homophone-normalized substring matches
  for (const c of candidates) {
    if (seenIds.has(c.brawler.id)) continue;
    if (c.normPattern.length >= 2 && normRemaining.includes(c.normPattern)) {
      seenIds.add(c.brawler.id);
      found.push(c.brawler);
      normRemaining = normRemaining.replace(c.normPattern, ' ');
    }
  }

  // Pass 3: ultra-lightweight phonetic similarity on leftover tokens/chunks
  const leftoverChunks = remaining
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  for (const chunk of leftoverChunks) {
    // Also slide 2-char and 3-char windows if Chrome concatenated words
    const windows: string[] = [chunk];
    if (chunk.length >= 4) {
      for (let i = 0; i <= chunk.length - 2; i++) {
        windows.push(chunk.slice(i, i + 2));
        if (i <= chunk.length - 3) windows.push(chunk.slice(i, i + 3));
      }
    }

    for (const win of windows) {
      let bestMatch: BrawlerMapStat | null = null;
      let bestScore = 0.72; // Minimum phonetic similarity threshold
      for (const c of candidates) {
        if (seenIds.has(c.brawler.id)) continue;
        if (c.pattern.length < 2) continue;
        const sim = phoneticSimilarity(win, c.pattern);
        if (sim > bestScore) {
          bestScore = sim;
          bestMatch = c.brawler;
        }
      }
      if (bestMatch) {
        seenIds.add(bestMatch.id);
        found.push(bestMatch);
      }
    }
  }

  return found;
}

function findBestMap(phrase: string, allMaps: MapIndexEntry[]): MapIndexEntry | null {
  const cleaned = phrase.trim().toLowerCase();
  if (!cleaned) return null;

  let best: MapIndexEntry | null = null;
  let bestScore = 0.45;

  for (const m of allMaps) {
    const en = m.map_name.toLowerCase();
    const zh = getMapZhName(m.map_name).toLowerCase();
    if (en === cleaned || zh === cleaned || en.includes(cleaned) || zh.includes(cleaned)) {
      return m;
    }
    const sim = Math.max(
      phoneticSimilarity(cleaned, en),
      phoneticSimilarity(cleaned, zh)
    );
    if (sim > bestScore) {
      bestScore = sim;
      best = m;
    }
  }
  return best;
}

export function parseVoiceAlternatives(
  transcripts: string[],
  activePrefix: VoicePrefix | null,
  allBrawlers: BrawlerMapStat[],
  allMaps: MapIndexEntry[]
): VoiceAction | null {
  for (const raw of transcripts) {
    const text = raw.trim();
    if (!text) continue;
    const lower = text.toLowerCase();

    if (
      /關閉語音|停止語音|關閉麥克風|結束語音|stop voice|close voice/.test(lower) ||
      lower === '關閉' ||
      lower === '停止'
    ) {
      return { type: 'stop_voice' };
    }

    if (/^(清除|清空|全部清除|重置|clear)$/.test(lower)) {
      return { type: 'clear_all' };
    }

    if (/^(取消|撤銷|撤回|上一個|undo)$/.test(lower)) {
      return { type: 'undo_last' };
    }

    let nextPrefix: VoicePrefix | null = activePrefix;
    let rest = text;

    if (/^(禁用|禁|被禁|ban)\s*/i.test(text)) {
      nextPrefix = 'ban';
      rest = text.replace(/^(禁用|禁|被禁|ban)\s*/i, '');
    } else if (/^(敵方|敵人|對手|對面|enemy)\s*/i.test(text)) {
      nextPrefix = 'enemy';
      rest = text.replace(/^(敵方|敵人|對手|對面|enemy)\s*/i, '');
    } else if (/^(我方|隊友|友方|我們|ally)\s*/i.test(text)) {
      nextPrefix = 'ally';
      rest = text.replace(/^(我方|隊友|友方|我們|ally)\s*/i, '');
    } else if (/^(地圖|換地圖|map)\s*/i.test(text)) {
      nextPrefix = 'map';
      rest = text.replace(/^(地圖|換地圖|map)\s*/i, '');
    }

    if (!nextPrefix) continue;

    // User spoke ONLY the prefix to switch mode (e.g., "禁用")
    if (!rest.trim()) {
      return { type: 'set_prefix', prefix: nextPrefix };
    }

    if (nextPrefix === 'map') {
      const map = findBestMap(rest, allMaps);
      if (map) {
        return { type: 'select_map', map, nextPrefix: 'map' };
      }
      continue;
    }

    const matched = extractBrawlersFromSpeech(rest, allBrawlers);
    if (matched.length > 0) {
      return { type: 'pick', target: nextPrefix, brawlers: matched };
    }
  }

  return null;
}
