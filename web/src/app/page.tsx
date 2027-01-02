'use client';

import { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { StarFlowLoader } from '@/components/StarFlowLoader';
import {
  BrawlerMapStat,
  BrawlerTagMeta,
  MapDetailData,
  MapIndexData,
  PlayerProfileData,
  ScoredBrawler,
} from '@/types/brawl';
import {
  estimateMatchWinRate,
  getBrawlerImageUrl,
  getMapImageUrl,
  getModeIconUrl,
  MODE_LABELS,
  scoreBrawlersForDraft,
  SORT_METRIC_LABELS,
  SortMetric,
  SortOrder,
} from '@/lib/bpScoring';
import {
  BrawlerStaticInfo,
  getBrawlerStaticInfo,
  getMapZhName,
  matchesBrawlerSearch,
  RANGE_LABELS,
  registerZhTwOverrides,
  ROLE_LABELS,
} from '@/lib/zhTwMap';
import { DraftBar } from '@/components/DraftBar';
import { BrawlerModal } from '@/components/BrawlerModal';
import { BrawlerCard } from '@/components/BrawlerCard';
import { MyBrawlerTab } from '@/components/MyBrawlerTab';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Crosshair,
  Eye,
  EyeOff,
  Filter,
  Globe,
  Mic,
  Search,
  Settings,
  Swords,
  User,
} from 'lucide-react';

const MODE_SHORT_ZH: Record<string, string> = {
  gemGrab: '寶石',
  brawlBall: '足球',
  bounty: '搶星',
  heist: '金庫',
  hotZone: '據點',
  knockout: '淘汰',
};

const MODE_SHORT_EN: Record<string, string> = {
  gemGrab: 'Gem',
  brawlBall: 'Ball',
  bounty: 'Bounty',
  heist: 'Heist',
  hotZone: 'Zone',
  knockout: 'KO',
};

const MODE_EN_LABELS: Record<string, string> = {
  knockout: 'Knockout',
  bounty: 'Bounty',
  hotZone: 'Hot Zone',
  gemGrab: 'Gem Grab',
  brawlBall: 'Brawl Ball',
  heist: 'Heist',
};

const ROLE_EN_LABELS: Record<BrawlerStaticInfo['role'], string> = {
  damage_dealer: 'Damage',
  marksman: 'Marksman',
  assassin: 'Assassin',
  tank: 'Tank',
  support: 'Support',
  controller: 'Controller',
  artillery: 'Artillery',
};

const RANGE_EN_LABELS: Record<BrawlerStaticInfo['range'], string> = {
  short: 'Short',
  medium: 'Medium',
  long: 'Long',
};

const SORT_METRIC_EN_LABELS: Record<SortMetric, string> = {
  bpScore: 'Score',
  win_rate: 'Win Rate',
  pick_rate: 'Pick Rate',
  counterDelta: 'Counter',
};

const PLAYER_GREETINGS = [
  'Welcome, {name}!',
  'Draft sharp, {name}!',
  'Lock it in, {name}!',
  'Victory awaits, {name}!',
  'Pick smart, {name}!',
  'Eyes on Masters, {name}!',
  'Outdraft them, {name}!',
  'Good luck, {name}!',
  'Unstoppable, {name}!',
  'Bring your A-game, {name}!',
  'Carry the squad, {name}!',
  'Easy wins, {name}!',
  'Star Player, {name}!',
  'Make it count, {name}!',
  'Power up, {name}!',
  'See you on top, {name}!',
  'Stay sharp, {name}!',
  'Own the meta, {name}!',
  'Rank up, {name}!',
  'Brawl o’clock, {name}!',
];

import { useLang } from '@/lib/i18n';

export default function HomePage() {
  const { lang, toggleLang, t } = useLang();
  const [indexData, setIndexData] = useState<MapIndexData | null>(null);
  const [selectedMode, setSelectedMode] = useState<string>('');
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [mapDetail, setMapDetail] = useState<MapDetailData | null>(null);
  const [isMapLoading, setIsMapLoading] = useState(false);
  const mapCacheRef = useRef<Map<number, MapDetailData>>(new Map());
  const [tagMetaMap, setTagMetaMap] = useState<Record<string, BrawlerTagMeta>>({});

  // Search, Sort (metric + asc/desc) & Multi-select Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortMetric>('bpScore');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [selectedPopularity, setSelectedPopularity] = useState<
    ('popular' | 'normal' | 'niche')[]
  >(['popular', 'normal', 'niche']);
  const [selectedRoles, setSelectedRoles] = useState<BrawlerStaticInfo['role'][]>([]);
  const [selectedRanges, setSelectedRanges] = useState<BrawlerStaticInfo['range'][]>([]);
  const [onlyWallBreak, setOnlyWallBreak] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Developer inspection toggle for sample counts
  const [showSampleDebug, setShowSampleDebug] = useState(false);
  const [isOverlayMode, setIsOverlayMode] = useState(false);
  const [overlayPart, setOverlayPart] = useState<'top' | 'left' | null>(null);

  const [activeTab, setActiveTab] = useState<'banpick' | 'mybrawler' | 'settings'>('banpick');
  const [playerLastUpdated, setPlayerLastUpdated] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const ts = Number(localStorage.getItem('banstar_player_profile_ts') || '0');
    return ts > 0 ? ts : null;
  });
  const [playerProfile, setPlayerProfile] = useState<PlayerProfileData | null>(null);
  const [matchMode, setMatchMode] = useState(false);
  const [simpleMode, setSimpleMode] = useState(false);
  const [shortcutMode, setShortcutMode] = useState(false);
  const [focusedBrawlerIdx, setFocusedBrawlerIdx] = useState(-1);
  const [showShortcutHelp, setShowShortcutHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [greetingColor, setGreetingColor] = useState('bg-[#9333EA] text-white');
  const [savedAccounts, setSavedAccounts] = useState<{ tag: string; name: string }[]>([]);

  useEffect(() => {
    const palette = [
      'bg-[#9333EA] text-white',
      'bg-[#0284C7] text-white',
      'bg-[#059669] text-white',
      'bg-[#D97706] text-black',
      'bg-[#E11D48] text-white',
      'bg-[#4F46E5] text-white',
    ];
    setGreetingColor(palette[Math.floor(Math.random() * palette.length)]);
  }, []);

  useEffect(() => {
    if (activeTab !== 'mybrawler' || !playerProfile?.tag) return;
    try {
      const lastTs = Number(localStorage.getItem('banstar_player_profile_ts') || '0');
      if (Date.now() - lastTs > 3 * 60 * 60 * 1000) {
        const cleanTag = String(playerProfile.tag).replace(/^#/, '');
        fetch(`/api/player/${encodeURIComponent(cleanTag)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((fresh) => {
            if (fresh && !fresh.error) {
              setPlayerProfile(fresh);
              localStorage.setItem('banstar_player_profile', JSON.stringify(fresh));
              const nowTs = Date.now();
              localStorage.setItem('banstar_player_profile_ts', String(nowTs));
              setPlayerLastUpdated(nowTs);
            }
          })
          .catch(() => {});
      }
    } catch {}
  }, [activeTab, playerProfile?.tag]);

  useEffect(() => {
    if (!showSettings && activeTab !== 'settings') return;
    try {
      const raw = localStorage.getItem('banstar_tracked_tags');
      setSavedAccounts(raw ? JSON.parse(raw) : []);
    } catch {
      setSavedAccounts([]);
    }
  }, [showSettings, activeTab]);

  useEffect(() => {
    try {
      if (localStorage.getItem('banstar_simple_mode') === '1') {
        setSimpleMode(true);
      }
      if (localStorage.getItem('banstar_shortcut_mode') === '1') {
        setShortcutMode(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleShortcutMode = () => {
    setShortcutMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('banstar_shortcut_mode', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    let altPressedAlone = false;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        e.preventDefault();
        altPressedAlone = true;
        return;
      }
      altPressedAlone = false;

      if (!shortcutMode) return;

      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (isInput) {
          (target as HTMLInputElement).blur();
          setSearchQuery('');
        } else if (showShortcutHelp) {
          setShowShortcutHelp(false);
        } else if (showSettings) {
          setShowSettings(false);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (isInput) {
        if (e.key === 'Enter' || e.key === 'ArrowDown') {
          e.preventDefault();
          (target as HTMLInputElement).blur();
          setFocusedBrawlerIdx(0);
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcutHelp((p) => !p);
      } else if (k === 'm') {
        setMatchMode((p) => !p);
      } else if (k === 's') {
        toggleSimpleMode();
      } else if (k === 'z') {
        handleUndoLast();
      } else if (k === 'x') {
        setEnemyIds([]);
        setAllyIds([]);
        setBanIds([]);
        setActionHistory([]);
      } else if (['1', '2', '3', '4', '5', '6'].includes(e.key) && indexData) {
        const modes = Object.keys(MODE_LABELS).filter((m) =>
          indexData.maps.some((mp) => mp.mode === m)
        );
        const targetMode = modes[Number(e.key) - 1];
        if (targetMode) {
          setSelectedMode(targetMode);
          const firstMap = indexData.maps.find((mp) => mp.mode === targetMode);
          if (firstMap) setSelectedEventId(firstMap.event_id);
        }
      } else if (['q', 'w', 'r', 't'].includes(k) && indexData) {
        const mapIdx = { q: 0, w: 1, r: 2, t: 3 }[k] ?? 0;
        const modeMaps = indexData.maps.filter((mp) => mp.mode === selectedMode);
        if (modeMaps[mapIdx]) setSelectedEventId(modeMaps[mapIdx].event_id);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusedBrawlerIdx((i) => (i < 0 ? 0 : Math.min(scoredBrawlers.length - 1, i + 1)));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedBrawlerIdx((i) => (i < 0 ? 0 : Math.max(0, i - 1)));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const cols = simpleMode || matchMode ? 5 : 3;
        setFocusedBrawlerIdx((i) => (i < 0 ? 0 : Math.min(scoredBrawlers.length - 1, i + cols)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const cols = simpleMode || matchMode ? 5 : 3;
        if (focusedBrawlerIdx < cols) {
          setFocusedBrawlerIdx(-1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          setFocusedBrawlerIdx((i) => Math.max(0, i - cols));
        }
      } else if (k === 'e' && scoredBrawlers[focusedBrawlerIdx]) {
        addEnemy(scoredBrawlers[focusedBrawlerIdx].id);
      } else if (k === 'a' && scoredBrawlers[focusedBrawlerIdx]) {
        addAlly(scoredBrawlers[focusedBrawlerIdx].id);
      } else if (k === 'b' && scoredBrawlers[focusedBrawlerIdx]) {
        addBan(scoredBrawlers[focusedBrawlerIdx].id);
      } else if (k === 'i' && scoredBrawlers[focusedBrawlerIdx]) {
        setActiveBrawler(scoredBrawlers[focusedBrawlerIdx]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altPressedAlone) {
        e.preventDefault();
        toggleShortcutMode();
      }
      altPressedAlone = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  const toggleSimpleMode = () => {
    setSimpleMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('banstar_simple_mode', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    let altPressedAlone = false;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        e.preventDefault();
        altPressedAlone = true;
        return;
      }
      altPressedAlone = false;

      if (!shortcutMode) return;

      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (isInput) {
          (target as HTMLInputElement).blur();
          setSearchQuery('');
        } else if (showShortcutHelp) {
          setShowShortcutHelp(false);
        } else if (showSettings) {
          setShowSettings(false);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (isInput) {
        if (e.key === 'Enter' || e.key === 'ArrowDown') {
          e.preventDefault();
          (target as HTMLInputElement).blur();
          setFocusedBrawlerIdx(0);
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setShowShortcutHelp((p) => !p);
      } else if (k === 'm') {
        setMatchMode((p) => !p);
      } else if (k === 's') {
        toggleSimpleMode();
      } else if (k === 'z') {
        handleUndoLast();
      } else if (k === 'x') {
        setEnemyIds([]);
        setAllyIds([]);
        setBanIds([]);
        setActionHistory([]);
      } else if (['1', '2', '3', '4', '5', '6'].includes(e.key) && indexData) {
        const modes = Object.keys(MODE_LABELS).filter((m) =>
          indexData.maps.some((mp) => mp.mode === m)
        );
        const targetMode = modes[Number(e.key) - 1];
        if (targetMode) {
          setSelectedMode(targetMode);
          const firstMap = indexData.maps.find((mp) => mp.mode === targetMode);
          if (firstMap) setSelectedEventId(firstMap.event_id);
        }
      } else if (['q', 'w', 'r', 't'].includes(k) && indexData) {
        const mapIdx = { q: 0, w: 1, r: 2, t: 3 }[k] ?? 0;
        const modeMaps = indexData.maps.filter((mp) => mp.mode === selectedMode);
        if (modeMaps[mapIdx]) setSelectedEventId(modeMaps[mapIdx].event_id);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusedBrawlerIdx((i) => (i < 0 ? 0 : Math.min(scoredBrawlers.length - 1, i + 1)));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedBrawlerIdx((i) => (i < 0 ? 0 : Math.max(0, i - 1)));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const cols = simpleMode || matchMode ? 5 : 3;
        setFocusedBrawlerIdx((i) => (i < 0 ? 0 : Math.min(scoredBrawlers.length - 1, i + cols)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const cols = simpleMode || matchMode ? 5 : 3;
        if (focusedBrawlerIdx < cols) {
          setFocusedBrawlerIdx(-1);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          setFocusedBrawlerIdx((i) => Math.max(0, i - cols));
        }
      } else if (k === 'e' && scoredBrawlers[focusedBrawlerIdx]) {
        addEnemy(scoredBrawlers[focusedBrawlerIdx].id);
      } else if (k === 'a' && scoredBrawlers[focusedBrawlerIdx]) {
        addAlly(scoredBrawlers[focusedBrawlerIdx].id);
      } else if (k === 'b' && scoredBrawlers[focusedBrawlerIdx]) {
        addBan(scoredBrawlers[focusedBrawlerIdx].id);
      } else if (k === 'i' && scoredBrawlers[focusedBrawlerIdx]) {
        setActiveBrawler(scoredBrawlers[focusedBrawlerIdx]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altPressedAlone) {
        e.preventDefault();
        toggleShortcutMode();
      }
      altPressedAlone = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  });

  const [enemyIds, setEnemyIds] = useState<number[]>([]);
  const [allyIds, setAllyIds] = useState<number[]>([]);
  const [banIds, setBanIds] = useState<number[]>([]);
  const [actionHistory, setActionHistory] = useState<
    { target: 'enemy' | 'ally' | 'ban'; id: number }[]
  >([]);
  const [activeBrawler, setActiveBrawler] = useState<ScoredBrawler | null>(null);
  const [selectedDraftOrders, setSelectedDraftOrders] = useState<
    ('first' | 'last')[]
  >([]);
  const [showUpdateInfo, setShowUpdateInfo] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('debug') === '1') {
        setShowSampleDebug(true);
      }
      if (params.get('overlay') === '1') {
        setIsOverlayMode(true);
        const p = params.get('part');
        if (p === 'top' || p === 'left') setOverlayPart(p);
        document.documentElement.style.background = 'transparent';
        document.body.style.background = 'transparent';
      }
      const savedProfile = localStorage.getItem('banstar_player_profile');
      if (savedProfile) {
        try {
          const parsed = JSON.parse(savedProfile);
          setPlayerProfile(parsed);
          const lastTs = Number(localStorage.getItem('banstar_player_profile_ts') || '0');
          if (parsed?.tag && Date.now() - lastTs > 12 * 60 * 60 * 1000) {
            const cleanTag = String(parsed.tag).replace(/^#/, '');
            fetch(`/api/player/${encodeURIComponent(cleanTag)}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((fresh) => {
                if (fresh && !fresh.error) {
                  setPlayerProfile(fresh);
                  localStorage.setItem('banstar_player_profile', JSON.stringify(fresh));
                  const nowTs = Date.now();
              localStorage.setItem('banstar_player_profile_ts', String(nowTs));
              setPlayerLastUpdated(nowTs);
                }
              })
              .catch(() => {});
          }
        } catch {}
      }
    }

    fetch('/data/maps/index.json')
      .then((r) => r.json())
      .then((data: MapIndexData) => {
        setIndexData(data);
        if (data.maps.length > 0) {
          const firstMode = data.maps[0].mode;
          setSelectedMode(firstMode);
          setSelectedEventId(data.maps[0].event_id);
        }
      });

    fetch('/data/brawlers_tags.json?v=2')
      .then((r) => r.json())
      .then((data: Record<string, BrawlerTagMeta>) => setTagMetaMap(data))
      .catch(() => {});

    fetch('/data/zh_tw_overrides.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) registerZhTwOverrides(data);
      })
      .catch(() => {});
  }, []);

  const handleProfileLoaded = (data: PlayerProfileData | null) => {
    setPlayerProfile(data);
    if (typeof window !== 'undefined') {
      if (data) {
        localStorage.setItem('banstar_player_profile', JSON.stringify(data));
      } else {
        localStorage.removeItem('banstar_player_profile');
      }
    }
  };

  const myBrawlerPowerMap = useMemo(() => {
    if (!playerProfile) return null;
    const map = new Map<number, number>();
    playerProfile.brawlers.forEach((b) => map.set(b.id, b.power));
    return map;
  }, [playerProfile]);

  const availableModes = useMemo(() => {
    if (!indexData) return [];
    const present = new Set(indexData.maps.map((m) => m.mode));
    const fixedOrder = Object.keys(MODE_LABELS);
    const ordered = fixedOrder.filter((m) => present.has(m));
    present.forEach((m) => {
      if (!ordered.includes(m)) ordered.push(m);
    });
    return ordered;
  }, [indexData]);

  const modeMaps = useMemo(() => {
    if (!indexData || !selectedMode) return [];
    return indexData.maps.filter((m) => m.mode === selectedMode);
  }, [indexData, selectedMode]);

  const handleSelectMode = (mode: string) => {
    setSelectedMode(mode);
    const first = indexData?.maps.find((m) => m.mode === mode);
    if (first) {
      setSelectedEventId(first.event_id);
    }
  };

  const handleSortClick = (metric: SortMetric) => {
    if (sortBy === metric) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(metric);
      setSortOrder('desc');
    }
  };

  useEffect(() => {
    if (!selectedEventId) return;
    const cached = mapCacheRef.current.get(selectedEventId);
    if (cached) {
      setMapDetail(cached);
      setIsMapLoading(false);
      return;
    }
    let cancelled = false;
    setIsMapLoading(true);
    fetch(`/data/maps/${selectedEventId}.json`)
      .then((r) => r.json())
      .then((data: MapDetailData) => {
        mapCacheRef.current.set(selectedEventId, data);
        if (!cancelled) {
          startTransition(() => {
            setMapDetail(data);
            setIsMapLoading(false);
          });
        }
      })
      .catch(() => {
        if (!cancelled) setIsMapLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedEventId]);

  const fullMapBrawlers = useMemo(() => {
    if (!mapDetail) return [];
    const existingIds = new Set(mapDetail.brawlers.map((b) => b.id));
    const padded = [...mapDetail.brawlers];
    Object.values(tagMetaMap).forEach((meta) => {
      if (!existingIds.has(meta.id)) {
        padded.push({
          id: meta.id,
          name: meta.name,
          matches: 0,
          wins: 0,
          win_rate: 0,
          wilson_lb: 0,
          pick_rate: 0,
          confidence: 'low',
          counters: {},
          synergies: {},
        });
      }
    });
    return padded;
  }, [mapDetail, tagMetaMap]);

  const brawlerMap = useMemo(() => {
    const map = new Map<number, BrawlerMapStat>();
    fullMapBrawlers.forEach((b) => map.set(b.id, b));
    return map;
  }, [fullMapBrawlers]);

  const togglePopularity = (tier: 'popular' | 'normal' | 'niche') => {
    setSelectedPopularity((prev) =>
      prev.includes(tier) ? prev.filter((t) => t !== tier) : [...prev, tier]
    );
  };

  const toggleRole = (role: BrawlerStaticInfo['role']) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const toggleRange = (range: BrawlerStaticInfo['range']) => {
    setSelectedRanges((prev) =>
      prev.includes(range) ? prev.filter((r) => r !== range) : [...prev, range]
    );
  };

  const toggleDraftOrder = (order: 'first' | 'last') => {
    setSelectedDraftOrders((prev) =>
      prev.includes(order) ? prev.filter((o) => o !== order) : [...prev, order]
    );
  };

  const scoredBrawlers = useMemo(() => {
    if (fullMapBrawlers.length === 0) return [];
    let list = scoreBrawlersForDraft(
      fullMapBrawlers,
      enemyIds,
      allyIds,
      sortBy,
      sortOrder,
      banIds
    );

    if (selectedPopularity.length < 3) {
      list = list.filter((b) => {
        const tier =
          b.pick_rate >= 0.025
            ? 'popular'
            : b.pick_rate >= 0.008
              ? 'normal'
              : 'niche';
        return selectedPopularity.includes(tier);
      });
    }

    if (
      selectedRoles.length > 0 ||
      selectedRanges.length > 0 ||
      onlyWallBreak ||
      selectedDraftOrders.length > 0
    ) {
      list = list.filter((b) => {
        const info = getBrawlerStaticInfo(
          b.name,
          tagMetaMap[String(b.id)]?.tactical_tags
        );
        if (selectedRoles.length > 0 && !selectedRoles.includes(info.role)) return false;
        if (selectedRanges.length > 0 && !selectedRanges.includes(info.range)) return false;
        if (onlyWallBreak && !info.wall_break) return false;
        if (
          selectedDraftOrders.length > 0 &&
          (!b.draftOrder || !selectedDraftOrders.includes(b.draftOrder))
        ) {
          return false;
        }
        return true;
      });
    }

    if (searchQuery.trim()) {
      list = list.filter((b) => matchesBrawlerSearch(b.name, searchQuery));
    }

    // In Match Mode, once enemy (3) and ally (2) are full, keep only Lv.11 brawlers
    if (
      matchMode &&
      myBrawlerPowerMap &&
      enemyIds.length === 3 &&
      allyIds.length === 2
    ) {
      list = list.filter((b) => (myBrawlerPowerMap.get(b.id) ?? 0) >= 11);
    }

    return list;
  }, [
    fullMapBrawlers,
    enemyIds,
    allyIds,
    sortBy,
    sortOrder,
    selectedPopularity,
    selectedRoles,
    selectedRanges,
    onlyWallBreak,
    selectedDraftOrders,
    searchQuery,
    tagMetaMap,
    matchMode,
    myBrawlerPowerMap,
    banIds,
  ]);

  const addEnemy = (id: number) => {
    if (
      enemyIds.length < 3 &&
      !enemyIds.includes(id) &&
      !allyIds.includes(id) &&
      !banIds.includes(id)
    ) {
      setEnemyIds((prev) => [...prev, id]);
      setActionHistory((prev) => [...prev, { target: 'enemy', id }]);
    }
  };

  const addAlly = (id: number) => {
    if (
      allyIds.length < 2 &&
      !allyIds.includes(id) &&
      !enemyIds.includes(id) &&
      !banIds.includes(id)
    ) {
      setAllyIds((prev) => [...prev, id]);
      setActionHistory((prev) => [...prev, { target: 'ally', id }]);
    }
  };

  const addBan = (id: number) => {
    if (
      banIds.length < 6 &&
      !banIds.includes(id) &&
      !enemyIds.includes(id) &&
      !allyIds.includes(id)
    ) {
      setBanIds((prev) => [...prev, id]);
      setActionHistory((prev) => [...prev, { target: 'ban', id }]);
    }
  };

  const handleUndoLast = () => {
    setActionHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (last.target === 'enemy') {
        setEnemyIds((e) => e.filter((x) => x !== last.id));
      } else if (last.target === 'ally') {
        setAllyIds((a) => a.filter((x) => x !== last.id));
      } else {
        setBanIds((b) => b.filter((x) => x !== last.id));
      }
      return prev.slice(0, -1);
    });
  };

  const greetingText = useMemo(() => {
    if (!playerProfile) return null;
    const idx = Math.floor(Math.random() * PLAYER_GREETINGS.length);
    return PLAYER_GREETINGS[idx].replace('{name}', playerProfile.name);
  }, [playerProfile]);

  useEffect(() => {
    if (!isOverlayMode || typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'banstar_overlay_state' || !e.newValue) return;
      try {
        const s = JSON.parse(e.newValue);
        if (s.selectedMode) setSelectedMode(s.selectedMode);
        if (s.selectedEventId) setSelectedEventId(s.selectedEventId);
        if (Array.isArray(s.enemyIds)) setEnemyIds(s.enemyIds);
        if (Array.isArray(s.allyIds)) setAllyIds(s.allyIds);
        if (Array.isArray(s.banIds)) setBanIds(s.banIds);
      } catch {}
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [isOverlayMode]);

  useEffect(() => {
    if (!isOverlayMode || overlayPart === 'left' || typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        'banstar_overlay_state',
        JSON.stringify({
          selectedMode,
          selectedEventId,
          enemyIds,
          allyIds,
          banIds,
        })
      );
    } catch {}
  }, [isOverlayMode, overlayPart, selectedMode, selectedEventId, enemyIds, allyIds, banIds]);

  const currentModeTheme = MODE_LABELS[selectedMode];

  if (isOverlayMode) {
    const estWr = estimateMatchWinRate(brawlerMap, allyIds, enemyIds);
    const currentMapObj = indexData?.maps.find(
      (m) => m.event_id === selectedEventId
    );
    const mapChar = currentMapObj
      ? getMapZhName(currentMapObj.map_name).slice(0, 1)
      : '圖';

    const cycleNextMap = () => {
      const maps = indexData?.maps ?? [];
      if (maps.length === 0) return;
      const idx = maps.findIndex((m) => m.event_id === selectedEventId);
      const next = maps[(idx + 1) % maps.length];
      setSelectedMode(next.mode);
      setSelectedEventId(next.event_id);
    };

    const showTop = overlayPart !== 'left';
    const showLeft = overlayPart !== 'top';

    return (
      <div className="min-h-screen w-full bg-transparent p-1 text-slate-100">
        <div className="inline-flex flex-col items-start gap-1.5">
          {/* Top Horizontal Bar of L */}
          {showTop && (
          <div className="flex flex-nowrap items-center gap-1 rounded-full border-2 border-black bg-[#0b1021]/95 px-2 py-1 shadow-[0_4px_0_#000]">
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full border-2 border-black bg-[#FFC800]">
              <img
                src="/icon.svg"
                alt="Ban Star"
                className="h-full w-full object-cover"
              />
            </div>

            <button
              type="button"
              title="語音控制"
              aria-label="語音控制"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#00E5FF] bg-[#131b33] text-[#00E5FF] hover:bg-[#1e293b]"
            >
              <Mic className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const maps = indexData?.maps ?? [];
                if (maps.length > 0) cycleNextMap();
              }}
              title={
                currentMapObj
                  ? `${MODE_LABELS[currentMapObj.mode]?.label ?? currentMapObj.mode} - ${getMapZhName(currentMapObj.map_name)}（點擊切換）`
                  : '切換地圖'
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#FFC800] bg-[#131b33] text-xs font-black text-white hover:bg-[#1e293b]"
            >
              {mapChar}
            </button>

            {/* 6 Horizontal Ban Circles */}
            <div className="flex items-center gap-1 border-l border-slate-700 pl-1">
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const id = banIds[i];
                const br = id ? brawlerMap.get(id) : undefined;
                return br ? (
                  <button
                    key={`ob-${i}`}
                    type="button"
                    onClick={() =>
                      setBanIds((p) => p.filter((x) => x !== id))
                    }
                    className="h-7 w-7 shrink-0 overflow-hidden rounded-full border-2 border-[#FFC800] bg-[#131b33]"
                  >
                    <img
                      src={getBrawlerImageUrl(id)}
                      alt={br.name}
                      className="h-full w-full object-cover grayscale"
                    />
                  </button>
                ) : (
                  <div
                    key={`ob-${i}`}
                    className="h-7 w-7 shrink-0 rounded-full border border-dashed border-[#FFC800]/50 bg-[#131b33]/70"
                  />
                );
              })}
            </div>

            {/* 3 Enemy Circles */}
            <div className="flex items-center gap-1 border-l border-slate-700 pl-1">
              {[0, 1, 2].map((i) => {
                const id = enemyIds[i];
                const br = id ? brawlerMap.get(id) : undefined;
                return br ? (
                  <button
                    key={`oe-${i}`}
                    type="button"
                    onClick={() =>
                      setEnemyIds((p) => p.filter((x) => x !== id))
                    }
                    className="h-7 w-7 shrink-0 overflow-hidden rounded-full border-2 border-rose-500 bg-[#131b33]"
                  >
                    <img
                      src={getBrawlerImageUrl(id)}
                      alt={br.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : (
                  <div
                    key={`oe-${i}`}
                    className="h-7 w-7 shrink-0 rounded-full border border-dashed border-rose-500/50 bg-[#131b33]/70"
                  />
                );
              })}
            </div>

            {/* 2 Ally Circles */}
            <div className="flex items-center gap-1 border-l border-slate-700 pl-1">
              {[0, 1].map((i) => {
                const id = allyIds[i];
                const br = id ? brawlerMap.get(id) : undefined;
                return br ? (
                  <button
                    key={`oa-${i}`}
                    type="button"
                    onClick={() =>
                      setAllyIds((p) => p.filter((x) => x !== id))
                    }
                    className="h-7 w-7 shrink-0 overflow-hidden rounded-full border-2 border-[#00E5FF] bg-[#131b33]"
                  >
                    <img
                      src={getBrawlerImageUrl(id)}
                      alt={br.name}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : (
                  <div
                    key={`oa-${i}`}
                    className="h-7 w-7 shrink-0 rounded-full border border-dashed border-[#00E5FF]/50 bg-[#131b33]/70"
                  />
                );
              })}
            </div>
          </div>
          )}

          {/* Left Vertical Column of L: Green Win Rate Circle + Top 5 Recommended Brawler Circles */}
          {showLeft && (
          <div className="flex flex-col items-center gap-2 rounded-3xl border-2 border-black bg-[#0b1021]/95 p-2 shadow-[0_4px_0_#000]">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#84cc16] bg-[#131b33] text-xs font-black text-[#84cc16]">
              {estWr !== null ? `${Math.round(estWr)}%` : '--'}
            </div>

            {scoredBrawlers.slice(0, 5).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => addAlly(b.id)}
                title={getBrawlerStaticInfo(b.name).zh}
                className="h-10 w-10 overflow-hidden rounded-full border-2 border-slate-400 bg-[#131b33] transition hover:scale-105"
              >
                <img
                  src={getBrawlerImageUrl(b.id)}
                  alt={b.name}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full transition-colors duration-500"
      style={{
        backgroundColor: currentModeTheme?.pageBg ?? '#0b1021',
        backgroundImage: currentModeTheme?.pageGradient,
      }}
    >
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 md:pb-8 lg:px-8">
        {/* Memphis Design Ban Star Header + Tab Switcher */}
        <header className="mb-6 flex flex-col gap-4 border-b-2 border-black pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-center gap-6">
            <div className="relative inline-flex items-center">
              <svg
                viewBox="0 0 260 118"
                className="h-16 w-auto overflow-visible sm:h-20"
                role="img"
                aria-label="BAN STAR"
              >
                <defs>
                  <filter id="banstar-white-outline" x="-10%" y="-10%" width="120%" height="120%">
                    <feMorphology operator="dilate" radius="2.2" in="SourceAlpha" result="dilated" />
                    <feFlood floodColor="#ffffff" result="white" />
                    <feComposite in="white" in2="dilated" operator="in" result="outline" />
                    <feMerge>
                      <feMergeNode in="outline" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <g filter="url(#banstar-white-outline)">
                  {/* Row 1: B */}
                  <rect x="4" y="4" width="16" height="26" fill="#1d5fa7" />
                  <rect x="4" y="30" width="16" height="26" fill="#0b0e14" />
                  <path d="M20 4 A14 13 0 0 1 20 30 Z" fill="#f5c230" />
                  <path d="M20 30 A15 13 0 0 1 20 56 Z" fill="#1d5fa7" />

                  {/* Row 1: A */}
                  <polygon points="62,4 48,30 76,30" fill="#1d5fa7" />
                  <polygon points="48,30 62,30 62,56 36,56" fill="#e3422b" />
                  <polygon points="62,30 76,30 88,56 62,56" fill="#f5c230" />
                  <circle cx="62" cy="36" r="6.5" fill="#0b0e14" />

                  {/* Row 1: N */}
                  <rect x="96" y="4" width="14" height="52" fill="#f5c230" />
                  <polygon points="96,4 110,4 138,56 124,56" fill="#1d5fa7" />
                  <rect x="124" y="4" width="14" height="52" fill="#e3422b" />

                  {/* Row 1: Geometric Star */}
                  <polygon points="184,4 174,22 194,22" fill="#e3422b" />
                  <polygon points="184,56 174,38 194,38" fill="#f5c230" />
                  <polygon points="154,30 174,22 174,38" fill="#1d5fa7" />
                  <polygon points="214,30 194,22 194,38" fill="#0b0e14" />
                  <circle cx="163" cy="12" r="5" fill="#1d5fa7" />
                  <circle cx="205" cy="12" r="5" fill="#f5c230" />
                  <circle cx="163" cy="48" r="5" fill="#f5c230" />
                  <circle cx="205" cy="48" r="5" fill="#0b0e14" />

                  {/* Row 2: S */}
                  <path d="M30 64 A14 14 0 0 0 16 78 L30 78 Z" fill="#e3422b" />
                  <path d="M30 64 L44 64 A14 14 0 0 0 30 78 Z" fill="#f5c230" />
                  <path d="M16 78 L30 78 L30 92 A14 14 0 0 1 16 78 Z" fill="#f5c230" />
                  <path d="M30 78 L44 78 A14 14 0 0 1 30 114 L30 92 Z" fill="#1d5fa7" />
                  <path d="M16 100 L30 100 L30 114 A14 14 0 0 1 16 100 Z" fill="#f5c230" />

                  {/* Row 2: T */}
                  <rect x="50" y="64" width="16" height="14" fill="#1d5fa7" />
                  <rect x="66" y="64" width="14" height="14" fill="#7f1d1d" />
                  <rect x="80" y="64" width="16" height="14" fill="#e3422b" />
                  <rect x="66" y="78" width="14" height="36" fill="#0b0e14" />

                  {/* Row 2: A */}
                  <polygon points="128,64 114,90 142,90" fill="#1d5fa7" />
                  <polygon points="114,90 128,90 128,114 102,114" fill="#f5c230" />
                  <polygon points="128,90 142,90 154,114 128,114" fill="#e3422b" />
                  <circle cx="128" cy="96" r="6.5" fill="#0b0e14" />

                  {/* Row 2: R */}
                  <rect x="164" y="64" width="16" height="24" fill="#0b0e14" />
                  <rect x="164" y="88" width="16" height="26" fill="#e3422b" />
                  <path d="M180 64 A16 13 0 0 1 180 90 Z" fill="#f5c230" />
                  <polygon points="180,88 194,88 208,114 180,114" fill="#1d5fa7" />
                </g>
              </svg>
            </div>

            {/* Page Tabs */}
            <nav className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('banpick')}
                title="P/B Analysis"
                aria-label="P/B Analysis"
                className={`brawl-btn hidden h-10 w-11 items-center justify-center rounded-xl transition md:inline-flex ${
                  activeTab === 'banpick'
                    ? 'bg-[#FFC800] text-black'
                    : 'bg-[#131b33] text-slate-300 hover:bg-[#1e293b]'
                }`}
              >
                <Swords className="h-5 w-5" />
              </button>
              <button
                onClick={() => setActiveTab('mybrawler')}
                title="ME"
                aria-label="ME"
                className={`brawl-btn hidden h-10 w-11 items-center justify-center rounded-xl transition md:inline-flex ${
                  activeTab === 'mybrawler'
                    ? 'bg-[#00E5FF] text-black'
                    : 'bg-[#131b33] text-slate-300 hover:bg-[#1e293b]'
                }`}
              >
                <User className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setShowSettings((p) => !p)}
                title={t('設定', 'Settings')}
                aria-label={t('設定', 'Settings')}
                className={`brawl-btn hidden h-10 w-10 items-center justify-center rounded-xl transition md:inline-flex ${
                  showSettings
                    ? 'bg-[#00E5FF] text-black'
                    : 'bg-[#1e293b] text-slate-300 hover:bg-[#273549] hover:text-white'
                }`}
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleLang}
                title={t('切換為英文 (EN)', 'Switch to Traditional Chinese')}
                className="brawl-btn inline-flex h-10 items-center justify-center gap-1 rounded-xl bg-[#1e293b] px-3 text-xs font-black text-slate-300 transition hover:bg-[#273549] hover:text-white"
              >
                <Globe className="h-4 w-4" />
                <span>{lang === 'zh' ? '中' : 'EN'}</span>
              </button>
            </nav>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end">
            {greetingText && (
              <div className={`max-w-[240px] truncate rounded-xl border-2 border-black px-3.5 py-1.5 text-xs font-black shadow-[0_3px_0_#000] ${greetingColor}`}>
                {greetingText}
              </div>
            )}
            {indexData && (
              <button
                type="button"
                onClick={() => setShowUpdateInfo(true)}
                className="brawl-panel brawl-btn cursor-pointer rounded-xl bg-[#131b33] px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:bg-[#1e293b] hover:text-white"
              >
                {t('最後更新：', 'Updated: ')}
                {new Date(
                  activeTab === 'mybrawler' && playerLastUpdated
                    ? playerLastUpdated
                    : indexData.updated_at
                ).toLocaleString(
                  lang === 'zh' ? 'zh-TW' : 'en-US',
                  {
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  }
                )}
              </button>
            )}
          </div>
        </header>

        {activeTab === 'settings' && (
          <section className="brawl-panel rounded-2xl bg-[#131b33] p-5 text-white md:hidden">
            <div className="mb-4 flex items-center gap-2 border-b border-white/10 pb-3 text-base font-black">
              <Settings className="h-4 w-4 text-[#00E5FF]" />
              <span>{t('設定', 'Settings')}</span>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d1a]/70 p-3.5">
                <div>
                  <div className="text-sm font-bold text-white">{t('簡易模式', 'Simple Mode')}</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {t('隱藏選角與篩選列，免捲動直接查看地圖與前五名英雄', 'Compact view: pick map and see top 5 brawlers without scrolling')}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={simpleMode}
                  onClick={toggleSimpleMode}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                    simpleMode ? 'bg-[#84cc16]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                      simpleMode ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d1a]/70 p-3.5">
                <div>
                  <div className="text-sm font-bold text-white">{t('對局模式', 'Match Mode')}</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {t('精簡卡片按鈕與標籤，適合實戰快速點選', 'Compact cards and tags for live drafting')}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={matchMode}
                  onClick={() => setMatchMode((p) => !p)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                    matchMode ? 'bg-[#84cc16]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                      matchMode ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d1a]/70 p-3.5">
                <div>
                  <div className="text-sm font-bold text-white">{t('介面語言', 'Language')}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{lang === 'zh' ? '繁體中文' : 'English'}</div>
                </div>
                <button
                  type="button"
                  onClick={toggleLang}
                  className="brawl-btn rounded-lg bg-[#1e293b] px-3 py-1.5 text-xs font-black text-white"
                >
                  {lang === 'zh' ? 'Switch to EN' : '切換為中文'}
                </button>
              </div>
            </div>
            <div className="mt-4 border-t border-white/10 pt-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                {t('帳號管理', 'Account Management')}
              </div>
              {savedAccounts.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#090d1a]/50 p-3 text-xs text-slate-400">
                  {t('尚未儲存任何帳號', 'No saved accounts')}
                </div>
              ) : (
                <div className="space-y-2">
                  {savedAccounts.map((acc) => {
                    const isMe = playerProfile?.tag === acc.tag;
                    return (
                      <div
                        key={acc.tag}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090d1a]/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="truncate font-bold text-white">{acc.name}</span>
                          <span className="ml-1.5 font-mono text-[10px] text-slate-400">{acc.tag}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {isMe ? (
                            <span className="rounded bg-[#FFC800] px-1.5 py-0.5 text-[10px] font-black text-black">
                              {t('本人', 'Me')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                fetch(`/api/player/${encodeURIComponent(acc.tag.replace(/^#/, ''))}`)
                                  .then((r) => (r.ok ? r.json() : null))
                                  .then((data) => {
                                    if (data && !data.error) {
                                      setPlayerProfile(data);
                                      localStorage.setItem('banstar_player_profile', JSON.stringify(data));
                                    }
                                  })
                                  .catch(() => {});
                              }}
                              className="rounded-lg border border-[#FFC800]/40 bg-[#FFC800]/15 px-2 py-1 text-[10px] font-bold text-[#FFC800]"
                            >
                              {t('設為本人', 'Set Me')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const next = savedAccounts.filter((x) => x.tag !== acc.tag);
                              setSavedAccounts(next);
                              localStorage.setItem('banstar_tracked_tags', JSON.stringify(next));
                            }}
                            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] font-bold text-rose-300"
                          >
                            {t('移除', 'Remove')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'mybrawler' ? (
          <MyBrawlerTab
            profile={playerProfile}
            allBrawlersMeta={Object.values(tagMetaMap)}
            onProfileLoaded={handleProfileLoaded}
          />
        ) : activeTab === 'settings' ? null : (
          <>

      {/* Mode Tabs + 4-Column Map Selector (Clean 4x1 row on desktop) */}
      <section className="brawl-panel mb-6 rounded-2xl bg-[#131b33] p-4">
        <div className="mb-4 border-b-2 border-black/60 pb-3">
          <div className="mb-2 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
            {t('對戰模式', 'Game Modes')}
          </div>
          <div
            className="grid grid-cols-6 gap-2"
          >
            {availableModes.map((mode) => {
              const meta = MODE_LABELS[mode] ?? {
                label: mode,
                iconId: 48000000,
                activeBg: '#00E5FF',
                activeText: '#000000',
              };
              const isSelected = selectedMode === mode;
              return (
                <button
                  key={mode}
                  onClick={() => handleSelectMode(mode)}
                  title={meta.label}
                  style={
                    isSelected
                      ? { backgroundColor: meta.activeBg, color: meta.activeText }
                      : undefined
                  }
                  className={`brawl-btn flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition ${
                    isSelected
                      ? 'ring-2 ring-white'
                      : 'bg-[#1e293b] text-slate-300 hover:bg-[#273549]'
                  }`}
                >
                  <img
                    src={getModeIconUrl(mode)}
                    alt={meta.label}
                    className="h-5 w-5 shrink-0 object-contain"
                  />
                  {!matchMode && (
                    <span className="hidden md:inline">
                      {simpleMode ? (
                    <span>{lang === 'zh' ? (MODE_SHORT_ZH[mode] ?? meta.label) : (MODE_SHORT_EN[mode] ?? mode)}</span>
                  ) : (
                    <>
                      <span className="lg:hidden">
                        {lang === 'zh' ? (MODE_SHORT_ZH[mode] ?? meta.label) : (MODE_SHORT_EN[mode] ?? mode)}
                      </span>
                      <span className="hidden lg:inline">
                        {lang === 'zh' ? meta.label : (MODE_EN_LABELS[mode] ?? mode)}
                      </span>
                    </>
                  )}
                  {shortcutMode && (
                    <kbd className="hidden rounded bg-black/25 px-1 font-mono text-[10px] font-bold opacity-85 md:inline">
                      {availableModes.indexOf(mode) + 1}
                    </kbd>
                  )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Horizontal Map Row (Vertical cards: larger map image on top + name below) */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {modeMaps.map((m) => {
            const active = m.event_id === selectedEventId;
            return (
              <button
                key={m.event_id}
                onClick={() => setSelectedEventId(m.event_id)}
                className={`brawl-btn flex flex-col items-center justify-center gap-2 rounded-xl p-2.5 text-center transition ${
                  active
                    ? 'bg-[#1d4ed8] ring-2 ring-[#FFC800]'
                    : 'bg-[#0f172a] hover:bg-[#1e293b]'
                }`}
              >
                <div className="relative mx-auto flex w-full justify-center overflow-hidden rounded-lg md:w-[85%] md:border-2 md:border-black">
                  {shortcutMode && (
                    <kbd className="pointer-events-none absolute left-1.5 top-1.5 z-10 hidden rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFC800] md:inline">
                      {['Q', 'W', 'R', 'T'][modeMaps.indexOf(m)] ?? ''}
                    </kbd>
                  )}
                  <img
                    src={getMapImageUrl(m.event_id)}
                    alt={m.map_name}
                    className={`w-auto rounded-lg border-2 border-black object-cover md:w-full md:rounded-none md:border-0 md:object-bottom ${
                      matchMode ? 'h-20' : 'h-32 md:h-[196px]'
                    }`}
                  />
                  <div className="hidden md:inline-flex absolute bottom-2 left-1/2 -translate-x-1/2 max-w-[90%] items-center justify-center rounded-full bg-black/70 px-3 py-1 backdrop-blur-[2px]">
                    <span className="truncate text-xs font-black text-white sm:text-sm">
                      {lang === 'zh' ? getMapZhName(m.map_name) : m.map_name}
                    </span>
                  </div>
                </div>
                <div className="w-full md:hidden">
                  <div className="truncate text-xs font-black text-white sm:text-sm">
                    {lang === 'zh' ? getMapZhName(m.map_name) : m.map_name}
                  </div>
                  {showSampleDebug && (
                    <div className="mt-0.5 text-[11px] font-semibold text-cyan-300">
                      樣本：{m.total_matches} 場
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sticky Cyber Brawl Draft Bar */}

      {!simpleMode && (
      <DraftBar
        enemyIds={enemyIds}
        allyIds={allyIds}
        banIds={banIds}
        brawlerMap={brawlerMap}
        allBrawlers={fullMapBrawlers}
        allMaps={indexData?.maps ?? []}
        matchMode={matchMode}
        shortcutMode={shortcutMode}
        onToggleMatchMode={() => setMatchMode((p) => !p)}
        onAddEnemy={addEnemy}
        onAddAlly={addAlly}
        onAddBan={addBan}
        onSelectMap={(m) => {
          setSelectedMode(m.mode);
          setSelectedEventId(m.event_id);
        }}
        onUndoLast={handleUndoLast}
        onRemoveEnemy={(id) => setEnemyIds((p) => p.filter((x) => x !== id))}
        onRemoveAlly={(id) => setAllyIds((p) => p.filter((x) => x !== id))}
        onRemoveBan={(id) => setBanIds((p) => p.filter((x) => x !== id))}
        onClearAll={() => {
          setEnemyIds([]);
          setAllyIds([]);
          setBanIds([]);
          setActionHistory([]);
        }}
      />
      )}

      {/* Multi-Filter & Multi-Sort Control Panel */}
      {!simpleMode && (
      <section className="my-5 space-y-3 rounded-2xl border border-white/10 bg-[#131b33]/90 p-4 shadow-lg backdrop-blur-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search */}
          <div className="relative flex-1 lg:max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(
                '搜尋英雄（支援中英文）',
                'Search brawlers (EN / ZH)'
              )}
              className="w-full rounded-xl border border-white/15 bg-[#090d1a]/80 py-2 pl-9 pr-8 text-sm text-white placeholder-slate-400 transition focus:border-[#00E5FF] focus:outline-none"
            />
            {shortcutMode && (
              <kbd className="pointer-events-none absolute right-2.5 top-2.5 hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300 md:inline">
                /
              </kbd>
            )}
          </div>

          {/* Sort Metric (Click again to reverse) & Popularity Filter */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-slate-300">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#00E5FF]" />
              <span>{t('排序：', 'Sort:')}</span>
            </div>
            {(Object.keys(SORT_METRIC_LABELS) as SortMetric[]).map((metric) => {
              const isActive = sortBy === metric;
              return (
                <button
                  key={metric}
                  onClick={() => handleSortClick(metric)}
                  className={`brawl-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                    isActive
                      ? 'bg-[#FFC800] text-black'
                      : 'bg-[#1e293b] text-slate-300 hover:bg-[#273549]'
                  }`}
                >
                  <span>{lang === 'zh' ? SORT_METRIC_LABELS[metric] : SORT_METRIC_EN_LABELS[metric]}</span>
                  {isActive &&
                    (sortOrder === 'desc' ? (
                      <ArrowDown className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowUp className="h-3.5 w-3.5" />
                    ))}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((p) => !p)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition ${
                showAdvancedFilters ||
                selectedRoles.length > 0 ||
                selectedRanges.length > 0 ||
                onlyWallBreak ||
                selectedDraftOrders.length > 0 ||
                selectedPopularity.length < 3
                  ? 'border-[#00E5FF]/50 bg-[#00E5FF]/15 text-[#00E5FF]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>{t('進階篩選', 'Filters')}</span>
              {selectedRoles.length +
                selectedRanges.length +
                (onlyWallBreak ? 1 : 0) +
                selectedDraftOrders.length +
                (selectedPopularity.length < 3 ? 1 : 0) >
                0 && (
                <span className="rounded-full bg-[#00E5FF] px-1.5 py-0.5 text-[10px] font-black text-black">
                  {selectedRoles.length +
                    selectedRanges.length +
                    (onlyWallBreak ? 1 : 0) +
                    selectedDraftOrders.length +
                    (selectedPopularity.length < 3 ? 1 : 0)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Multi-Select Tactical Tag Filters (Progressive Disclosure) */}
        {showAdvancedFilters && (
          <div className="space-y-2.5 border-t border-white/10 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-300">{t('熱度：', 'Popularity:')}</span>
              {(
                [
                  { key: 'popular', label: t('熱門', 'Popular') },
                  { key: 'normal', label: t('一般', 'Normal') },
                  { key: 'niche', label: t('冷門', 'Niche') },
                ] as const
              ).map((item) => {
                const active = selectedPopularity.includes(item.key);
                return (
                  <button
                    key={item.key}
                    onClick={() => togglePopularity(item.key)}
                    className={`rounded-lg border px-3 py-1.5 font-semibold transition ${
                      active
                        ? 'border-lime-400/50 bg-lime-400/20 text-lime-300'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          <div className="flex flex-wrap items-center gap-2">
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
                  {lang === 'zh' ? ROLE_LABELS[role] : ROLE_EN_LABELS[role]}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 text-slate-300">
              <Crosshair className="h-3.5 w-3.5 text-[#00E5FF]" />
              <span>{t('特性：', 'Traits:')}</span>
            </div>
            {(Object.keys(RANGE_LABELS) as BrawlerStaticInfo['range'][]).map((range) => {
              const active = selectedRanges.includes(range);
              return (
                <button
                  key={range}
                  onClick={() => toggleRange(range)}
                  className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                    active
                      ? 'border-[#FFC800] bg-[#FFC800]/20 text-[#FFC800]'
                      : 'border-slate-700 bg-[#0f172a] text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {lang === 'zh' ? RANGE_LABELS[range] : RANGE_EN_LABELS[range]}
                </button>
              );
            })}

            <span className="mx-1 h-4 w-px bg-slate-700" />
            <button
              onClick={() => setOnlyWallBreak((p) => !p)}
              className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                onlyWallBreak
                  ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                  : 'border-slate-700 bg-[#0f172a] text-slate-400 hover:border-slate-500'
              }`}
            >
              {t('可破牆', 'Wall Break')}
            </button>

            <button
              onClick={() => toggleDraftOrder('first')}
              className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                selectedDraftOrders.includes('first')
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 bg-[#0f172a] text-slate-400 hover:border-slate-500'
              }`}
            >
              {t('首選', 'First Pick')}
            </button>

            <button
              onClick={() => toggleDraftOrder('last')}
              className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                selectedDraftOrders.includes('last')
                  ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-300'
                  : 'border-slate-700 bg-[#0f172a] text-slate-400 hover:border-slate-500'
              }`}
            >
              {t('尾選', 'Last Pick')}
            </button>

            {(selectedRoles.length > 0 ||
              selectedRanges.length > 0 ||
              onlyWallBreak ||
              selectedDraftOrders.length > 0) && (
              <button
                onClick={() => {
                  setSelectedRoles([]);
                  setSelectedRanges([]);
                  setOnlyWallBreak(false);
                  setSelectedDraftOrders([]);
                }}
                className="ml-auto text-xs font-semibold text-[#00E5FF] hover:underline"
              >
                清除標籤篩選
              </button>
            )}
          </div>
        </div>
        )}
      </section>
      )}

      {/* Centered Loading Overlay */}
      {isMapLoading && (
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

      {/* Supercell Style 5: Brawler Card Grid (compact in Match Mode) */}
      <section
        className={`transition-opacity duration-150 ${
          isMapLoading ? 'pointer-events-none opacity-50' : 'opacity-100'
        } ${
          simpleMode || matchMode
            ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'
            : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {scoredBrawlers.map((b, idx) => (
          <BrawlerCard
            key={b.id}
            brawler={b}
            rankIndex={b.sortRank ?? idx}
            tagMeta={tagMetaMap[String(b.id)]}
            showSampleDebug={showSampleDebug}
            compact={simpleMode || matchMode}
            isFocused={shortcutMode && idx === focusedBrawlerIdx}
            shortcutMode={shortcutMode}
            myPowerLevel={
              myBrawlerPowerMap ? (myBrawlerPowerMap.get(b.id) ?? null) : undefined
            }
            enemyDisabled={enemyIds.length >= 3}
            allyDisabled={allyIds.length >= 2}
            banDisabled={banIds.length >= 6}
            onAddEnemy={addEnemy}
            onAddAlly={addAlly}
            onAddBan={addBan}
            onOpenModal={setActiveBrawler}
          />
        ))}
      </section>

      {/* Shortcut Mode Floating Indicator + Help Modal */}
      {shortcutMode && (
        <button
          type="button"
          onClick={() => setShowShortcutHelp(true)}
          className="fixed bottom-4 right-4 z-40 hidden items-center gap-2 rounded-full border border-[#00E5FF]/50 bg-[#090d1a]/90 px-3.5 py-1.5 text-xs font-bold text-[#00E5FF] shadow-lg backdrop-blur-sm transition hover:bg-[#131b33] md:inline-flex"
        >
          <span>{t('Alt 快捷鍵模式中', 'Shortcut Mode (Alt)')}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white">?</span>
        </button>
      )}
      {showShortcutHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('快捷鍵一覽', 'Keyboard Shortcuts')}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowShortcutHelp(false)}
        >
          <div
            className="brawl-panel w-full max-w-md rounded-2xl bg-[#131b33] p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="text-base font-black text-[#00E5FF]">
                {t('快捷鍵一覽', 'Keyboard Shortcuts')}
              </span>
              <button
                type="button"
                aria-label={t('關閉', 'Close')}
                onClick={() => setShowShortcutHelp(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['Alt', t('開關快捷鍵模式', 'Toggle Shortcut Mode')],
                ['/ 或 Ctrl+K', t('搜尋英雄', 'Search Brawlers')],
                ['↑ ↓ ← →', t('移動焦點卡片', 'Move Card Focus')],
                ['E / A / B', t('敵方 / 我方 / 禁用', 'Enemy / Ally / Ban')],
                ['I', t('開啟英雄詳情', 'Open Brawler Info')],
                ['Z / X', t('撤銷 / 清空選角', 'Undo / Clear Draft')],
                ['1 ~ 6', t('切換對戰模式', 'Switch Mode')],
                ['Q / W / R / T', t('切換地圖 1~4', 'Switch Map 1-4')],
                ['M / S', t('對局 / 簡易模式', 'Match / Simple Mode')],
                ['?', t('開啟此說明', 'Toggle This Help')],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090d1a]/70 px-2.5 py-1.5">
                  <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFC800]">{key}</kbd>
                  <span className="truncate text-slate-300">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Brawler Detail Modal */}
      <BrawlerModal
        brawler={activeBrawler}
        brawlerMap={brawlerMap}
        tagMeta={activeBrawler ? tagMetaMap[String(activeBrawler.id)] : undefined}
        showSampleDebug={showSampleDebug}
        onClose={() => setActiveBrawler(null)}
      />
          </>
        )}

      {/* Mobile-only Material 3 Bottom Navigation Bar */}
      <nav
        aria-label={t('行動版導覽列', 'Mobile Navigation')}
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#090d1a]/95 px-2 py-2 backdrop-blur-md md:hidden"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('banpick')}
          className={`flex flex-col items-center gap-1 rounded-xl px-5 py-1.5 text-[11px] font-bold transition ${
            activeTab === 'banpick'
              ? 'bg-[#FFC800]/15 text-[#FFC800]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Swords className="h-5 w-5" />
          <span>{t('選角分析', 'Draft')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('mybrawler')}
          className={`flex flex-col items-center gap-1 rounded-xl px-5 py-1.5 text-[11px] font-bold transition ${
            activeTab === 'mybrawler'
              ? 'bg-[#00E5FF]/15 text-[#00E5FF]'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <User className="h-5 w-5" />
          <span>{t('個人與英雄', 'Me')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center gap-1 rounded-xl px-5 py-1.5 text-[11px] font-bold transition ${
            activeTab === 'settings'
              ? 'bg-white/15 text-white'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Settings className="h-5 w-5" />
          <span>{t('設定', 'Settings')}</span>
        </button>
      </nav>

      {/* Settings Modal */}
      {showSettings && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('設定', 'Settings')}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="brawl-panel w-full max-w-sm rounded-2xl bg-[#131b33] p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-black">
                <Settings className="h-4 w-4 text-[#00E5FF]" />
                <span>{t('顯示設定', 'Display Settings')}</span>
              </div>
              <button
                type="button"
                aria-label={t('關閉', 'Close')}
                onClick={() => setShowSettings(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d1a]/70 p-3.5">
              <div>
                <div className="text-sm font-bold text-white">
                  {t('簡易模式', 'Simple Mode')}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {t('隱藏選角與篩選列，免捲動直接查看地圖與前五名英雄', 'Compact view: pick map and see top 5 brawlers without scrolling')}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={simpleMode}
                onClick={toggleSimpleMode}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                  simpleMode ? 'bg-[#84cc16]' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                    simpleMode ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d1a]/70 p-3.5">
              <div>
                <div className="text-sm font-bold text-white">
                  {t('對局模式', 'Match Mode')}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {t('精簡卡片按鈕與標籤，適合實戰快速點選', 'Compact cards and tags for live drafting')}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={matchMode}
                onClick={() => setMatchMode((p) => !p)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                  matchMode ? 'bg-[#84cc16]' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                    matchMode ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 hidden items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#090d1a]/70 p-3.5 md:flex">
              <div>
                <div className="text-sm font-bold text-white">
                  {t('快捷鍵模式 (Alt)', 'Shortcut Mode (Alt)')}
                </div>
                <div className="mt-0.5 text-xs text-slate-400">
                  {t('單按 Alt 快速開關，支援方向鍵選角、E/A/B/I、1~6 切換模式', 'Press Alt to toggle; use arrows + E/A/B/I, 1-6 modes, / search')}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={shortcutMode}
                onClick={toggleShortcutMode}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                  shortcutMode ? 'bg-[#00E5FF]' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                    shortcutMode ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            {/* Account Management */}
            <div className="mt-4 border-t border-white/10 pt-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                {t('帳號管理', 'Account Management')}
              </div>
              {savedAccounts.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#090d1a]/50 p-3 text-xs text-slate-400">
                  {t('尚未儲存任何帳號', 'No saved accounts')}
                </div>
              ) : (
                <div className="space-y-2">
                  {savedAccounts.map((acc) => {
                    const isMe = playerProfile?.tag === acc.tag;
                    return (
                      <div
                        key={acc.tag}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090d1a]/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="truncate font-bold text-white">{acc.name}</span>
                          <span className="ml-1.5 font-mono text-[10px] text-slate-400">{acc.tag}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {isMe ? (
                            <span className="rounded bg-[#FFC800] px-1.5 py-0.5 text-[10px] font-black text-black">
                              {t('本人', 'Me')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                fetch(`/api/player/${encodeURIComponent(acc.tag.replace(/^#/, ''))}`)
                                  .then((r) => (r.ok ? r.json() : null))
                                  .then((data) => {
                                    if (data && !data.error) {
                                      setPlayerProfile(data);
                                      localStorage.setItem('banstar_player_profile', JSON.stringify(data));
                                    }
                                  })
                                  .catch(() => {});
                              }}
                              className="rounded-lg border border-[#FFC800]/40 bg-[#FFC800]/15 px-2 py-1 text-[10px] font-bold text-[#FFC800] hover:bg-[#FFC800]/25"
                            >
                              {t('設為本人', 'Set Me')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const next = savedAccounts.filter((x) => x.tag !== acc.tag);
                              setSavedAccounts(next);
                              localStorage.setItem('banstar_tracked_tags', JSON.stringify(next));
                            }}
                            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25"
                          >
                            {t('移除', 'Remove')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showUpdateInfo && indexData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowUpdateInfo(false)}
        >
          <div
            className="brawl-panel w-full max-w-sm rounded-2xl bg-[#131b33] p-5 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b-2 border-black/60 pb-2">
              <h3 className="text-base font-black text-[#FFC800]">
                {t('資料庫更新資訊', 'Database Update Info')}
              </h3>
              <button
                type="button"
                onClick={() => setShowUpdateInfo(false)}
                className="rounded-lg px-2 py-0.5 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#0b1021] px-3 py-2">
                <span className="text-slate-400">最後更新時間</span>
                <span className="font-bold text-white">
                  {new Date(indexData.updated_at).toLocaleString('zh-TW', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#0b1021] px-3 py-2">
                <span className="text-slate-400">{t('收錄場數', 'Matches Recorded')}</span>
                <span className="font-bold text-[#00E5FF]">
                  {(
                    indexData.total_matches ??
                    indexData.maps.reduce((acc, m) => acc + m.total_matches, 0)
                  ).toLocaleString()}{' '}
                  場
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#0b1021] px-3 py-2">
                <span className="text-slate-400">{t('資料範圍', 'Data Range')}</span>
                <span className="font-bold text-slate-200">
                  {indexData.oldest_match_at && indexData.newest_match_at
                    ? `${indexData.oldest_match_at.slice(0, 4)}/${indexData.oldest_match_at.slice(4, 6)}/${indexData.oldest_match_at.slice(6, 8)} ～ ${indexData.newest_match_at.slice(0, 4)}/${indexData.newest_match_at.slice(4, 6)}/${indexData.newest_match_at.slice(6, 8)}`
                    : '近 21 天排位賽'}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-[#0b1021] px-3 py-2">
                <span className="text-slate-400">{t('對戰類型', 'Match Type')}</span>
                <span className="font-bold text-emerald-300">{t('排位賽', 'Ranked')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-12 flex flex-col items-center justify-between gap-3 border-t-2 border-black pt-6 text-xs text-slate-500 sm:flex-row">
        <span>
          This content is not affiliated with, endorsed, sponsored, or specifically approved by
          Supercell and Supercell is not responsible for it.
        </span>
        <button
          onClick={() => setShowSampleDebug((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-[11px] text-slate-400 hover:text-slate-200"
        >
          {showSampleDebug ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
          {showSampleDebug ? '隱藏樣本數據' : '檢視樣本數據'}
        </button>
      </footer>
      </main>
    </div>
  );
}
