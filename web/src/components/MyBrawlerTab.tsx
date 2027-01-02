'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BrawlerTagMeta,
  PlayerBrawlerInfo,
  PlayerProfileData,
} from '@/types/brawl';
import { getBrawlerImageUrl } from '@/lib/bpScoring';
import { useBrawlerTint } from '@/lib/colorExtract';
import {
  BrawlerStaticInfo,
  getBrawlerStaticInfo,
  matchesBrawlerSearch,
  ROLE_LABELS,
} from '@/lib/zhTwMap';
import {
  Check,
  Cog,
  Filter,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Trophy,
  User,
  Wrench,
  Zap,
  UserCheck,
  X,
} from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { StarFlowLoader } from '@/components/StarFlowLoader';

const ROLE_EN_LABELS: Record<string, string> = {
  damage_dealer: 'Damage',
  marksman: 'Marksman',
  assassin: 'Assassin',
  tank: 'Tank',
  support: 'Support',
  controller: 'Controller',
  artillery: 'Artillery',
};

interface MyBrawlerTabProps {
  profile: PlayerProfileData | null;
  allBrawlersMeta: BrawlerTagMeta[];
  onProfileLoaded: (data: PlayerProfileData | null) => void;
}

const API_BASE =
  process.env.NEXT_PUBLIC_PLAYER_API_URL || 'http://localhost:8000';

type CountFilter = 'all' | '2' | '1' | '0';
type RosterSort = 'power' | 'trophies' | 'name';
type MeSubTab = 'profile' | 'brawlers';
type HistoryRange = '7d' | '30d' | 'all';

function MyBrawlerCard({
  brawler: b,
  onSelect,
}: {
  brawler: PlayerBrawlerInfo;
  onSelect: (b: PlayerBrawlerInfo) => void;
}) {
  const { lang } = useLang();
  const tintGradient = useBrawlerTint(b.id);
  const displayName = lang === 'zh' ? getBrawlerStaticInfo(b.name).zh : b.name;
  const readyCount =
    (b.gadgets.length >= 2 ? 1 : 0) +
    (b.starPowers.length >= 2 ? 1 : 0) +
    (b.gears.length >= 2 ? 1 : 0);

  const hcCount = b.hyperCharges?.length ?? 0;
  const readinessTitle = `武裝配件 ${b.gadgets.length}/2 • 能力之星 ${b.starPowers.length}/2 • 強化裝置 ${b.gears.length}/2+ • 極限威能 ${hcCount}/1`;

  return (
    <button
      type="button"
      onClick={() => onSelect(b)}
      style={tintGradient ? { backgroundImage: tintGradient } : undefined}
      className="brawl-card flex items-center justify-between gap-3 rounded-2xl bg-[#131b33] p-3.5 text-left transition hover:-translate-y-0.5"
    >
      {/* Left: Portrait + Name (top) + Lv & Trophies (bottom row) */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <img
          src={getBrawlerImageUrl(b.id)}
          alt={b.name}
          className="h-12 w-12 shrink-0 rounded-xl border-2 border-black bg-slate-900 object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-black text-white">{displayName}</div>
          <div className="mt-1 flex items-center gap-2">
            <span
              title={`戰力等級 Lv.${b.power}`}
              className="flex h-[14px] w-[14px] shrink-0 items-center justify-center rounded-full border-2 border-fuchsia-500/80 bg-[#090d1a] text-[10px] font-black leading-none text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            >
              {b.power}
            </span>
            <span className="flex items-center gap-1 font-mono text-sm font-black text-[#FFC800]">
              <img src="/icons/trophy.svg" alt="獎盃" className="h-4 w-4" />
              <span>{b.trophies}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Right: 2x2 Equipment Icons (always shown; missing=gray, missing-1=stacked) */}
      <div
        title={readinessTitle}
        className="grid shrink-0 grid-cols-2 gap-1.5 leading-none"
      >
        {/* Gadget (max 2) */}
        {b.gadgets.length >= 2 ? (
          <img
            src={b.buffies?.gadget ? '/icons/gadget-buffie.svg' : '/icons/gadget.svg'}
            alt="武裝配件"
            title={b.buffies?.gadget ? '武裝配件 2/2（含增益吊飾）' : '武裝配件 2/2'}
            className="h-4 w-4"
          />
        ) : b.gadgets.length === 1 ? (
          <div className="relative h-4 w-4" title="武裝配件 1/2">
            <img
              src={b.buffies?.gadget ? '/icons/gadget-buffie.svg' : '/icons/gadget.svg'}
              alt="武裝配件"
              className="h-4 w-4"
            />
            <img
              src="/icons/gadget.svg"
              alt=""
              className="pointer-events-none absolute top-0 left-1 z-10 h-4 w-4 grayscale opacity-20"
            />
          </div>
        ) : (
          <img
            src="/icons/gadget.svg"
            alt="武裝配件未擁有"
            title="武裝配件 0/2"
            className="h-4 w-4 grayscale opacity-40"
          />
        )}

        {/* Star Power (max 2) */}
        {b.starPowers.length >= 2 ? (
          <img
            src={b.buffies?.starPower ? '/icons/star-power-buffie.svg' : '/icons/star-power.svg'}
            alt="能力之星"
            title={b.buffies?.starPower ? '能力之星 2/2（含增益吊飾）' : '能力之星 2/2'}
            className="h-4 w-4"
          />
        ) : b.starPowers.length === 1 ? (
          <div className="relative h-4 w-4" title="能力之星 1/2">
            <img
              src={b.buffies?.starPower ? '/icons/star-power-buffie.svg' : '/icons/star-power.svg'}
              alt="能力之星"
              className="h-4 w-4"
            />
            <img
              src="/icons/star-power.svg"
              alt=""
              className="pointer-events-none absolute top-0 left-1 z-10 h-4 w-4 grayscale opacity-20"
            />
          </div>
        ) : (
          <img
            src="/icons/star-power.svg"
            alt="能力之星未擁有"
            title="能力之星 0/2"
            className="h-4 w-4 grayscale opacity-40"
          />
        )}

        {/* Gear (max 2+) */}
        {b.gears.length >= 2 ? (
          <img
            src="/icons/gear.svg"
            alt="強化裝置"
            title={`強化裝置 ${b.gears.length}`}
            className="h-4 w-4"
          />
        ) : b.gears.length === 1 ? (
          <div className="relative h-4 w-4" title="強化裝置 1/2+">
            <img src="/icons/gear.svg" alt="強化裝置" className="h-4 w-4" />
            <img
              src="/icons/gear.svg"
              alt=""
              className="pointer-events-none absolute top-0 left-1 z-10 h-4 w-4 grayscale opacity-20"
            />
          </div>
        ) : (
          <img
            src="/icons/gear.svg"
            alt="強化裝置未擁有"
            title="強化裝置 0"
            className="h-4 w-4 grayscale opacity-40"
          />
        )}

        {/* Hypercharge (max 1) */}
        {hcCount >= 1 ? (
          <img
            src={b.buffies?.hyperCharge ? '/icons/hypercharge-buffie.svg' : '/icons/hypercharge.svg'}
            alt="極限威能"
            title={b.buffies?.hyperCharge ? '極限威能 1/1（含增益吊飾）' : '極限威能 1/1'}
            className="h-4 w-4"
          />
        ) : (
          <img
            src="/icons/hypercharge.svg"
            alt="極限威能未擁有"
            title="極限威能 0/1"
            className="h-4 w-4 grayscale opacity-40"
          />
        )}
      </div>
    </button>
  );
}

export function MyBrawlerTab({
  profile,
  allBrawlersMeta,
  onProfileLoaded,
}: MyBrawlerTabProps) {
  const { lang, t } = useLang();
  const totalBrawlerCount = allBrawlersMeta.length;
  const [tagInput, setTagInput] = useState(profile?.tag ?? '');
  const [subTab, setSubTab] = useState<MeSubTab>('profile');
  const [historyRange, setHistoryRange] = useState<HistoryRange>('30d');
  const [savedTags, setSavedTags] = useState<{ tag: string; name: string }[]>(
    () => {
      if (typeof window === 'undefined') return [];
      try {
        const raw = localStorage.getItem('banstar_tracked_tags');
        return raw ? JSON.parse(raw) : [];
      } catch {
        return [];
      }
    }
  );
  const [viewingProfile, setViewingProfile] =
    useState<PlayerProfileData | null>(profile);
  const activeProfile = viewingProfile ?? profile;
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<
    'all' | 'max' | 'not_max' | 'locked'
  >('all');
  const [gadgetCounts, setGadgetCounts] = useState<number[]>([]);
  const [spCounts, setSpCounts] = useState<number[]>([]);
  const [gearCounts, setGearCounts] = useState<number[]>([]);
  const [hcCounts, setHcCounts] = useState<number[]>([]);
  const [buffieFilters, setBuffieFilters] = useState<('none' | 'gadget' | 'starPower' | 'hyperCharge')[]>([]);
  const [selectedRarities, setSelectedRarities] = useState<string[]>([]);
  const rarityById = useMemo(() => {
    const m = new Map<number, string>();
    for (const b of allBrawlersMeta) {
      if (b.rarity?.name) m.set(b.id, b.rarity.name);
    }
    return m;
  }, [allBrawlersMeta]);
  const [selectedRoles, setSelectedRoles] = useState<BrawlerStaticInfo['role'][]>([]);
  const [rosterSort, setRosterSort] = useState<RosterSort>('power');
  const [selectedBrawler, setSelectedBrawler] = useState<PlayerBrawlerInfo | null>(null);
  const [showTagSearch, setShowTagSearch] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [rankedHistory, setRankedHistory] = useState<{ date: string; elo: number }[]>([]);
  const [equipMeta, setEquipMeta] = useState<
    Record<number, { imageUrl?: string; description?: string }>
  >({});

  useEffect(() => {
    if (!selectedBrawler || Object.keys(equipMeta).length > 0) return;
    fetch('https://api.brawlapi.com/v1/brawlers')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.list) return;
        const next: Record<number, { imageUrl?: string; description?: string }> = {};
        for (const br of data.list) {
          for (const g of br.gadgets ?? []) {
            if (g.id) next[g.id] = { imageUrl: g.imageUrl, description: g.description };
          }
          for (const sp of br.starPowers ?? []) {
            if (sp.id) next[sp.id] = { imageUrl: sp.imageUrl, description: sp.description };
          }
        }
        setEquipMeta(next);
      })
      .catch(() => {});
  }, [selectedBrawler, equipMeta]);

  useEffect(() => {
    if (!activeProfile?.tag) return;
    const cleanTag = String(activeProfile.tag).replace(/^#/, '');
    const storageKey = `banstar_ranked_history_${cleanTag}`;
    try {
      const raw = localStorage.getItem(storageKey);
      const localHist: { date: string; elo: number }[] = raw ? JSON.parse(raw) : [];
      const merged = new Map<string, number>();
      for (const item of activeProfile.rankedHistory ?? []) {
        merged.set(item.date, item.elo);
      }
      for (const item of localHist) {
        merged.set(item.date, item.elo);
      }
      if (typeof activeProfile.rankedElo === 'number' && activeProfile.rankedElo > 0) {
        const today = new Date().toISOString().slice(0, 10);
        merged.set(today, activeProfile.rankedElo);
      }
      const next = Array.from(merged.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, elo]) => ({ date, elo }));
      localStorage.setItem(storageKey, JSON.stringify(next));
      setRankedHistory(next);
    } catch {
      setRankedHistory(activeProfile.rankedHistory ?? []);
    }
  }, [activeProfile?.tag, activeProfile?.rankedElo, activeProfile?.rankedHistory]);

  useEffect(() => {
    if (!selectedBrawler) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBrawler(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBrawler]);

  const handleTagChange = (raw: string) => {
    const sanitized = raw.toUpperCase().replace(/[^#A-Z0-9]/g, '');
    setTagInput(sanitized);
  };

  const fetchPlayerByTag = async (
    rawTag: string,
    setAsPrimary = false
  ) => {
    const cleaned = rawTag.trim().toUpperCase();
    if (!cleaned) return;
    const normalized = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;

    setLoading(true);
    setErrorMsg(null);
    try {
      const resp = await fetch(
        `${API_BASE}/api/player/${encodeURIComponent(normalized)}`
      );
      const data: PlayerProfileData & { error?: string } = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || `查詢失敗 (${resp.status})`);
      } else {
        setViewingProfile(data);
        setTagInput(data.tag);
        if (!profile || setAsPrimary || profile.tag === data.tag) {
          onProfileLoaded(data);
        }
        setSavedTags((prev) => {
          const filtered = prev.filter((item) => item.tag !== data.tag);
          const next = [{ tag: data.tag, name: data.name }, ...filtered].slice(
            0,
            5
          );
          if (typeof window !== 'undefined') {
            localStorage.setItem('banstar_tracked_tags', JSON.stringify(next));
          }
          return next;
        });
      }
    } catch {
      setErrorMsg(
        '無法連線至查詢伺服器，請確認已開啟 `py -m src.api_server`。'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchPlayerByTag(tagInput, !profile);
  };

  const toggleRole = (role: BrawlerStaticInfo['role']) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const matchCountFilter = (count: number, filter: CountFilter) => {
    if (filter === 'all') return true;
    if (filter === '2') return count >= 2;
    if (filter === '1') return count === 1;
    return count === 0;
  };

  const lockedBrawlers = useMemo(() => {
    if (!activeProfile) return [];
    const unlockedIds = new Set(activeProfile.brawlers.map((b) => b.id));
    return allBrawlersMeta
      .filter((m) => !unlockedIds.has(m.id))
      .filter((m) => {
        if (selectedRoles.length > 0) {
          const role = getBrawlerStaticInfo(m.name, m.tactical_tags).role;
          if (!selectedRoles.includes(role)) return false;
        }
        if (selectedRarities.length > 0) {
          const rName = m.rarity?.name ?? '';
          if (!selectedRarities.includes(rName)) return false;
        }
        if (searchQuery.trim() && !matchesBrawlerSearch(m.name, searchQuery)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeProfile, allBrawlersMeta, selectedRoles, searchQuery]);

  const totalLockedCount = useMemo(() => {
    if (!activeProfile) return 0;
    const unlockedIds = new Set(activeProfile.brawlers.map((b) => b.id));
    return allBrawlersMeta.filter((m) => !unlockedIds.has(m.id)).length;
  }, [activeProfile, allBrawlersMeta]);

  const filteredBrawlers = useMemo(() => {
    if (!activeProfile || levelFilter === 'locked') return [];
    return activeProfile.brawlers
      .filter((b) => {
        if (levelFilter === 'max' && b.power < 11) return false;
        if (levelFilter === 'not_max' && b.power >= 11) return false;
        if (gadgetCounts.length > 0 && !gadgetCounts.includes(b.gadgets.length)) return false;
        if (spCounts.length > 0 && !spCounts.includes(b.starPowers.length)) return false;
        if (gearCounts.length > 0 && !gearCounts.includes(b.gears.length)) return false;
        const hcLen = b.hyperCharges?.length ?? 0;
        if (hcCounts.length > 0 && !hcCounts.includes(hcLen)) return false;
        if (buffieFilters.length > 0) {
          const hasNone = !b.buffies?.gadget && !b.buffies?.starPower && !b.buffies?.hyperCharge;
          const matchesBuffie = buffieFilters.some((f) => {
            if (f === 'none') return hasNone;
            if (f === 'gadget') return Boolean(b.buffies?.gadget);
            if (f === 'starPower') return Boolean(b.buffies?.starPower);
            if (f === 'hyperCharge') return Boolean(b.buffies?.hyperCharge);
            return false;
          });
          if (!matchesBuffie) return false;
        }

        if (selectedRoles.length > 0) {
          const role = getBrawlerStaticInfo(b.name).role;
          if (!selectedRoles.includes(role)) return false;
        }
        if (selectedRarities.length > 0) {
          const rName = rarityById.get(b.id) ?? '';
          if (!selectedRarities.includes(rName)) return false;
        }

        if (searchQuery.trim() && !matchesBrawlerSearch(b.name, searchQuery)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (rosterSort === 'trophies') return b.trophies - a.trophies;
        if (rosterSort === 'name') return a.name.localeCompare(b.name);
        return b.power - a.power || b.trophies - a.trophies;
      });
  }, [
    activeProfile,
    levelFilter,
    gadgetCounts,
    spCounts,
    gearCounts,
    hcCounts,
    buffieFilters,
    selectedRarities,
    rarityById,
    selectedRoles,
    searchQuery,
    rosterSort,
  ]);

  const maxCount = useMemo(
    () => activeProfile?.brawlers.filter((b) => b.power >= 11).length ?? 0,
    [activeProfile]
  );

  const hasAnyFilter =
    levelFilter !== 'all' ||
    gadgetCounts.length > 0 ||
    spCounts.length > 0 ||
    gearCounts.length > 0 ||
    hcCounts.length > 0 ||
    buffieFilters.length > 0 ||
    selectedRarities.length > 0 ||
    selectedRoles.length > 0;

  return (
    <div className="space-y-6">
      {/* Player Tag Lookup Panel */}
      <section className="brawl-panel rounded-2xl bg-[#131b33] p-3.5 sm:p-4">
        {showTagSearch && (
        <form
          onSubmit={handleLookup}
          className="mb-3 flex flex-col gap-3 border-b border-slate-800 pb-3 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <UserCheck className="absolute left-3.5 top-3 h-4 w-4 text-[#00E5FF]" />
            <input
              type="text"
              lang="en"
              inputMode="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              value={tagInput}
              onChange={(e) => handleTagChange(e.target.value)}
              placeholder={t('輸入 Player Tag（例：#2PP，僅限英文與數字）', 'Enter Player Tag (e.g. #2PP, alphanumeric only)')}
              className="w-full rounded-xl border-2 border-black bg-[#090d1a] py-2.5 pl-10 pr-4 font-mono text-sm font-bold uppercase text-white placeholder-slate-500 focus:border-[#00E5FF] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="brawl-btn flex-1 rounded-xl bg-[#FFC800] px-3 py-2 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-50 sm:flex-none sm:px-5 sm:py-2.5 sm:text-sm"
            >
              {loading ? t('查詢中...', 'Searching...') : t('查詢', 'Search')}
            </button>
            {profile && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onProfileLoaded(null);
                    setViewingProfile(null);
                    setTagInput('');
                  }}
                  className="brawl-btn inline-flex items-center justify-center gap-1 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 sm:px-4 sm:py-2.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('清除', 'Clear')}</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    fetchPlayerByTag(
                      (viewingProfile ?? profile).tag,
                      (viewingProfile ?? profile).tag === profile.tag
                    )
                  }
                  title={t('手動刷新目前玩家資料', 'Refresh current player data')}
                  className="brawl-btn inline-flex items-center justify-center gap-1 rounded-xl bg-[#1e293b] px-3 py-2 text-xs font-bold text-[#00E5FF] hover:bg-[#273549] disabled:opacity-50 sm:px-4 sm:py-2.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>{t('刷新', 'Refresh')}</span>
                </button>
              </>
            )}
          </div>
        </form>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowTagSearch((p) => !p)}
            title={t('搜尋 Player Tag', 'Search Player Tag')}
            aria-label={t('搜尋 Player Tag', 'Search Player Tag')}
            className={`brawl-btn inline-flex h-8 w-8 items-center justify-center rounded-lg transition ${
              showTagSearch
                ? 'bg-[#00E5FF] text-black'
                : 'bg-[#1e293b] text-[#00E5FF] hover:bg-[#273549]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
          </button>
          {activeProfile && !showTagSearch && (
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                fetchPlayerByTag(
                  activeProfile.tag,
                  activeProfile.tag === profile?.tag
                )
              }
              title={t('手動刷新目前玩家資料', 'Refresh current player data')}
              className="brawl-btn inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[#1e293b] px-2.5 text-xs font-bold text-[#00E5FF] hover:bg-[#273549] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('刷新', 'Refresh')}</span>
            </button>
          )}
          {savedTags.length > 0 && (
            <>
            {[...savedTags]
              .sort((a, b) => (a.tag === profile?.tag ? -1 : b.tag === profile?.tag ? 1 : 0))
              .map((item) => {
              const isPrimary = profile?.tag === item.tag;
              const isViewing = (viewingProfile ?? profile)?.tag === item.tag;
              return (
                <div
                  key={item.tag}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 transition ${
                    isViewing
                      ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-white'
                      : 'border-slate-700 bg-[#090d1a] text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => fetchPlayerByTag(item.tag, false)}
                    className="font-bold hover:text-[#00E5FF]"
                  >
                    {item.name}
                  </button>
                  {isPrimary && (
                    <span className="rounded bg-[#FFC800] px-1.5 py-0.5 text-[9px] font-black text-black">
                      {t('本人', 'Me')}
                    </span>
                  )}
                </div>
              );
            })}
            </>
          )}
        </div>

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300">
            {errorMsg}
          </div>
        )}

      </section>

      {activeProfile && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('profile')}
              className={`brawl-btn rounded-xl px-4 py-2 text-xs font-black transition ${
                subTab === 'profile'
                  ? 'bg-[#FFC800] text-black'
                  : 'bg-[#131b33] text-slate-300 hover:bg-[#1e293b]'
              }`}
            >
              PROFILE
            </button>
            <button
              type="button"
              onClick={() => setSubTab('brawlers')}
              className={`brawl-btn rounded-xl px-4 py-2 text-xs font-black transition ${
                subTab === 'brawlers'
                  ? 'bg-[#00E5FF] text-black'
                  : 'bg-[#131b33] text-slate-300 hover:bg-[#1e293b]'
              }`}
            >
              My Brawler
            </button>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
            {t('已解鎖', 'Unlocked')} {activeProfile.brawlers.length}
            {totalBrawlerCount > 0 ? `/${totalBrawlerCount}` : ''} {t('隻 • 滿等 Lv.11：', ' • Max Lv.11: ')}
            {maxCount} {t('隻', '')}
          </div>
        </div>
      )}

      {activeProfile && loading && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[110] flex flex-col items-center justify-center gap-3 bg-slate-950/75 backdrop-blur-sm"
        >
          <StarFlowLoader className="h-10 w-10" />
          <span className="text-sm font-bold tracking-wide text-slate-200">
            {t('正在載入中...', 'Loading...')}
          </span>
        </div>
      )}

      {activeProfile && subTab === 'profile' && (
        <section className={`brawl-panel rounded-2xl bg-[#131b33] p-5 transition-opacity duration-200 ${loading ? 'pointer-events-none opacity-50' : 'opacity-100'}`}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <img
                src={`https://cdn.brawlify.com/profile-icons/regular/${activeProfile.iconId ?? 28000000}.png`}
                alt={activeProfile.name}
                className="h-16 w-16 rounded-2xl border-2 border-black bg-[#090d1a] object-cover shadow-[0_3px_0_#000]"
              />
              <div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-2xl font-black text-white">{activeProfile.name}</h2>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {activeProfile.tag}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-bold text-slate-300">
                  {activeProfile.expLevel !== undefined && (
                    <span className="rounded-lg border border-black bg-[#090d1a] px-2 py-0.5 text-[#00E5FF]">
                      Lv.{activeProfile.expLevel} ({(activeProfile.expPoints ?? 0).toLocaleString()} EXP)
                    </span>
                  )}
                  <span className="rounded-lg border border-black bg-[#090d1a] px-2 py-0.5 text-amber-300">
                    {t('戰隊：', 'Club: ')}{activeProfile.club?.name || t('無戰隊', 'None')}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border-2 border-black bg-[#090d1a] px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">{t('總獎盃 / 最高', 'Trophies / Best')}</div>
                <div className="mt-0.5 flex flex-wrap items-baseline justify-center gap-x-1 text-sm font-black text-[#FFC800]">
                  <span>{activeProfile.trophies.toLocaleString()}</span>
                  <span className="text-xs font-semibold text-slate-400">
                    / {activeProfile.highestTrophies.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border-2 border-black bg-[#090d1a] px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">
                  {t(`近 ${activeProfile.recentStats?.totalBattles ?? 25} 場勝率`, `Last ${activeProfile.recentStats?.totalBattles ?? 25} Win Rate`)}
                </div>
                <div className="mt-0.5 text-base font-black text-[#84cc16]">
                  {activeProfile.recentStats ? `${activeProfile.recentStats.winRate}%` : '--'}
                </div>
              </div>
              <div className="rounded-xl border-2 border-black bg-[#090d1a] px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">{t('MVP 率', 'MVP Rate')}</div>
                <div className="mt-0.5 text-base font-black text-[#00E5FF]">
                  {activeProfile.recentStats ? `${activeProfile.recentStats.mvpRate}%` : '--'}
                </div>
              </div>
            </div>
          </div>

          {activeProfile.recentStats && activeProfile.recentStats.topBrawlers.length > 0 && (
            <div className="mt-5 border-t-2 border-black/50 pt-4">
              <div className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                {t(`近期常用角色（近 ${activeProfile.recentStats.totalBattles} 場）`, `Recent Top Brawlers (Last ${activeProfile.recentStats.totalBattles})`)}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {activeProfile.recentStats.topBrawlers.map((tb) => {
                  const zh = getBrawlerStaticInfo(tb.name).zh;
                  const wr = tb.count > 0 ? Math.round((tb.wins / tb.count) * 100) : 0;
                  return (
                    <div
                      key={tb.id}
                      className="flex items-center gap-2.5 rounded-xl border-2 border-black bg-[#090d1a] p-2"
                    >
                      <img
                        src={getBrawlerImageUrl(tb.id)}
                        alt={tb.name}
                        className="h-10 w-10 rounded-lg border border-black object-cover"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-black text-white">{lang === 'zh' ? zh : tb.name}</div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          {tb.count} {t('場', 'games')} · <span className="text-[#84cc16]">{wr}% {t('勝', 'WR')}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {(viewingProfile ?? profile)?.trophyHistory &&
            ((viewingProfile ?? profile)?.trophyHistory?.length ?? 0) > 0 &&
            (() => {
              const allHist = (viewingProfile ?? profile)!.trophyHistory!;
              const hist =
                historyRange === '7d'
                  ? allHist.slice(-7)
                  : historyRange === '30d'
                    ? allHist.slice(-30)
                    : allHist;
              const vals = hist.map((h) => h.trophies);
              const minVal = Math.min(...vals);
              const maxVal = Math.max(...vals);
              const span = Math.max(1, maxVal - minVal);
              const w = 540;
              const h = 136;
              const padX = 28;
              const padTop = 22;
              const padBottom = 22;
              const pts = hist.map((item, idx) => {
                const x =
                  hist.length === 1
                    ? w / 2
                    : padX + (idx / (hist.length - 1)) * (w - padX * 2);
                const y =
                  h -
                  padBottom -
                  ((item.trophies - minVal) / span) * (h - padTop - padBottom);
                return { x, y, ...item };
              });
              const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
              const maxLabels = 6;
              const step = Math.max(1, Math.ceil((pts.length - 1) / (maxLabels - 1)));
              const showLabel = (i: number) =>
                i === 0 || i === pts.length - 1 || i % step === 0;

              return (
                <div className="mt-5 border-t-2 border-black/50 pt-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold uppercase tracking-wider text-cyan-300">
                      {t('歷史獎盃變化', 'Trophy History')}
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: '7d', label: t('7天', '7D') },
                          { id: '30d', label: t('30天', '30D') },
                          { id: 'all', label: t('全部', 'All') },
                        ] as { id: HistoryRange; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHistoryRange(opt.id)}
                          className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                            historyRange === opt.id
                              ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                              : 'border-slate-700 bg-[#090d1a] text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                    <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full overflow-visible">
                      {pts.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#FFC800"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polyline}
                        />
                      )}
                      {pts.map((p, i) => (
                        <g key={p.date}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={i === pts.length - 1 ? 5 : 3.5}
                            fill={i === pts.length - 1 ? '#00E5FF' : '#FFC800'}
                            stroke="#000"
                            strokeWidth="1.5"
                          >
                            <title>{`${p.date}: ${p.trophies.toLocaleString()} 杯`}</title>
                          </circle>
                          {showLabel(i) && (
                            <>
                              <text
                                x={p.x}
                                y={p.y - 9}
                                textAnchor="middle"
                                fill="#e2e8f0"
                                fontSize="10"
                                fontWeight="700"
                              >
                                {p.trophies.toLocaleString()}
                              </text>
                              <text
                                x={p.x}
                                y={h - 4}
                                textAnchor="middle"
                                fill="#94a3b8"
                                fontSize="9"
                              >
                                {p.date.slice(5).replace('-', '/')}
                              </text>
                            </>
                          )}
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>
              );
            })()}

          {rankedHistory.length > 0 &&
            (() => {
              const hist =
                historyRange === '7d'
                  ? rankedHistory.slice(-7)
                  : historyRange === '30d'
                    ? rankedHistory.slice(-30)
                    : rankedHistory;
              const vals = hist.map((h) => h.elo);
              const minVal = Math.min(...vals);
              const maxVal = Math.max(...vals);
              const span = Math.max(1, maxVal - minVal);
              const w = 540;
              const h = 136;
              const padX = 28;
              const padTop = 22;
              const padBottom = 22;
              const pts = hist.map((item, idx) => {
                const x =
                  hist.length === 1
                    ? w / 2
                    : padX + (idx / (hist.length - 1)) * (w - padX * 2);
                const y =
                  h -
                  padBottom -
                  ((item.elo - minVal) / span) * (h - padTop - padBottom);
                return { x, y, ...item };
              });
              const polyline = pts.map((p) => `${p.x},${p.y}`).join(' ');
              const maxLabels = 6;
              const step = Math.max(1, Math.ceil((pts.length - 1) / (maxLabels - 1)));
              const showLabel = (i: number) =>
                i === 0 || i === pts.length - 1 || i % step === 0;

              return (
                <div className="mt-5 border-t-2 border-black/50 pt-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold uppercase tracking-wider text-fuchsia-300">
                      {t('排位積分變化', 'Ranked ELO History')}
                    </span>
                  </div>
                  <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                    <svg viewBox={`0 0 ${w} ${h}`} className="h-32 w-full overflow-visible">
                      {pts.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#D946EF"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={polyline}
                        />
                      )}
                      {pts.map((p, i) => (
                        <g key={p.date}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={i === pts.length - 1 ? 5 : 3.5}
                            fill={i === pts.length - 1 ? '#00E5FF' : '#D946EF'}
                            stroke="#000"
                            strokeWidth="1.5"
                          >
                            <title>{`${p.date}: ${p.elo.toLocaleString()} ELO`}</title>
                          </circle>
                          {showLabel(i) && (
                            <>
                              <text
                                x={p.x}
                                y={p.y - 9}
                                textAnchor="middle"
                                className="fill-slate-200 text-[10px] font-bold"
                              >
                                {p.elo.toLocaleString()}
                              </text>
                              <text
                                x={p.x}
                                y={h - 4}
                                textAnchor="middle"
                                className="fill-slate-400 text-[9px] font-semibold"
                              >
                                {p.date.slice(5)}
                              </text>
                            </>
                          )}
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>
              );
            })()}
        </section>
      )}

      {activeProfile && subTab === 'brawlers' && (
        <>
          {/* Multi-Filter & Sort Bar */}
          <div className="brawl-panel space-y-3 rounded-2xl bg-[#131b33] p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 items-center gap-2 lg:max-w-sm">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('搜尋英雄（支援中英文）', 'Search brawlers (EN / ZH)')}
                    className="w-full rounded-xl border-2 border-black bg-[#090d1a] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilterModal(true)}
                  title={t('篩選條件', 'Filters')}
                  className={`brawl-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-black transition ${
                    levelFilter !== 'all' ||
                    gadgetCounts.length > 0 ||
                    spCounts.length > 0 ||
                    gearCounts.length > 0 ||
                    hcCounts.length > 0 ||
                    buffieFilters.length > 0 ||
                    selectedRoles.length > 0 ||
                    selectedRarities.length > 0
                      ? 'bg-[#00E5FF] text-black'
                      : 'bg-[#1e293b] text-slate-200 hover:bg-[#273549]'
                  }`}
                >
                  <Filter className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">{t('排序：', 'Sort:')}</span>
                {(
                  [
                    { key: 'power', label: t('等級', 'Power') },
                    { key: 'trophies', label: t('獎盃', 'Trophies') },
                    { key: 'name', label: t('名稱', 'Name') },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setRosterSort(s.key)}
                    className={`brawl-btn rounded-lg px-2.5 py-1.5 font-bold ${
                      rosterSort === s.key
                        ? 'bg-[#FFC800] text-black'
                        : 'bg-[#1e293b] text-slate-300 hover:bg-[#273549]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Simplified Click-to-Expand Roster Grid (or Locked Brawlers) */}
          <section className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {levelFilter === 'locked'
              ? lockedBrawlers.map((m) => (
                  <div
                    key={m.id}
                    className="brawl-card flex items-center justify-between gap-3 rounded-2xl bg-[#090d1a] p-3.5 opacity-75"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={getBrawlerImageUrl(m.id)}
                        alt={m.name}
                        className="h-12 w-12 shrink-0 rounded-xl border-2 border-black bg-slate-900 object-cover grayscale"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black text-slate-300">
                          {m.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {ROLE_LABELS[getBrawlerStaticInfo(m.name, m.tactical_tags).role]}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-xl border-2 border-black bg-slate-800 px-2.5 py-1 text-xs font-black text-slate-400">
                      {t('未解鎖', 'Locked')}
                    </span>
                  </div>
                ))
              : filteredBrawlers.map((b) => (
                  <MyBrawlerCard
                    key={b.id}
                    brawler={b}
                    onSelect={setSelectedBrawler}
                  />
                ))}
        </section>
        </>
      )}

      {/* Expanded Detail Modal */}
      {showFilterModal && activeProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowFilterModal(false)}
        >
          <div
            className="brawl-panel w-full max-w-2xl space-y-4 rounded-2xl bg-[#131b33] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-white">
                <Filter className="h-4 w-4 text-[#00E5FF]" />
                <span>{t('篩選條件', 'Filters')}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowFilterModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Level Filter */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { key: 'all', label: `${t('已解鎖', 'Unlocked')} (${activeProfile.brawlers.length})` },
                  { key: 'max', label: `${t('已滿 11 等', 'Max Lv.11')} (${maxCount})` },
                  {
                    key: 'not_max',
                    label: `${t('未滿 11 等', 'Under Lv.11')} (${activeProfile.brawlers.length - maxCount})`,
                  },
                  { key: 'locked', label: `${t('未解鎖', 'Locked')} (${totalLockedCount})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  onClick={() => setLevelFilter(item.key)}
                  className={`brawl-btn rounded-lg px-3 py-1.5 font-bold ${
                    levelFilter === item.key
                      ? 'bg-[#00E5FF] text-black'
                      : 'bg-[#1e293b] text-slate-300 hover:bg-[#273549]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Granular Accessory Filters */}
            <div className="space-y-2.5 border-t-2 border-black/50 pt-3 text-xs">
              {/* Gadgets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-emerald-300">{t('武裝配件：', 'Gadgets:')}</span>
                {[0, 1, 2].map((n) => {
                  const active = gadgetCounts.includes(n);
                  return (
                    <button
                      key={n}
                      onClick={() =>
                        setGadgetCounts((prev) =>
                          prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
                        )
                      }
                      className={`rounded-md border px-2 py-0.5 font-semibold ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-700 bg-[#0f172a] text-slate-400'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
                <span className="text-slate-400">{t('個', '')}</span>
              </div>

              {/* Star Powers */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#FFC800]">{t('能力之星：', 'Star Powers:')}</span>
                {[0, 1, 2].map((n) => {
                  const active = spCounts.includes(n);
                  return (
                    <button
                      key={n}
                      onClick={() =>
                        setSpCounts((prev) =>
                          prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
                        )
                      }
                      className={`rounded-md border px-2 py-0.5 font-semibold ${
                        active
                          ? 'border-[#FFC800] bg-[#FFC800]/20 text-[#FFC800]'
                          : 'border-slate-700 bg-[#0f172a] text-slate-400'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
                <span className="text-slate-400">{t('個', '')}</span>
              </div>

              {/* Gears */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#00E5FF]">{t('強化裝置：', 'Gears:')}</span>
                {[0, 1, 2, 3, 4, 5, 6].map((n) => {
                  const active = gearCounts.includes(n);
                  return (
                    <button
                      key={n}
                      onClick={() =>
                        setGearCounts((prev) =>
                          prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
                        )
                      }
                      className={`rounded-md border px-2 py-0.5 font-semibold ${
                        active
                          ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                          : 'border-slate-700 bg-[#0f172a] text-slate-400'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
                <span className="text-slate-400">{t('個', '')}</span>
              </div>

              {/* Hypercharges */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-fuchsia-400">{t('極限威能：', 'Hypercharge:')}</span>
                {[0, 1].map((n) => {
                  const active = hcCounts.includes(n);
                  return (
                    <button
                      key={n}
                      onClick={() =>
                        setHcCounts((prev) =>
                          prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
                        )
                      }
                      className={`rounded-md border px-2 py-0.5 font-semibold ${
                        active
                          ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                          : 'border-slate-700 bg-[#0f172a] text-slate-400'
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
                <span className="text-slate-400">{t('個', '')}</span>
              </div>

              {/* Buffies */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="bg-gradient-to-r from-cyan-200 via-pink-200 to-amber-200 bg-clip-text font-semibold text-transparent">
                  {t('增益吊飾：', 'Buffies:')}
                </span>
                {(
                  [
                    { key: 'none', label: t('無', 'None') },
                    { key: 'gadget', label: t('武裝配件', 'Gadget') },
                    { key: 'starPower', label: t('能力之星', 'Star Power') },
                    { key: 'hyperCharge', label: t('極限威能', 'Hypercharge') },
                  ] as const
                ).map((opt) => {
                  const active = buffieFilters.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      onClick={() =>
                        setBuffieFilters((prev) =>
                          prev.includes(opt.key) ? prev.filter((x) => x !== opt.key) : [...prev, opt.key]
                        )
                      }
                      className={`rounded-md border px-2 py-0.5 font-semibold ${
                        active
                          ? 'border-pink-300/70 bg-pink-400/15 text-pink-200'
                          : 'border-slate-700 bg-[#0f172a] text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rarity Filter */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2.5 text-xs">
              <span className="font-semibold text-slate-300">{t('稀有度：', 'Rarity:')}</span>
              {[
                { key: 'Common', zh: '初始', activeCls: 'border-sky-300 bg-sky-400/20 text-sky-200' },
                { key: 'Rare', zh: '稀有', activeCls: 'border-emerald-400 bg-emerald-500/20 text-emerald-200' },
                { key: 'Super Rare', zh: '超稀有', activeCls: 'border-blue-400 bg-blue-500/20 text-blue-200' },
                { key: 'Epic', zh: '史詩', activeCls: 'border-purple-400 bg-purple-500/20 text-purple-200' },
                { key: 'Mythic', zh: '神話', activeCls: 'border-red-400 bg-red-500/20 text-red-200' },
                { key: 'Legendary', zh: '傳奇', activeCls: 'border-yellow-400 bg-yellow-400/20 text-yellow-200' },
                {
                  key: 'Ultra Legendary',
                  zh: '超凡',
                  activeCls: 'border-fuchsia-400 bg-gradient-to-r from-cyan-400/25 via-fuchsia-400/25 to-amber-400/25 text-fuchsia-200',
                },
              ].map((r) => {
                const active = selectedRarities.includes(r.key);
                return (
                  <button
                    key={r.key}
                    onClick={() =>
                      setSelectedRarities((prev) =>
                        prev.includes(r.key) ? prev.filter((x) => x !== r.key) : [...prev, r.key]
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                      active
                        ? r.activeCls
                        : 'border-slate-700 bg-[#0f172a] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lang === 'zh' ? r.zh : r.key}
                  </button>
                );
              })}
            </div>

            {/* Role Filter */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2.5 text-xs">
              <span className="font-semibold text-slate-300">{t('定位：', 'Role:')}</span>
              {(Object.keys(ROLE_LABELS) as BrawlerStaticInfo['role'][]).map((role) => {
                const active = selectedRoles.includes(role);
                return (
                  <button
                    key={role}
                    onClick={() => toggleRole(role)}
                    className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                      active
                        ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                        : 'border-slate-700 bg-[#0f172a] text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    {lang === 'zh' ? ROLE_LABELS[role] : (ROLE_EN_LABELS[role] ?? role)}
                  </button>
                );
              })}
              {hasAnyFilter && (
                <button
                  onClick={() => {
                    setLevelFilter('all');
                    setGadgetCounts([]);
                    setSpCounts([]);
                    setGearCounts([]);
                    setHcCounts([]);
                    setBuffieFilters([]);
                    setSelectedRoles([]);
                    setSelectedRarities([]);
                  }}
                  className="ml-auto text-xs font-semibold text-[#00E5FF] hover:underline"
                >
                  {t('重設篩選', 'Reset Filters')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedBrawler && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedBrawler.name}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setSelectedBrawler(null)}
        >
          <div
            className="brawl-panel w-full max-w-md rounded-2xl bg-[#0d1424] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3.5">
                <img
                  src={getBrawlerImageUrl(selectedBrawler.id)}
                  alt={selectedBrawler.name}
                  className="h-16 w-16 rounded-xl border-2 border-black bg-slate-900 object-cover"
                />
                <div>
                  <h3 className="text-xl font-black text-white">
                    {lang === 'zh' ? getBrawlerStaticInfo(selectedBrawler.name).zh : selectedBrawler.name}
                  </h3>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 font-bold text-[#FFC800]">
                      Lv.{selectedBrawler.power}
                    </span>
                    <span className="flex items-center gap-1 text-slate-300">
                      <img src="/icons/trophy.svg" alt="獎盃" className="h-4 w-4" />
                      <span>
                        {selectedBrawler.trophies}（{t('最高', 'Best')} {selectedBrawler.highestTrophies}）
                      </span>
                    </span>
                  </div>
                </div>
              </div>
              <button
                aria-label={t('關閉', 'Close')}
                onClick={() => setSelectedBrawler(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                <div className="mb-1 flex items-center justify-between font-bold text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <img
                      src={selectedBrawler.buffies?.gadget ? '/icons/gadget-buffie.svg' : '/icons/gadget.svg'}
                      alt="武裝配件"
                      className="h-4 w-4"
                    />
                    <span>{t('武裝配件', 'Gadgets')}</span>
                  </span>
                  <span>{selectedBrawler.gadgets.length} / 2</span>
                </div>
                {selectedBrawler.gadgets.length > 0 ? (
                  <div className="space-y-2">
                    {selectedBrawler.gadgets.map((g) => {
                      const meta = equipMeta[g.id];
                      return (
                        <div key={g.id} className="flex items-start gap-2">
                          <img
                            src={meta?.imageUrl || '/icons/gadget.svg'}
                            alt={g.name}
                            className="mt-0.5 h-6 w-6 shrink-0 rounded-md object-contain"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-100">{g.name}</div>
                            {meta?.description && (
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                                {meta.description}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-200">{t('尚未擁有', 'None')}</p>
                )}
              </div>

              <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                <div className="mb-1 flex items-center justify-between font-bold text-[#FFC800]">
                  <span className="flex items-center gap-1.5">
                    <img
                      src={selectedBrawler.buffies?.starPower ? '/icons/star-power-buffie.svg' : '/icons/star-power.svg'}
                      alt="能力之星"
                      className="h-4 w-4"
                    />
                    <span>{t('能力之星', 'Star Powers')}</span>
                  </span>
                  <span>{selectedBrawler.starPowers.length} / 2</span>
                </div>
                {selectedBrawler.starPowers.length > 0 ? (
                  <div className="space-y-2">
                    {selectedBrawler.starPowers.map((sp) => {
                      const meta = equipMeta[sp.id];
                      return (
                        <div key={sp.id} className="flex items-start gap-2">
                          <img
                            src={meta?.imageUrl || '/icons/star-power.svg'}
                            alt={sp.name}
                            className="mt-0.5 h-6 w-6 shrink-0 rounded-md object-contain"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-100">{sp.name}</div>
                            {meta?.description && (
                              <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                                {meta.description}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-slate-200">{t('尚未擁有', 'None')}</p>
                )}
              </div>

              <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                <div className="mb-1 flex items-center justify-between font-bold text-[#00E5FF]">
                  <span className="flex items-center gap-1.5">
                    <img src="/icons/gear.svg" alt="強化裝置" className="h-4 w-4" />
                    <span>{t('強化裝置', 'Gears')}</span>
                  </span>
                  <span>{selectedBrawler.gears.length} {t('個', '')}</span>
                </div>
                {selectedBrawler.gears.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedBrawler.gears.map((g) => (
                      <div key={g.id} className="flex items-center gap-1.5 rounded-lg bg-[#131b33] px-2 py-1 text-slate-200">
                        <img src="/icons/gear.svg" alt={g.name} className="h-4 w-4 shrink-0" />
                        <span>{g.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-200">{t('尚未擁有', 'None')}</p>
                )}
              </div>

              <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                <div className="mb-1 flex items-center justify-between font-bold text-fuchsia-400">
                  <span className="flex items-center gap-1.5">
                    <img
                      src={selectedBrawler.buffies?.hyperCharge ? '/icons/hypercharge-buffie.svg' : '/icons/hypercharge.svg'}
                      alt="極限威能"
                      className="h-4 w-4"
                    />
                    <span>{t('極限威能', 'Hypercharges')}</span>
                  </span>
                  <span>{selectedBrawler.hyperCharges?.length ?? 0} / 1</span>
                </div>
                {(selectedBrawler.hyperCharges?.length ?? 0) > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedBrawler.hyperCharges!.map((hc) => (
                      <div key={hc.id} className="flex items-center gap-1.5 rounded-lg bg-[#131b33] px-2 py-1 text-slate-200">
                        <img
                          src={selectedBrawler.buffies?.hyperCharge ? '/icons/hypercharge-buffie.svg' : '/icons/hypercharge.svg'}
                          alt={hc.name}
                          className="h-4 w-4 shrink-0"
                        />
                        <span>{hc.name}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-200">{t('尚未擁有', 'None')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
