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
  Filter,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Trophy,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { useLang } from '@/lib/i18n';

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

  const readinessTitle = `武裝配件 ${b.gadgets.length}/2 • 能力之星 ${b.starPowers.length}/2 • 強化裝置 ${b.gears.length}/2+`;

  return (
    <button
      type="button"
      onClick={() => onSelect(b)}
      style={tintGradient ? { backgroundImage: tintGradient } : undefined}
      className="brawl-card flex items-center justify-between gap-3 rounded-2xl bg-[#131b33] p-3.5 text-left transition hover:-translate-y-0.5"
    >
      {/* Left: Portrait + Name + Level underneath */}
      <div className="flex min-w-0 items-center gap-3">
        <img
          src={getBrawlerImageUrl(b.id)}
          alt={b.name}
          className="h-12 w-12 shrink-0 rounded-xl border-2 border-black bg-slate-900 object-cover"
        />
        <div className="min-w-0">
          <div className="truncate text-sm font-black text-white">{displayName}</div>
          <div className="mt-0.5 text-xs font-bold text-slate-300">
            Lv.{b.power}
          </div>
        </div>
      </div>

      {/* Right: Trophies + Vertical Checkmarks to the right */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="text-right font-mono text-xs font-black text-[#FFC800]">
          🏆 {b.trophies}
        </div>
        {(b.gadgets.length >= 2 || b.starPowers.length >= 2 || b.gears.length >= 2) && (
          <div
            title={readinessTitle}
            className="flex flex-col items-end justify-center gap-0.5 text-[9px] font-black leading-none"
          >
            {b.gadgets.length >= 2 && <span className="text-emerald-400">G✓</span>}
            {b.starPowers.length >= 2 && <span className="text-[#FFC800]">SP✓</span>}
            {b.gears.length >= 2 && <span className="text-[#00E5FF]">GR✓</span>}
          </div>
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
  const [gadgetFilter, setGadgetFilter] = useState<CountFilter>('all');
  const [spFilter, setSpFilter] = useState<CountFilter>('all');
  const [gearFilter, setGearFilter] = useState<CountFilter>('all');
  const [selectedRoles, setSelectedRoles] = useState<BrawlerStaticInfo['role'][]>([]);
  const [rosterSort, setRosterSort] = useState<RosterSort>('power');
  const [selectedBrawler, setSelectedBrawler] = useState<PlayerBrawlerInfo | null>(null);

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
            3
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
        if (!matchCountFilter(b.gadgets.length, gadgetFilter)) return false;
        if (!matchCountFilter(b.starPowers.length, spFilter)) return false;
        if (!matchCountFilter(b.gears.length, gearFilter)) return false;

        if (selectedRoles.length > 0) {
          const role = getBrawlerStaticInfo(b.name).role;
          if (!selectedRoles.includes(role)) return false;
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
    gadgetFilter,
    spFilter,
    gearFilter,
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
    gadgetFilter !== 'all' ||
    spFilter !== 'all' ||
    gearFilter !== 'all' ||
    selectedRoles.length > 0;

  return (
    <div className="space-y-6">
      {/* Player Tag Lookup Panel */}
      <section className="brawl-panel rounded-2xl bg-[#131b33] p-5">
        <form
          onSubmit={handleLookup}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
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

        {savedTags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3 text-xs">
            <span className="font-bold text-slate-400">{t('已儲存帳號', 'Saved Accounts')} ({savedTags.length}/3):</span>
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
                    <span className="ml-1 font-mono text-[10px] text-slate-400">
                      {item.tag}
                    </span>
                  </button>
                  {isPrimary ? (
                    <span className="rounded bg-[#FFC800] px-1.5 py-0.5 text-[9px] font-black text-black">
                      {t('本人', 'Me')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      title={t('設為本人帳號（連動 Lv.11 提示）', 'Set as My Account (links Lv.11 hints)')}
                      onClick={() => fetchPlayerByTag(item.tag, true)}
                      className="text-slate-400 hover:text-[#FFC800]"
                    >
                      <Star className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    title={t('移除此儲存帳號', 'Remove saved account')}
                    onClick={() => {
                      setSavedTags((prev) => {
                        const next = prev.filter((x) => x.tag !== item.tag);
                        if (typeof window !== 'undefined') {
                          localStorage.setItem(
                            'banstar_tracked_tags',
                            JSON.stringify(next)
                          );
                        }
                        return next;
                      });
                    }}
                    className="text-slate-500 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300">
            {errorMsg}
          </div>
        )}

      </section>

      {activeProfile && (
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
      )}

      {activeProfile && subTab === 'profile' && (
        <section className="brawl-panel rounded-2xl bg-[#131b33] p-5">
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
                <div className="mt-0.5 text-sm font-black text-[#FFC800] whitespace-nowrap">
                  {activeProfile.trophies.toLocaleString()}
                  <span className="text-xs font-semibold text-slate-400">
                    {' '}/ {activeProfile.highestTrophies.toLocaleString()}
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
        </section>
      )}

      {activeProfile && subTab === 'brawlers' && (
        <>
          <div className="flex items-center justify-between">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
              {t('已解鎖', 'Unlocked')} {activeProfile.brawlers.length}
              {totalBrawlerCount > 0 ? `/${totalBrawlerCount}` : ''} {t('隻 • 滿等 Lv.11：', ' • Max Lv.11: ')}
              {maxCount} {t('隻', '')}
            </div>
          </div>
          {/* Multi-Filter & Sort Bar */}
          <div className="brawl-panel space-y-3 rounded-2xl bg-[#131b33] p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 lg:max-w-xs">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('搜尋英雄（支援中英文）', 'Search brawlers (EN / ZH)')}
                  className="w-full rounded-xl border-2 border-black bg-[#090d1a] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-[#00E5FF] focus:outline-none"
                />
              </div>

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

                <span className="mx-1 hidden h-4 w-px bg-slate-700 sm:inline-block" />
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

            {/* Granular Accessory Filters */}
            <div className="grid gap-2.5 border-t-2 border-black/50 pt-3 text-xs md:grid-cols-3">
              {/* Gadgets */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-emerald-300">{t('武裝配件：', 'Gadgets:')}</span>
                {(
                  [
                    { key: 'all', label: t('不限', 'Any') },
                    { key: '2', label: t('2 個', '2') },
                    { key: '1', label: t('缺 1', '-1') },
                    { key: '0', label: t('缺 2', '-2') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setGadgetFilter(opt.key)}
                    className={`rounded-md border px-2 py-0.5 font-semibold ${
                      gadgetFilter === opt.key
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-slate-700 bg-[#0f172a] text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Star Powers (能力之星) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#FFC800]">{t('能力之星：', 'Star Powers:')}</span>
                {(
                  [
                    { key: 'all', label: t('不限', 'Any') },
                    { key: '2', label: t('2 個', '2') },
                    { key: '1', label: t('缺 1', '-1') },
                    { key: '0', label: t('缺 2', '-2') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setSpFilter(opt.key)}
                    className={`rounded-md border px-2 py-0.5 font-semibold ${
                      spFilter === opt.key
                        ? 'border-[#FFC800] bg-[#FFC800]/20 text-[#FFC800]'
                        : 'border-slate-700 bg-[#0f172a] text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Gears */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#00E5FF]">{t('強化裝置：', 'Gears:')}</span>
                {(
                  [
                    { key: 'all', label: t('不限', 'Any') },
                    { key: '2', label: t('2+ 個', '2+') },
                    { key: '1', label: t('缺 1', '-1') },
                    { key: '0', label: t('缺 2', '-2') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setGearFilter(opt.key)}
                    className={`rounded-md border px-2 py-0.5 font-semibold ${
                      gearFilter === opt.key
                        ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                        : 'border-slate-700 bg-[#0f172a] text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Role Filter */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2.5 text-xs">
              <div className="flex items-center gap-1 text-slate-300">
                <Filter className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span>{t('定位：', 'Role:')}</span>
              </div>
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
                    setGadgetFilter('all');
                    setSpFilter('all');
                    setGearFilter('all');
                    setSelectedRoles([]);
                  }}
                  className="ml-auto text-xs font-semibold text-[#00E5FF] hover:underline"
                >
                  {t('重設篩選', 'Reset Filters')}
                </button>
              )}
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
        </section>
        </>
      )}

      {/* Expanded Detail Modal */}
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
                    <span className="text-slate-300">
                      🏆 {selectedBrawler.trophies}（{t('最高', 'Best')} {selectedBrawler.highestTrophies}）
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
                  <span>{t('武裝配件 (Gadgets)', 'Gadgets')}</span>
                  <span>{selectedBrawler.gadgets.length} / 2</span>
                </div>
                <p className="text-slate-200">
                  {selectedBrawler.gadgets.length > 0
                    ? selectedBrawler.gadgets.map((g) => g.name).join('、')
                    : t('尚未擁有', 'None')}
                </p>
              </div>

              <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                <div className="mb-1 flex items-center justify-between font-bold text-[#FFC800]">
                  <span>{t('能力之星 (Star Powers)', 'Star Powers')}</span>
                  <span>{selectedBrawler.starPowers.length} / 2</span>
                </div>
                <p className="text-slate-200">
                  {selectedBrawler.starPowers.length > 0
                    ? selectedBrawler.starPowers.map((sp) => sp.name).join('、')
                    : t('尚未擁有', 'None')}
                </p>
              </div>

              <div className="rounded-xl border-2 border-black bg-[#090d1a] p-3">
                <div className="mb-1 flex items-center justify-between font-bold text-[#00E5FF]">
                  <span>{t('強化裝置 (Gears)', 'Gears')}</span>
                  <span>{selectedBrawler.gears.length} {t('個', '')}</span>
                </div>
                <p className="text-slate-200">
                  {selectedBrawler.gears.length > 0
                    ? selectedBrawler.gears.map((g) => g.name).join('、')
                    : t('尚未擁有', 'None')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
