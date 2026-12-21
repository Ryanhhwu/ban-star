import { BrawlerMapStat, ScoredBrawler } from '@/types/brawl';
import { BrawlerStaticInfo, getBrawlerStaticInfo } from '@/lib/zhTwMap';

type RoleKey = BrawlerStaticInfo['role'];

const ROLE_PRIOR: Record<RoleKey, Record<RoleKey, number>> = {
  damage_dealer: {
    damage_dealer: 0,
    marksman: -0.015,
    assassin: 0.015,
    tank: 0.025,
    support: 0.01,
    controller: 0,
    artillery: -0.01,
  },
  marksman: {
    damage_dealer: 0.015,
    marksman: 0,
    assassin: -0.025,
    tank: 0.015,
    support: 0.01,
    controller: 0.015,
    artillery: -0.015,
  },
  assassin: {
    damage_dealer: -0.015,
    marksman: 0.025,
    assassin: 0,
    tank: -0.025,
    support: 0.015,
    controller: 0.01,
    artillery: 0.03,
  },
  tank: {
    damage_dealer: -0.025,
    marksman: -0.015,
    assassin: 0.025,
    tank: 0,
    support: 0.01,
    controller: -0.015,
    artillery: -0.01,
  },
  support: {
    damage_dealer: -0.01,
    marksman: -0.01,
    assassin: -0.015,
    tank: -0.01,
    support: 0,
    controller: 0,
    artillery: 0,
  },
  controller: {
    damage_dealer: 0,
    marksman: -0.015,
    assassin: -0.01,
    tank: 0.015,
    support: 0,
    controller: 0,
    artillery: -0.02,
  },
  artillery: {
    damage_dealer: 0.01,
    marksman: 0.015,
    assassin: -0.03,
    tank: 0.01,
    support: 0,
    controller: 0.02,
    artillery: 0,
  },
};

function effectiveCounter(
  b: BrawlerMapStat,
  enemyId: number,
  enemyName?: string
): number {
  const dataDelta = b.counters[String(enemyId)] ?? 0;
  if (!enemyName) return dataDelta;
  const myRole = getBrawlerStaticInfo(b.name).role;
  const enemyRole = getBrawlerStaticInfo(enemyName).role;
  const prior = ROLE_PRIOR[myRole]?.[enemyRole] ?? 0;
  const wData = dataDelta !== 0 ? Math.min(0.85, b.matches / 200) : 0;
  return dataDelta + (1 - wData) * prior;
}

export type SortMetric =
  | 'bpScore'
  | 'win_rate'
  | 'pick_rate'
  | 'counterDelta';

export type SortOrder = 'desc' | 'asc';

export const SORT_METRIC_LABELS: Record<SortMetric, string> = {
  bpScore: '綜合分數',
  win_rate: '統計勝率',
  pick_rate: '出場率',
  counterDelta: '對位克制',
};

export function getBrawlerImageUrl(id: number): string {
  return `https://cdn.brawlify.com/brawlers/borderless/${id}.png`;
}

export function getMapImageUrl(eventId: number): string {
  return `https://cdn.brawlify.com/maps/regular/${eventId}.png`;
}

export const MODE_LABELS: Record<
  string,
  {
    label: string;
    iconId: number;
    activeBg: string;
    activeText: string;
    pageBg: string;
    pageGradient: string;
  }
> = {
  knockout: {
    label: '極限淘汰賽',
    iconId: 48000020,
    activeBg: '#F59E0B',
    activeText: '#000000',
    pageBg: '#161106',
    pageGradient:
      'radial-gradient(circle at 12% 0%, rgba(245, 158, 11, 0.28), transparent 45%), radial-gradient(circle at 88% 12%, rgba(251, 191, 36, 0.16), transparent 42%)',
  },
  bounty: {
    label: '搶星大作戰',
    iconId: 48000003,
    activeBg: '#06B6D4',
    activeText: '#000000',
    pageBg: '#05151c',
    pageGradient:
      'radial-gradient(circle at 12% 0%, rgba(6, 182, 212, 0.28), transparent 45%), radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.18), transparent 42%)',
  },
  hotZone: {
    label: '據點搶奪戰',
    iconId: 48000017,
    activeBg: '#E11D48',
    activeText: '#FFFFFF',
    pageBg: '#1a070d',
    pageGradient:
      'radial-gradient(circle at 12% 0%, rgba(225, 29, 72, 0.30), transparent 45%), radial-gradient(circle at 88% 12%, rgba(244, 63, 94, 0.18), transparent 42%)',
  },
  gemGrab: {
    label: '寶石爭奪戰',
    iconId: 48000000,
    activeBg: '#9333EA',
    activeText: '#FFFFFF',
    pageBg: '#12081f',
    pageGradient:
      'radial-gradient(circle at 12% 0%, rgba(147, 51, 234, 0.32), transparent 45%), radial-gradient(circle at 88% 12%, rgba(192, 132, 252, 0.18), transparent 42%)',
  },
  brawlBall: {
    label: '亂鬥足球',
    iconId: 48000005,
    activeBg: '#2563EB',
    activeText: '#FFFFFF',
    pageBg: '#071126',
    pageGradient:
      'radial-gradient(circle at 12% 0%, rgba(37, 99, 235, 0.32), transparent 45%), radial-gradient(circle at 88% 12%, rgba(96, 165, 250, 0.18), transparent 42%)',
  },
  heist: {
    label: '金庫攻防戰',
    iconId: 48000002,
    activeBg: '#EA580C',
    activeText: '#FFFFFF',
    pageBg: '#1b0c05',
    pageGradient:
      'radial-gradient(circle at 12% 0%, rgba(234, 88, 12, 0.30), transparent 45%), radial-gradient(circle at 88% 12%, rgba(251, 146, 60, 0.18), transparent 42%)',
  },
};

export function getModeIconUrl(mode: string): string {
  const id = MODE_LABELS[mode]?.iconId ?? 48000000;
  return `https://cdn.brawlify.com/game-modes/regular/${id}.png`;
}

function wilsonLowerBound(wins: number, total: number, z = 1.96): number {
  if (total <= 0) return 0;
  const p = Math.min(1, Math.max(0, wins / total));
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = p + z2 / (2 * total);
  const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total);
  return Math.max(0, (center - margin) / denom);
}

function computeRawStrength(
  b: BrawlerMapStat,
  counterDelta: number,
  synergyDelta: number,
  banRelief: number
): number {
  if (b.matches <= 0) return 0.45;
  const pickPenalty = Math.max(0, (0.025 - b.pick_rate) * 1.2);
  const adjustedWr = Math.min(
    1,
    Math.max(0, b.win_rate + counterDelta + 0.5 * synergyDelta + banRelief)
  );
  const priorMatches = 40;
  const smoothedTotal = b.matches + priorMatches;
  const smoothedWins = adjustedWr * b.matches + 0.48 * priorMatches;
  return wilsonLowerBound(smoothedWins, smoothedTotal, 1.96) - pickPenalty;
}

function computeDraftOrderMap(
  brawlers: BrawlerMapStat[],
  popularPool: BrawlerMapStat[],
  enemyIds: number[],
  idToName: Map<number, string>
): Map<number, 'first' | 'last'> {
  const result = new Map<number, 'first' | 'last'>();
  if (popularPool.length === 0) return result;

  for (const b of brawlers) {
    if (b.matches < 50) continue;
    const deltas: number[] = [];
    for (const p of popularPool) {
      if (p.id === b.id) continue;
      const d = b.counters[String(p.id)];
      if (d !== undefined) deltas.push(d);
    }
    if (deltas.length < 4) continue;

    const worst = Math.min(...deltas);
    const negDeltas = deltas.filter((d) => d < 0);
    const avgNeg =
      negDeltas.length > 0
        ? negDeltas.reduce((acc, v) => acc + v, 0) / negDeltas.length
        : 0;

    const role = getBrawlerStaticInfo(b.name).role;
    const isSituationalRole =
      role === 'assassin' || role === 'tank' || role === 'artillery';

    // First Pick: (base winrate + matchup stability) * roleWeight * pickWeight
    const stability = Math.max(
      0,
      (b.win_rate - 0.45) * 4 + (0.04 + worst) * 8 + (0.025 + avgNeg) * 6
    );
    const firstRoleWeight = isSituationalRole ? 0.35 : 1.0;
    const pickWeight =
      b.pick_rate >= 0.025 ? 1.0 : b.pick_rate >= 0.008 ? 0.8 : 0.25;
    const firstScore = stability * firstRoleWeight * pickWeight;

    if (firstScore >= 0.35) {
      result.set(b.id, 'first');
      continue;
    }

    // Last Pick: only appears when enemy brawlers have been picked,
    // and heavily weights the actual counter score against those enemies.
    if (enemyIds.length > 0) {
      const enemyDeltas = enemyIds.map((eid) =>
        effectiveCounter(b, eid, idToName.get(eid))
      );
      const avgEnemyCounter =
        enemyDeltas.reduce((acc, v) => acc + v, 0) / enemyDeltas.length;
      const maxEnemyCounter = Math.max(...enemyDeltas);
      const lastRoleWeight = isSituationalRole ? 1.2 : 1.0;
      const lastScore =
        (avgEnemyCounter * 0.7 + Math.max(0, maxEnemyCounter) * 0.3) *
        lastRoleWeight;

      if (avgEnemyCounter >= 0.03 && lastScore >= 0.036) {
        result.set(b.id, 'last');
      }
    }
  }

  return result;
}

/**
 * Normal-Distribution Z-Score Composite Score (Mean = 50, StdDev = 15):
 * Standardizes all brawlers on the map so scores follow N(50, 15^2),
 * clamped to [5.0, 99.0].
 */
export function scoreBrawlersForDraft(
  brawlers: BrawlerMapStat[],
  enemyIds: number[],
  allyIds: number[],
  sortBy: SortMetric = 'bpScore',
  sortOrder: SortOrder = 'desc',
  banIds: number[] = []
): ScoredBrawler[] {
  const pickedSet = new Set([...enemyIds, ...allyIds, ...banIds]);
  const idToName = new Map(brawlers.map((b) => [b.id, b.name]));
  const banSet = new Set(banIds);
  let popularPool = brawlers.filter(
    (x) => !banSet.has(x.id) && x.matches >= 30 && x.pick_rate >= 0.02
  );
  if (popularPool.length < 8) {
    popularPool = [...brawlers]
      .filter((x) => !banSet.has(x.id) && x.matches >= 30)
      .sort((a, b) => b.pick_rate - a.pick_rate)
      .slice(0, 15);
  }
  const draftOrderMap = computeDraftOrderMap(
    brawlers,
    popularPool,
    enemyIds,
    idToName
  );

  const enriched = brawlers.map((b) => {
    let counterDelta = 0;
    if (enemyIds.length > 0) {
      const sum = enemyIds.reduce(
        (acc, eid) => acc + effectiveCounter(b, eid, idToName.get(eid)),
        0
      );
      counterDelta = sum / enemyIds.length;
    }

    let synergyDelta = 0;
    if (allyIds.length > 0) {
      const sum = allyIds.reduce(
        (acc, aid) => acc + (b.synergies[String(aid)] ?? 0),
        0
      );
      synergyDelta = sum / allyIds.length;
    }

    // Ban Relief: if a banned brawler was a counter to this brawler (delta < 0),
    // removing that threat boosts this brawler's composite score.
    let banRelief = 0;
    if (banIds.length > 0) {
      for (const bid of banIds) {
        const delta = b.counters[String(bid)] ?? 0;
        if (delta < 0) {
          banRelief += 0.35 * Math.abs(delta);
        }
      }
      banRelief = Math.min(0.08, banRelief);
    }

    const raw = computeRawStrength(b, counterDelta, synergyDelta, banRelief);
    return { b, counterDelta, synergyDelta, raw };
  });

  const active = enriched.filter(({ b }) => b.matches > 0);
  const n = active.length || 1;
  const mean = active.reduce((acc, x) => acc + x.raw, 0) / n;
  const variance =
    active.reduce((acc, x) => acc + (x.raw - mean) ** 2, 0) / n;
  const stdDev = Math.max(0.005, Math.sqrt(variance));

  return enriched
    .filter(({ b }) => !pickedSet.has(b.id))
    .map(({ b, counterDelta, synergyDelta, raw }) => {
      let normalScore = 0;
      if (b.matches > 0) {
        const z = (raw - mean) / stdDev;
        normalScore = Math.min(99.0, Math.max(5.0, Number((50 + 15 * z).toFixed(1))));
      }
      return {
        ...b,
        bpScore: normalScore,
        counterDelta,
        synergyDelta,
        draftOrder: draftOrderMap.get(b.id) ?? null,
      };
    })
    .sort((a, b) =>
      sortOrder === 'desc' ? b[sortBy] - a[sortBy] : a[sortBy] - b[sortBy]
    )
    .map((b, i) => ({ ...b, sortRank: i }));
}

/**
 * Logistic Match Win Probability Estimator:
 * Combines team base win-rate advantage, intra-team synergy, and head-to-head counters.
 */
export function estimateMatchWinRate(
  brawlerMap: Map<number, BrawlerMapStat>,
  allyIds: number[],
  enemyIds: number[]
): number | null {
  if (allyIds.length === 0 && enemyIds.length === 0) return null;

  const avgBaseAdv = (ids: number[]) => {
    if (ids.length === 0) return 0;
    const sum = ids.reduce((acc, id) => {
      const b = brawlerMap.get(id);
      return acc + (b && b.matches > 0 ? b.win_rate - 0.5 : 0);
    }, 0);
    return sum / ids.length;
  };

  const avgTeamSynergy = (ids: number[]) => {
    if (ids.length < 2) return 0;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < ids.length; i++) {
      const b = brawlerMap.get(ids[i]);
      if (!b) continue;
      for (let j = i + 1; j < ids.length; j++) {
        sum += b.synergies[String(ids[j])] ?? 0;
        count++;
      }
    }
    return count > 0 ? sum / count : 0;
  };

  let matchupAdv = 0;
  if (allyIds.length > 0 && enemyIds.length > 0) {
    let sum = 0;
    let count = 0;
    for (const aid of allyIds) {
      const ally = brawlerMap.get(aid);
      if (!ally) continue;
      for (const eid of enemyIds) {
        const enemy = brawlerMap.get(eid);
        sum += effectiveCounter(ally, eid, enemy?.name);
        count++;
      }
    }
    matchupAdv = count > 0 ? sum / count : 0;
  }

  const allyPower = avgBaseAdv(allyIds) + avgTeamSynergy(allyIds);
  const enemyPower = avgBaseAdv(enemyIds) + avgTeamSynergy(enemyIds);
  const netAdvantage = allyPower - enemyPower + matchupAdv;

  // Logistic curve (k = 8.0)
  const prob = 1 / (1 + Math.exp(-8.0 * netAdvantage));
  return Number((prob * 100).toFixed(1));
}
