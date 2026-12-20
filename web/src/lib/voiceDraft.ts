import { BrawlerMapStat } from '@/types/brawl';
import { getBrawlerStaticInfo, matchesBrawlerSearch } from '@/lib/zhTwMap';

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
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export type VoiceAction =
  | { type: 'stop_voice' }
  | { type: 'clear_all' }
  | { type: 'pick'; target: 'enemy' | 'ally' | 'ban'; brawlers: BrawlerMapStat[] };

function findBestBrawlerMatch(
  token: string,
  allBrawlers: BrawlerMapStat[]
): BrawlerMapStat | null {
  const cleaned = token.trim();
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  // 1. Exact English or exact Chinese match first
  for (const b of allBrawlers) {
    if (b.name.toLowerCase() === lower) return b;
    if (getBrawlerStaticInfo(b.name).zh.toLowerCase() === lower) return b;
  }

  // 2. Fuzzy / homophone match via matchesBrawlerSearch
  for (const b of allBrawlers) {
    if (matchesBrawlerSearch(b.name, cleaned)) return b;
  }
  return null;
}

export function parseVoiceCommand(
  rawTranscript: string,
  allBrawlers: BrawlerMapStat[]
): VoiceAction | null {
  const text = rawTranscript.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // Check voice-off commands
  if (
    /關閉語音|停止語音|關閉麥克風|結束語音|stop voice|close voice|turn off voice/.test(
      lower
    ) ||
    lower === '關閉' ||
    lower === '停止'
  ) {
    return { type: 'stop_voice' };
  }

  // Check clear commands
  if (/^(清空|重選|全部清除|重置|clear)$/.test(lower)) {
    return { type: 'clear_all' };
  }

  let target: 'enemy' | 'ally' | 'ban' | null = null;
  let rest = text;

  if (/^(禁用|禁|ban)\s*/i.test(text)) {
    target = 'ban';
    rest = text.replace(/^(禁用|禁|ban)\s*/i, '');
  } else if (/^(敵方|敵人|對手|enemy)\s*/i.test(text)) {
    target = 'enemy';
    rest = text.replace(/^(敵方|敵人|對手|enemy)\s*/i, '');
  } else if (/^(我方|隊友|友方|ally)\s*/i.test(text)) {
    target = 'ally';
    rest = text.replace(/^(我方|隊友|友方|ally)\s*/i, '');
  }

  if (!target || !rest.trim()) return null;

  const tokens = rest
    .split(/[\s,，、和與跟]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const matched: BrawlerMapStat[] = [];
  const seen = new Set<number>();

  for (const tok of tokens) {
    const found = findBestBrawlerMatch(tok, allBrawlers);
    if (found && !seen.has(found.id)) {
      seen.add(found.id);
      matched.push(found);
    }
  }

  if (matched.length === 0) return null;
  return { type: 'pick', target, brawlers: matched };
}
