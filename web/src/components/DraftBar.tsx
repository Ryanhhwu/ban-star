'use client';

import { useEffect, useRef, useState } from 'react';
import { BrawlerMapStat, MapIndexEntry } from '@/types/brawl';
import { estimateMatchWinRate, getBrawlerImageUrl } from '@/lib/bpScoring';
import { getBrawlerStaticInfo, getMapZhName } from '@/lib/zhTwMap';
import {
  parseVoiceAlternatives,
  playVoiceBeep,
  VoicePrefix,
} from '@/lib/voiceDraft';
import { RollingNumber } from '@/components/RollingNumber';
import {
  recognizeDraftFromImage,
  ScreenshotDraftResult,
} from '@/lib/screenshotDraft';
import {
  Ban,
  Camera,
  HelpCircle,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }> & { length: number; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface DraftBarProps {
  enemyIds: number[];
  allyIds: number[];
  banIds: number[];
  brawlerMap: Map<number, BrawlerMapStat>;
  allBrawlers: BrawlerMapStat[];
  allMaps: MapIndexEntry[];
  matchMode: boolean;
  onToggleMatchMode: () => void;
  onAddEnemy: (id: number) => void;
  onAddAlly: (id: number) => void;
  onAddBan: (id: number) => void;
  onSelectMap: (map: MapIndexEntry) => void;
  onUndoLast: () => void;
  onRemoveEnemy: (id: number) => void;
  onRemoveAlly: (id: number) => void;
  onRemoveBan: (id: number) => void;
  onClearAll: () => void;
}

const PREFIX_LABELS: Record<VoicePrefix, string> = {
  ban: '禁用',
  enemy: '敵方',
  ally: '我方',
  map: '地圖',
  remove: '移除',
};

const PREFIX_COLORS: Record<VoicePrefix, string> = {
  ban: 'bg-[#FFC800] text-black ring-[#FFC800]/60',
  enemy: 'bg-rose-500 text-white ring-rose-400/60',
  ally: 'bg-cyan-500 text-black ring-cyan-300/60',
  map: 'bg-amber-500 text-black ring-amber-300/60',
  remove: 'bg-emerald-500 text-black ring-emerald-300/60',
};

const PREFIX_BAR_COLORS: Record<VoicePrefix, string> = {
  ban: 'bg-[#FFC800]',
  enemy: 'bg-rose-500',
  ally: 'bg-cyan-400',
  map: 'bg-amber-400',
  remove: 'bg-emerald-400',
};

export function DraftBar({
  enemyIds,
  allyIds,
  banIds,
  brawlerMap,
  allBrawlers,
  allMaps,
  matchMode,
  onToggleMatchMode,
  onAddEnemy,
  onAddAlly,
  onAddBan,
  onSelectMap,
  onUndoLast,
  onRemoveEnemy,
  onRemoveAlly,
  onRemoveBan,
  onClearAll,
}: DraftBarProps) {
  const hasAny = enemyIds.length > 0 || allyIds.length > 0 || banIds.length > 0;
  const estWinRate = estimateMatchWinRate(brawlerMap, allyIds, enemyIds);

  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [activePrefix, setActivePrefix] = useState<VoicePrefix | null>(null);
  const [lastVoiceTarget, setLastVoiceTarget] = useState<string | null>(null);
  const [showVoiceHelp, setShowVoiceHelp] = useState(false);
  const [showScreenshotModal, setShowScreenshotModal] = useState(false);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<ScreenshotDraftResult | null>(
    null
  );
  const [eqLevels, setEqLevels] = useState<number[]>([6, 6, 6, 6, 6, 6, 6]);
  const recognitionRef = useRef<SpeechRecLike | null>(null);
  const voiceActiveRef = useRef(false);
  const activePrefixRef = useRef<VoicePrefix | null>(null);
  const interimResultIdxRef = useRef<number>(-1);
  const interimPickedIdsRef = useRef<Set<number>>(new Set());
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const handlersRef = useRef({
    allBrawlers,
    allMaps,
    enemyCount: enemyIds.length,
    allyCount: allyIds.length,
    banCount: banIds.length,
    onAddEnemy,
    onAddAlly,
    onAddBan,
    onRemoveEnemy,
    onRemoveAlly,
    onRemoveBan,
    onSelectMap,
    onUndoLast,
    onClearAll,
  });
  handlersRef.current = {
    allBrawlers,
    allMaps,
    enemyCount: enemyIds.length,
    allyCount: allyIds.length,
    banCount: banIds.length,
    onAddEnemy,
    onAddAlly,
    onAddBan,
    onRemoveEnemy,
    onRemoveAlly,
    onRemoveBan,
    onSelectMap,
    onUndoLast,
    onClearAll,
  };

  const updatePrefix = (p: VoicePrefix | null) => {
    activePrefixRef.current = p;
    setActivePrefix(p);
  };

  const stopAudioMeter = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
      audioStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setEqLevels([6, 6, 6, 6, 6, 6, 6]);
  };

  const startAudioMeter = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!voiceActiveRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      audioStreamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!voiceActiveRef.current) return;
        analyser.getByteFrequencyData(data);
        const next: number[] = [];
        for (let i = 0; i < 7; i++) {
          const val = data[i + 1] ?? 0;
          next.push(Math.max(6, Math.min(26, Math.round(6 + (val / 255) * 20))));
        }
        setEqLevels(next);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback silently if mic meter permission is unavailable
    }
  };

  const stopVoice = (playTone = true) => {
    voiceActiveRef.current = false;
    setVoiceActive(false);
    updatePrefix(null);
    stopAudioMeter();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    if (playTone) {
      playVoiceBeep('stop');
    }
  };

  const toggleVoiceControl = () => {
    if (voiceActive) {
      stopVoice(true);
      setVoiceStatus('語音控制已關閉');
      return;
    }

    if (typeof window === 'undefined') return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceStatus('此瀏覽器不支援語音控制（請使用 Chrome / Edge）');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'zh-TW';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 5;

    rec.onresult = (ev) => {
      const lastIdx = ev.results.length - 1;
      const result = ev.results[lastIdx];
      if (!result) return;

      if (interimResultIdxRef.current !== lastIdx) {
        interimResultIdxRef.current = lastIdx;
        interimPickedIdsRef.current.clear();
      }

      const transcripts: string[] = [];
      for (let i = 0; i < result.length; i++) {
        const t = result[i]?.transcript?.trim();
        if (t) transcripts.push(t);
      }
      if (transcripts.length === 0) return;

      const isFinal = result.isFinal;
      const action = parseVoiceAlternatives(
        transcripts,
        activePrefixRef.current,
        handlersRef.current.allBrawlers,
        handlersRef.current.allMaps,
        !isFinal
      );

      if (!action) {
        if (isFinal) {
          interimPickedIdsRef.current.clear();
          setVoiceStatus(
            `聽到「${transcripts[0]}」（請說 禁用 / 敵方 / 我方 / 地圖）`
          );
        }
        return;
      }

      if (action.type === 'stop_voice') {
        if (!isFinal) return;
        stopVoice(true);
        setVoiceStatus('已透過語音關閉');
        return;
      }

      if (action.type === 'clear_all') {
        if (!isFinal) return;
        playVoiceBeep('ok');
        handlersRef.current.onClearAll();
        setVoiceStatus('已清除所有選角');
        return;
      }

      if (action.type === 'undo_last') {
        if (!isFinal) return;
        playVoiceBeep('ok');
        handlersRef.current.onUndoLast();
        setVoiceStatus('已取消上一個操作');
        return;
      }

      if (action.type === 'set_prefix') {
        if (activePrefixRef.current !== action.prefix) {
          playVoiceBeep('ok');
          updatePrefix(action.prefix);
          setLastVoiceTarget(null);
          setVoiceStatus(`已切換至【${PREFIX_LABELS[action.prefix]}】模式`);
        }
        return;
      }

      if (action.type === 'select_map') {
        if (!isFinal) return;
        playVoiceBeep('ok');
        updatePrefix(action.nextPrefix);
        handlersRef.current.onSelectMap(action.map);
        const mapZh = getMapZhName(action.map.map_name);
        setLastVoiceTarget(mapZh);
        setVoiceStatus(`「${transcripts[0]}」➔ 地圖 ${mapZh}`);
        return;
      }

      if (action.type === 'remove') {
        const fresh = action.brawlers.filter(
          (b) => !interimPickedIdsRef.current.has(b.id)
        );
        if (fresh.length > 0) {
          playVoiceBeep('ok');
          updatePrefix('remove');
          fresh.forEach((b) => {
            interimPickedIdsRef.current.add(b.id);
            handlersRef.current.onRemoveEnemy(b.id);
            handlersRef.current.onRemoveAlly(b.id);
            handlersRef.current.onRemoveBan(b.id);
          });
          const names = fresh
            .map((b) => getBrawlerStaticInfo(b.name).zh)
            .join('、');
          setLastVoiceTarget(names);
          setVoiceStatus(`「${transcripts[0]}」➔ 移除 ${names}`);
        }
        if (isFinal) interimPickedIdsRef.current.clear();
        return;
      }

      if (action.type === 'pick') {
        const isFull =
          (action.target === 'enemy' && handlersRef.current.enemyCount >= 3) ||
          (action.target === 'ally' && handlersRef.current.allyCount >= 2) ||
          (action.target === 'ban' && handlersRef.current.banCount >= 6);
        if (isFull) {
          if (isFinal) {
            interimPickedIdsRef.current.clear();
            setVoiceStatus(
              `${PREFIX_LABELS[action.target]}已達上限，請說其他指令切換`
            );
          }
          return;
        }
        const fresh = action.brawlers.filter(
          (b) => !interimPickedIdsRef.current.has(b.id)
        );
        if (fresh.length > 0) {
          playVoiceBeep('ok');
          updatePrefix(action.target);
          fresh.forEach((b) => {
            interimPickedIdsRef.current.add(b.id);
            if (action.target === 'enemy') handlersRef.current.onAddEnemy(b.id);
            else if (action.target === 'ally') handlersRef.current.onAddAlly(b.id);
            else handlersRef.current.onAddBan(b.id);
          });
          const names = fresh
            .map((b) => getBrawlerStaticInfo(b.name).zh)
            .join('、');
          setLastVoiceTarget(names);
          setVoiceStatus(
            `「${transcripts[0]}」➔ ${PREFIX_LABELS[action.target]} ${names}`
          );
        }
        if (isFinal) interimPickedIdsRef.current.clear();
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        stopVoice(false);
        setVoiceStatus('無法存取麥克風或語音服務，請改用 Chrome / Edge 開啟');
      } else if (ev.error === 'network') {
        stopVoice(false);
        setVoiceStatus('內嵌瀏覽器無法連線語音辨識服務，請改用 Chrome / Edge');
      } else if (ev.error === 'audio-capture') {
        stopVoice(false);
        setVoiceStatus('找不到麥克風裝置');
      }
    };

    rec.onend = () => {
      // Auto-restart with a short delay so Chrome finishes tearing down the session
      if (voiceActiveRef.current && recognitionRef.current === rec) {
        setTimeout(() => {
          if (voiceActiveRef.current && recognitionRef.current === rec) {
            try {
              rec.start();
            } catch {
              stopVoice(false);
            }
          }
        }, 150);
      }
    };

    try {
      rec.start();
      recognitionRef.current = rec;
      voiceActiveRef.current = true;
      setVoiceActive(true);
      setVoiceStatus('聆聽中：請說「禁用 / 敵方 / 我方 + 角色名」或「關閉語音」');
      playVoiceBeep('start');
      startAudioMeter();
    } catch {
      setVoiceStatus('無法啟動麥克風');
    }
  };

  useEffect(() => {
    return () => {
      voiceActiveRef.current = false;
      stopAudioMeter();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const handleScanImage = async (blob: Blob) => {
    setScanLoading(true);
    try {
      const res = await recognizeDraftFromImage(blob, allBrawlers);
      setScanResult(res);
    } finally {
      setScanLoading(false);
    }
  };

  const applyScanResult = () => {
    if (!scanResult) return;
    onClearAll();
    scanResult.enemy.slice(0, 3).forEach((b) => onAddEnemy(b.id));
    scanResult.ally.slice(0, 2).forEach((b) => onAddAlly(b.id));
    scanResult.ban.slice(0, 6).forEach((b) => onAddBan(b.id));
    setShowScreenshotModal(false);
    setScanResult(null);
  };

  const winRateColor =
    estWinRate === null
      ? 'text-slate-400'
      : estWinRate >= 52
        ? 'text-[#84cc16]'
        : estWinRate <= 48
          ? 'text-rose-400'
          : 'text-[#FFC800]';

  return (
    <div className="brawl-panel sticky top-2 z-30 rounded-2xl bg-[#131b33]/95 p-4 backdrop-blur-xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Enemy (row 1), Ally (row 2), Ban (row 3) */}
        <div className="flex flex-col gap-2.5">
          {/* Enemy Picks */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex w-28 items-center gap-1.5 text-sm font-bold tracking-wide text-rose-400">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>敵方已選 ({enemyIds.length}/3)</span>
            </div>
            <div className="flex items-center gap-2">
              {[0, 1, 2].map((idx) => {
                const id = enemyIds[idx];
                const brawler = id ? brawlerMap.get(id) : undefined;
                return brawler ? (
                  <button
                    key={id}
                    onClick={() => onRemoveEnemy(id)}
                    title={`移除 ${brawler.name}`}
                    className="group relative flex h-12 w-12 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-rose-500 bg-slate-900 shadow-[0_0_12px_rgba(244,63,94,0.35)]"
                  >
                    <img
                      src={getBrawlerImageUrl(id)}
                      alt={brawler.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/75 px-1 text-center text-[9px] font-bold text-white">
                      {brawler.name}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center bg-black/65 opacity-0 transition group-hover:opacity-100">
                      <X className="h-4 w-4 text-white" />
                    </span>
                  </button>
                ) : (
                  <div
                    key={`empty-e-${idx}`}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-rose-500/30 bg-rose-950/15 text-xs font-medium text-rose-400/50"
                  >
                    敵 {idx + 1}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ally Picks */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex w-28 items-center gap-1.5 text-sm font-bold tracking-wide text-cyan-400">
              <Users className="h-4 w-4 shrink-0" />
              <span>我方隊友 ({allyIds.length}/2)</span>
            </div>
            <div className="flex items-center gap-2">
              {[0, 1].map((idx) => {
                const id = allyIds[idx];
                const brawler = id ? brawlerMap.get(id) : undefined;
                return brawler ? (
                  <button
                    key={id}
                    onClick={() => onRemoveAlly(id)}
                    title={`移除 ${brawler.name}`}
                    className="group relative flex h-12 w-12 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-cyan-400 bg-slate-900 shadow-[0_0_12px_rgba(34,211,238,0.35)]"
                  >
                    <img
                      src={getBrawlerImageUrl(id)}
                      alt={brawler.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 truncate bg-black/75 px-1 text-center text-[9px] font-bold text-white">
                      {brawler.name}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center bg-black/65 opacity-0 transition group-hover:opacity-100">
                      <X className="h-4 w-4 text-white" />
                    </span>
                  </button>
                ) : (
                  <div
                    key={`empty-a-${idx}`}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-cyan-400/30 bg-cyan-950/15 text-xs font-medium text-cyan-400/50"
                  >
                    友 {idx + 1}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Always-Visible 6 Ban Slots */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex w-28 items-center gap-1.5 text-sm font-bold tracking-wide text-amber-400">
              <Ban className="h-4 w-4 shrink-0" />
              <span>禁用角色 ({banIds.length}/6)</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const id = banIds[idx];
                const brawler = id ? brawlerMap.get(id) : undefined;
                return brawler ? (
                  <button
                    key={id}
                    onClick={() => onRemoveBan(id)}
                    title={`解除禁用 ${brawler.name}`}
                    className="group relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border-2 border-amber-400 bg-slate-900"
                  >
                    <img
                      src={getBrawlerImageUrl(id)}
                      alt={brawler.name}
                      className="h-full w-full object-cover opacity-75 grayscale"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/65 opacity-0 transition group-hover:opacity-100">
                      <X className="h-4 w-4 text-white" />
                    </span>
                  </button>
                ) : (
                  <div
                    key={`empty-b-${idx}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-amber-400/30 bg-amber-950/15 text-[10px] font-medium text-amber-400/50"
                  >
                    禁 {idx + 1}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Voice Control Card Block (bottom-aligned, left of Win Rate) + Win Rate & Controls */}
        <div className="flex flex-nowrap items-end justify-between gap-2 border-t border-slate-800 pt-3 sm:justify-end sm:gap-3 sm:border-t-0 sm:pt-0">
          {/* Voice Control: Absolute upward popup with thin border so opening never shifts layout height */}
          <div className="relative w-36 shrink-0 sm:w-44">
            <div
              className={`absolute bottom-full left-0 z-30 mb-1.5 w-full origin-bottom rounded-2xl border border-cyan-400/40 bg-[#090d1a]/95 p-2.5 shadow-lg backdrop-blur-sm transition-all duration-200 ease-out ${
                voiceActive
                  ? 'translate-y-0 scale-y-100 opacity-100'
                  : 'pointer-events-none translate-y-2 scale-y-0 opacity-0'
              }`}
            >
              {/* Top: [命令] + 角色/地圖 */}
              <div className="mb-2 flex min-h-[26px] items-center justify-between gap-1.5">
                {activePrefix ? (
                  <span
                    className={`shrink-0 rounded-lg border border-black px-2 py-0.5 text-[11px] font-black ${PREFIX_COLORS[activePrefix]}`}
                  >
                    {PREFIX_LABELS[activePrefix]}
                  </span>
                ) : (
                  <span className="text-[11px] font-bold text-slate-400">
                    聆聽中...
                  </span>
                )}
                {lastVoiceTarget && (
                  <span className="truncate text-xs font-black text-white">
                    {lastVoiceTarget}
                  </span>
                )}
              </div>

              {/* Bottom: Live Audio Equalizer Bars */}
              <div className="flex h-7 items-end justify-center gap-1.5">
                {eqLevels.map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}px` }}
                    className={`w-1.5 rounded-full transition-[height] duration-75 ${
                      activePrefix ? PREFIX_BAR_COLORS[activePrefix] : 'bg-[#00E5FF]'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={toggleVoiceControl}
              className={`brawl-btn inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black transition ${
                voiceActive
                  ? `ring-2 ${
                      activePrefix
                        ? PREFIX_COLORS[activePrefix]
                        : 'bg-rose-500 text-white ring-white'
                    }`
                  : 'bg-[#1e293b] text-[#00E5FF] hover:bg-[#273549]'
              }`}
            >
              {voiceActive ? (
                <Mic className="h-3.5 w-3.5" />
              ) : (
                <MicOff className="h-3.5 w-3.5" />
              )}
              <span>{voiceActive ? 'Listening...' : 'Voice Control'}</span>
            </button>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2 rounded-xl border-2 border-black bg-[#090d1a] px-3 py-1.5 shadow-[0_3px_0_#000] sm:gap-3 sm:px-4 sm:py-2">
              <TrendingUp className="h-5 w-5 text-[#00E5FF]" />
              <div className="text-right">
                <div className="text-[11px] font-bold text-slate-400">系統預估勝率</div>
                <div className={`text-2xl font-black leading-tight ${winRateColor}`}>
                  <RollingNumber value={estWinRate} decimals={1} suffix="%" />
                </div>
              </div>
            </div>

            <div className="relative flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setScanResult(null);
                setShowScreenshotModal(true);
              }}
              title="截圖辨識選角"
              aria-label="截圖辨識選角"
              className="brawl-btn inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#1e293b] text-[#00E5FF] transition hover:bg-[#273549]"
            >
              <Camera className="h-4 w-4" />
            </button>

            {/* Help [?] Button aligned with Match Mode */}
            <button
              type="button"
              onClick={() => setShowVoiceHelp(true)}
              title="語音控制說明"
              aria-label="語音控制說明"
              className="brawl-btn inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#1e293b] text-slate-300 transition hover:bg-[#273549] hover:text-[#FFC800]"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Match Mode Left/Right Slider Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={matchMode}
              onClick={onToggleMatchMode}
              className="inline-flex h-8 items-center gap-2 text-xs font-bold text-slate-200"
            >
              <span>對局模式</span>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                  matchMode ? 'bg-[#84cc16]' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                    matchMode ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            {hasAny && (
              <button
                onClick={onClearAll}
                className="brawl-btn inline-flex items-center gap-1 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                清空
              </button>
            )}
          </div>
          </div>

        </div>
      </div>

      {showScreenshotModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowScreenshotModal(false)}
          onPaste={(e) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (let i = 0; i < items.length; i++) {
              if (items[i].type.startsWith('image/')) {
                const file = items[i].getAsFile();
                if (file) handleScanImage(file);
                break;
              }
            }
          }}
        >
          <div
            className="brawl-panel w-full max-w-md rounded-2xl bg-[#131b33] p-5 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b-2 border-black/60 pb-2">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-[#00E5FF]" />
                <h3 className="text-base font-black text-[#FFC800]">
                  截圖辨識選角（測試版）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowScreenshotModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-cyan-500/40 bg-[#0b1021] p-5 text-center transition hover:border-[#00E5FF]">
              <Camera className="h-7 w-7 text-[#00E5FF]" />
              <div className="text-xs font-bold text-slate-200">
                點擊上傳選角截圖，或直接按 <span className="text-[#FFC800]">Ctrl+V</span> 貼上圖片
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleScanImage(file);
                }}
              />
            </label>

            {scanLoading && (
              <div className="mt-3 text-center text-xs font-bold text-[#00E5FF]">
                正在比對頭像特徵...
              </div>
            )}

            {scanResult && !scanLoading && (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="rounded-xl border border-slate-700 bg-[#0b1021] p-3 space-y-1.5">
                  <div>
                    <span className="font-bold text-rose-400">敵方：</span>
                    {scanResult.enemy.length > 0
                      ? scanResult.enemy
                          .map((b) => getBrawlerStaticInfo(b.name).zh)
                          .join('、')
                      : '未偵測到'}
                  </div>
                  <div>
                    <span className="font-bold text-cyan-300">我方：</span>
                    {scanResult.ally.length > 0
                      ? scanResult.ally
                          .map((b) => getBrawlerStaticInfo(b.name).zh)
                          .join('、')
                      : '未偵測到'}
                  </div>
                  <div>
                    <span className="font-bold text-[#FFC800]">禁用：</span>
                    {scanResult.ban.length > 0
                      ? scanResult.ban
                          .map((b) => getBrawlerStaticInfo(b.name).zh)
                          .join('、')
                      : '未偵測到'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={applyScanResult}
                  className="brawl-btn w-full rounded-xl bg-[#FFC800] py-2 text-xs font-black text-black hover:bg-amber-300"
                >
                  套用辨識結果
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showVoiceHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowVoiceHelp(false)}
        >
          <div
            className="brawl-panel w-full max-w-md rounded-2xl bg-[#131b33] p-5 text-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b-2 border-black/60 pb-2">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[#00E5FF]" />
                <h3 className="text-base font-black text-[#FFC800]">
                  語音控制功能說明
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowVoiceHelp(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed">
              <p className="text-slate-300">
                支援<strong className="text-white">中英文混用</strong>與<strong className="text-white">同音字自動矯正</strong>。說出前綴後會維持該模式，直到說出下一個前綴切換。
              </p>

              <div className="rounded-xl border border-slate-700/80 bg-[#0b1021] p-3">
                <div className="mb-1.5 font-extrabold text-cyan-300">
                  前綴模式指令
                </div>
                <ul className="space-y-1 text-slate-200">
                  <li><span className="font-bold text-[#FFC800]">禁用 / ban</span>：加入禁用角色（例：「禁用 雪莉」）</li>
                  <li><span className="font-bold text-rose-400">敵方 / 對手</span>：加入敵方已選（例：「敵方 柯爾特」）</li>
                  <li><span className="font-bold text-cyan-300">我方 / 隊友</span>：加入我方隊友（例：「我方 波可」）</li>
                  <li><span className="font-bold text-amber-300">地圖 / 換地圖</span>：切換地圖（例：「地圖 射擊之星」）</li>
                  <li><span className="font-bold text-emerald-300">移除 / 刪除</span>：移除指定角色（例：「移除 雪莉」）</li>
                </ul>
              </div>

              <div className="rounded-xl border border-slate-700/80 bg-[#0b1021] p-3">
                <div className="mb-1.5 font-extrabold text-cyan-300">
                  快捷控制指令
                </div>
                <ul className="space-y-1 text-slate-200">
                  <li><span className="font-bold text-white">取消 / 撤銷</span>：撤回上一個選角或禁用</li>
                  <li><span className="font-bold text-white">清除 / 清空</span>：清空所有已選與禁用角色</li>
                  <li><span className="font-bold text-white">關閉語音 / 停止</span>：關閉麥克風聆聽</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
