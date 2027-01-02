export type ConfidenceTier = 'high' | 'medium' | 'low';

export interface MapIndexEntry {
  event_id: number;
  map_name: string;
  mode: string;
  total_matches: number;
}

export interface MapIndexData {
  updated_at: string;
  total_matches?: number;
  oldest_match_at?: string | null;
  newest_match_at?: string | null;
  maps: MapIndexEntry[];
}

export interface BrawlerMapStat {
  id: number;
  name: string;
  matches: number;
  wins: number;
  win_rate: number;
  wilson_lb: number;
  pick_rate: number;
  confidence: ConfidenceTier;
  counters: Record<string, number>;
  synergies: Record<string, number>;
}

export interface MapDetailData {
  meta: {
    event_id: number;
    map_name: string;
    mode: string;
    updated_at: string;
    total_matches: number;
  };
  brawlers: BrawlerMapStat[];
}

export interface BrawlerTagMeta {
  id: number;
  name: string;
  image_url: string;
  tactical_tags: {
    wall_break: boolean;
    range: string;
    role: string;
  };
  needs_review: boolean;
  rarity?: {
    name: string;
    color: string;
  };
}

export interface ScoredBrawler extends BrawlerMapStat {
  bpScore: number;
  counterDelta: number;
  synergyDelta: number;
  draftOrder?: 'first' | 'last' | null;
  sortRank?: number;
}

export interface PlayerAccessory {
  id: number;
  name: string;
}

export interface PlayerBrawlerInfo {
  id: number;
  name: string;
  power: number;
  rank: number;
  trophies: number;
  highestTrophies: number;
  rankedElo?: number;
  rankedHistory?: { date: string; elo: number }[];
  starPowers: PlayerAccessory[];
  gadgets: PlayerAccessory[];
  gears: PlayerAccessory[];
  hyperCharges?: PlayerAccessory[];
  buffies?: {
    gadget: boolean;
    starPower: boolean;
    hyperCharge: boolean;
  };
}

export interface PlayerProfileData {
  tag: string;
  name: string;
  iconId?: number;
  expLevel?: number;
  expPoints?: number;
  trophies: number;
  highestTrophies: number;
  rankedElo?: number;
  rankedHistory?: { date: string; elo: number }[];
  club?: { tag?: string; name?: string };
  brawlers: PlayerBrawlerInfo[];
  recentStats?: {
    totalBattles: number;
    winRate: number;
    mvpRate: number;
    topBrawlers: {
      id: number;
      name: string;
      count: number;
      wins: number;
    }[];
  } | null;
  trophyHistory?: {
    date: string;
    trophies: number;
  }[];
}
