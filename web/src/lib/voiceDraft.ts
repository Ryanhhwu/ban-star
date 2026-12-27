import { BrawlerMapStat, MapIndexEntry } from '@/types/brawl';
import {
  getBrawlerStaticInfo,
  getMapZhName,
  normalizeZhHomophone,
  SPOKEN_ALIASES,
} from '@/lib/zhTwMap';
import { phoneticSimilarity } from '@/lib/pinyinLight';

export type VoicePrefix = 'enemy' | 'ally' | 'ban' | 'map' | 'remove';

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
  | { type: 'remove'; brawlers: BrawlerMapStat[] }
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

interface ExtractionResult {
  brawlers: BrawlerMapStat[];
  confidence: number;
}

function extractBrawlersFromSpeech(
  phrase: string,
  allBrawlers: BrawlerMapStat[],
  interimOnly = false
): ExtractionResult {
  const candidates = buildCandidates(allBrawlers);
  const found: BrawlerMapStat[] = [];
  const seenIds = new Set<number>();
  let totalScore = 0;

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
      totalScore += 1.0;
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
      totalScore += 0.95;
      normRemaining = normRemaining.replace(c.normPattern, ' ');
    }
  }

  if (interimOnly) {
    return {
      brawlers: found,
      confidence: found.length > 0 ? totalScore / found.length : 0,
    };
  }

  // Pass 3: ultra-lightweight phonetic similarity on leftover tokens/chunks
  // Iteratively pick the single best non-overlapping window match per chunk
  const leftoverChunks = remaining
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 1);

  for (const chunk of leftoverChunks) {
    let textLeft = chunk;
    let guard = 0;
    while (textLeft.length >= 1 && guard < 6) {
      guard += 1;
      const windows: { text: string; start: number; end: number }[] = [
        { text: textLeft, start: 0, end: textLeft.length },
      ];
      if (textLeft.length >= 2) {
        for (let i = 0; i <= textLeft.length - 1; i++) {
          windows.push({ text: textLeft.slice(i, i + 1), start: i, end: i + 1 });
          if (i <= textLeft.length - 2) {
            windows.push({ text: textLeft.slice(i, i + 2), start: i, end: i + 2 });
          }
          if (i <= textLeft.length - 3) {
            windows.push({ text: textLeft.slice(i, i + 3), start: i, end: i + 3 });
          }
          if (i <= textLeft.length - 4) {
            windows.push({ text: textLeft.slice(i, i + 4), start: i, end: i + 4 });
          }
        }
      }

      let bestMatch: BrawlerMapStat | null = null;
      let bestScore = 0.72; // Minimum phonetic similarity threshold
      let bestStart = 0;
      let bestEnd = 0;

      for (const win of windows) {
        for (const c of candidates) {
          if (seenIds.has(c.brawler.id)) continue;
          if (c.pattern.length === 1 && win.text.length !== 1) continue;
          if (c.pattern.length > 1 && win.text.length === 1) continue;
          const sim = phoneticSimilarity(win.text, c.pattern);
          const minReq = c.pattern.length === 1 ? 0.85 : bestScore;
          if (sim > minReq && sim > bestScore) {
            bestScore = sim;
            bestMatch = c.brawler;
            bestStart = win.start;
            bestEnd = win.end;
          }
        }
      }

      if (!bestMatch) break;
      seenIds.add(bestMatch.id);
      found.push(bestMatch);
      totalScore += bestScore;
      textLeft = (textLeft.slice(0, bestStart) + ' ' + textLeft.slice(bestEnd)).trim();
    }
  }

  return {
    brawlers: found,
    confidence: found.length > 0 ? totalScore / found.length : 0,
  };
}

interface MapMatchResult {
  map: MapIndexEntry | null;
  confidence: number;
}

function findBestMap(phrase: string, allMaps: MapIndexEntry[]): MapMatchResult {
  const cleaned = phrase.trim().toLowerCase().replace(/[，,、。.!！?？\s]/g, '');
  if (!cleaned) return { map: null, confidence: 0 };
  const normCleaned = normalizeZhHomophone(cleaned);

  let best: MapIndexEntry | null = null;
  let bestScore = 0.5;

  for (const m of allMaps) {
    const en = m.map_name.toLowerCase();
    const zh = getMapZhName(m.map_name).toLowerCase();
    const normZh = normalizeZhHomophone(zh);

    if (
      en === cleaned ||
      zh === cleaned ||
      en.includes(cleaned) ||
      zh.includes(cleaned) ||
      (normCleaned.length >= 2 && normZh.includes(normCleaned))
    ) {
      return { map: m, confidence: 1.0 };
    }
    const sim = Math.max(
      phoneticSimilarity(cleaned, en),
      phoneticSimilarity(cleaned, zh),
      phoneticSimilarity(normCleaned, normZh)
    );
    if (sim > bestScore) {
      bestScore = sim;
      best = m;
    }
  }
  return { map: best, confidence: best ? bestScore : 0 };
}

const CANONICAL_PREFIXES: {
  prefix: VoicePrefix;
  exact: RegExp;
  phoneticTargets: string[];
}[] = [
  {
    prefix: 'ban',
    exact: /^(禁用|禁|被禁|ban)\s*/i,
    phoneticTargets: ['禁用', '被禁'],
  },
  {
    prefix: 'enemy',
    exact: /^(敵方|敵人|對手|對面|enemy)\s*/i,
    phoneticTargets: ['敵方', '敵人', '對手', '對面'],
  },
  {
    prefix: 'ally',
    exact: /^(我方|隊友|友方|我們|ally)\s*/i,
    phoneticTargets: ['我方', '隊友', '友方'],
  },
  {
    prefix: 'map',
    exact: /^(地圖|換地圖|map)\s*/i,
    phoneticTargets: ['地圖'],
  },
  {
    prefix: 'remove',
    exact: /^(移除|刪除|刪掉|拿掉|去掉|remove)\s*/i,
    phoneticTargets: ['移除', '刪除', '刪掉'],
  },
];

function extractNormalizedPrefix(
  text: string
): { prefix: VoicePrefix | null; rest: string; prefixScore: number } {
  for (const item of CANONICAL_PREFIXES) {
    if (item.exact.test(text)) {
      return {
        prefix: item.prefix,
        rest: text.replace(item.exact, '').trim(),
        prefixScore: 1.0,
      };
    }
  }

  // Fuzzy phonetic check on leading 2-char head
  const trimmed = text.trim();
  if (trimmed.length >= 2) {
    const head2 = trimmed.slice(0, 2);
    let bestPrefix: VoicePrefix | null = null;
    let bestSim = 0.72;
    for (const item of CANONICAL_PREFIXES) {
      for (const target of item.phoneticTargets) {
        const sim = phoneticSimilarity(head2, target);
        if (sim > bestSim) {
          bestSim = sim;
          bestPrefix = item.prefix;
        }
      }
    }
    if (bestPrefix) {
      return {
        prefix: bestPrefix,
        rest: trimmed.slice(2).trim(),
        prefixScore: bestSim,
      };
    }
  }

  return { prefix: null, rest: trimmed, prefixScore: 0 };
}

function matchControlCommand(text: string): VoiceAction | null {
  const lower = text.trim().toLowerCase();
  if (
    /關閉語音|停止語音|關閉麥克風|結束語音|stop voice|close voice/.test(lower) ||
    lower === '關閉' ||
    lower === '停止' ||
    phoneticSimilarity(lower, '關閉') >= 0.78 ||
    phoneticSimilarity(lower, '停止') >= 0.78 ||
    phoneticSimilarity(lower, '關閉語音') >= 0.78
  ) {
    return { type: 'stop_voice' };
  }

  if (
    /^(清除|清空|全部清除|重置|clear)$/.test(lower) ||
    phoneticSimilarity(lower, '清除') >= 0.78 ||
    phoneticSimilarity(lower, '清空') >= 0.78
  ) {
    return { type: 'clear_all' };
  }

  if (
    /^(取消|撤銷|撤回|上一個|undo)$/.test(lower) ||
    phoneticSimilarity(lower, '取消') >= 0.78 ||
    phoneticSimilarity(lower, '撤銷') >= 0.78
  ) {
    return { type: 'undo_last' };
  }

  return null;
}

export function parseVoiceAlternatives(
  transcripts: string[],
  activePrefix: VoicePrefix | null,
  allBrawlers: BrawlerMapStat[],
  allMaps: MapIndexEntry[],
  interimOnly = false
): VoiceAction | null {
  let bestAction: VoiceAction | null = null;
  let bestRankScore = -1;

  transcripts.forEach((raw, idx) => {
    const text = raw.trim();
    if (!text) return;

    // Slight tie-breaker favoring earlier ASR alternatives
    const asrBonus = Math.max(0, 0.03 - idx * 0.005);

    const ctrl = matchControlCommand(text);
    if (ctrl) {
      const score = 1.1 + asrBonus;
      if (score > bestRankScore) {
        bestRankScore = score;
        bestAction = ctrl;
      }
      return;
    }

    const { prefix: detectedPrefix, rest, prefixScore } =
      extractNormalizedPrefix(text);
    const nextPrefix = detectedPrefix ?? activePrefix;
    if (!nextPrefix) return;

    // User spoke ONLY the prefix to switch mode (e.g., "禁用" or "禁用。")
    const cleanRest = rest.replace(/[，,、。.!！?？\s]/g, '');
    if (!cleanRest) {
      const score = (prefixScore || 0.9) + asrBonus;
      if (score > bestRankScore) {
        bestRankScore = score;
        bestAction = { type: 'set_prefix', prefix: nextPrefix };
      }
      return;
    }

    if (nextPrefix === 'map') {
      const { map, confidence } = findBestMap(rest, allMaps);
      if (map) {
        const score = confidence + (detectedPrefix ? 0.1 : 0) + asrBonus;
        if (score > bestRankScore) {
          bestRankScore = score;
          bestAction = { type: 'select_map', map, nextPrefix: 'map' };
        }
      }
      return;
    }

    if (interimOnly) {
      const zhNames = allBrawlers.map((b) => getBrawlerStaticInfo(b.name).zh);
      const isPrefixTail = zhNames.some(
        (name) =>
          cleanRest.endsWith(name) &&
          zhNames.some((other) => other !== name && other.startsWith(name))
      );
      if (isPrefixTail || cleanRest.endsWith('麥克')) {
        return;
      }
    }

    const { brawlers, confidence } = extractBrawlersFromSpeech(
      rest,
      allBrawlers,
      interimOnly
    );
    if (brawlers.length > 0) {
      const score = confidence + (detectedPrefix ? 0.1 : 0) + asrBonus;
      if (score > bestRankScore) {
        bestRankScore = score;
        bestAction =
          nextPrefix === 'remove'
            ? { type: 'remove', brawlers }
            : {
                type: 'pick',
                target: nextPrefix,
                brawlers,
              };
      }
    }
  });

  return bestAction;
}
