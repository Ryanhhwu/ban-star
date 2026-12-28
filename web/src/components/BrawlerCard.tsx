'use client';

import { useEffect, useRef } from 'react';
import { BrawlerTagMeta, ScoredBrawler } from '@/types/brawl';
import { getBrawlerImageUrl } from '@/lib/bpScoring';
import { useBrawlerTint } from '@/lib/colorExtract';
import { useLang } from '@/lib/i18n';
import { getBrawlerStaticInfo, ROLE_LABELS, ROLE_SHORT_LABELS } from '@/lib/zhTwMap';
import { RollingNumber } from '@/components/RollingNumber';
import { AlertTriangle, Ban, Info, Shield, Swords } from 'lucide-react';

interface BrawlerCardProps {
  brawler: ScoredBrawler;
  rankIndex: number;
  tagMeta?: BrawlerTagMeta;
  showSampleDebug: boolean;
  compact?: boolean;
  isFocused?: boolean;
  shortcutMode?: boolean;
  myPowerLevel?: number | null; // undefined = not loaded; null = not unlocked; 1..11 = level
  enemyDisabled: boolean;
  allyDisabled: boolean;
  banDisabled: boolean;
  onAddEnemy: (id: number) => void;
  onAddAlly: (id: number) => void;
  onAddBan: (id: number) => void;
  onOpenModal: (b: ScoredBrawler) => void;
}

export function BrawlerCard({
  brawler: b,
  rankIndex: idx,
  tagMeta,
  showSampleDebug,
  compact = false,
  isFocused = false,
  shortcutMode = false,
  myPowerLevel,
  enemyDisabled,
  allyDisabled,
  banDisabled,
  onAddEnemy,
  onAddAlly,
  onAddBan,
  onOpenModal,
}: BrawlerCardProps) {
  const { lang, t } = useLang();
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shortcutMode && isFocused && cardRef.current) {
      cardRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [shortcutMode, isFocused]);
  const tintGradient = useBrawlerTint(b.id);
  const info = getBrawlerStaticInfo(b.name, tagMeta?.tactical_tags);
  const isTop3 = idx < 3;
  const isNiche = b.pick_rate < 0.008;
  const isPopular = b.pick_rate >= 0.025;
  const showNotMaxWarning = myPowerLevel !== undefined && (myPowerLevel === null || myPowerLevel < 11);
  const notMaxTitle =
    myPowerLevel === null
      ? '尚未解鎖此角色（非 11 等）'
      : `此角色尚未練滿 11 等（目前 Lv.${myPowerLevel}）`;

  return (
    <div
      ref={cardRef}
      style={{
        ...(tintGradient ? { backgroundImage: tintGradient } : {}),
        ...(tagMeta?.rarity?.color
          ? {
              backgroundImage: [
                `radial-gradient(circle at 100% 100%, ${tagMeta.rarity.color}40 0%, transparent 55%)`,
                tintGradient,
              ]
                .filter(Boolean)
                .join(', '),
            }
          : {}),
      }}
      className={`brawl-card relative flex scroll-mt-56 flex-col justify-between overflow-hidden rounded-2xl bg-[#131b33] transition duration-150 hover:-translate-y-0.5 ${
        isFocused ? 'scale-[1.01] ring-2 ring-[#00E5FF] shadow-[0_0_24px_rgba(0,229,255,0.5)]' : ''
      } ${
        compact ? 'p-2.5' : 'p-4'
      }`}
    >
      {isFocused && (
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`card-flow-${b.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#FFC800" />
            </linearGradient>
          </defs>
          <rect
            x="1.5"
            y="1.5"
            width="calc(100% - 3px)"
            height="calc(100% - 3px)"
            rx="15"
            ry="15"
            fill="none"
            stroke={`url(#card-flow-${b.id})`}
            strokeWidth="2.5"
            pathLength={100}
            strokeDasharray="28 72"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="100"
              to="0"
              dur="1.8s"
              repeatCount="indefinite"
            />
          </rect>
        </svg>
      )}
      {tagMeta?.rarity?.color && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-20 w-20 rounded-br-2xl"
          style={{
            background: `radial-gradient(circle at 100% 100%, ${tagMeta.rarity.color}99 0%, ${tagMeta.rarity.color}33 45%, transparent 72%)`,
          }}
        />
      )}
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <img
                src={getBrawlerImageUrl(b.id)}
                alt={b.name}
                className={`rounded-xl border-2 border-black bg-slate-900 object-cover ${
                  compact ? 'h-10 w-10' : 'h-14 w-14'
                }`}
              />
              <span
                className={`absolute -left-2 -top-2 flex items-center justify-center rounded-lg px-1.5 font-black ${
                  compact ? 'h-5 min-w-[20px] text-[10px]' : 'h-6 min-w-[24px] text-[11px]'
                } ${
                  idx === 0
                    ? 'bg-gradient-to-br from-[#FFF3B0] via-[#FFD700] to-[#B8860B] text-black'
                    : idx === 1
                      ? 'bg-gradient-to-br from-[#FFFFFF] via-[#CBD5E1] to-[#64748B] text-black'
                      : idx === 2
                        ? 'bg-gradient-to-br from-[#FDBA74] via-[#CD7F32] to-[#7C2D12] text-white'
                        : 'bg-slate-900 text-slate-300'
                }`}
              >
                #{idx + 1}
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span
                  className={`truncate font-black tracking-wide text-white ${
                    compact ? 'text-xs' : 'text-base'
                  }`}
                >
                  {lang === 'zh' ? info.zh : b.name}
                </span>
                {showNotMaxWarning && (
                  <span title={notMaxTitle} className="inline-flex shrink-0 cursor-help">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#FFC800]" />
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {isNiche && (
                  <span className="rounded border border-slate-500/40 bg-slate-700/60 px-1 py-0 text-[9px] font-bold text-slate-200">
                    {compact ? t('冷', 'N') : t('冷門', 'Niche')}
                  </span>
                )}
                {isPopular && (
                  <span className="rounded border border-amber-400/40 bg-amber-500/20 px-1 py-0 text-[9px] font-bold text-amber-300">
                    {compact ? t('熱', 'P') : t('熱門', 'Popular')}
                  </span>
                )}
                <span className="rounded border border-violet-500/30 bg-violet-500/15 px-1 py-0 text-[9px] font-semibold text-violet-200">
                  {lang === 'zh'
                    ? compact
                      ? ROLE_SHORT_LABELS[info.role]
                      : ROLE_LABELS[info.role]
                    : info.role.replace('_', ' ')}
                </span>
                {info.wall_break && (
                  <span className="rounded border border-rose-500/30 bg-rose-500/15 px-1 py-0 text-[9px] font-semibold text-rose-300">
                    {compact ? t('破', 'WB') : t('破牆', 'Wall Break')}
                  </span>
                )}
                {b.draftOrder === 'first' && (
                  <span className="rounded border border-emerald-400/40 bg-emerald-500/20 px-1 py-0 text-[9px] font-bold text-emerald-300">
                    {compact ? t('首', '1st') : t('首選', '1st Pick')}
                  </span>
                )}
                {b.draftOrder === 'last' && (
                  <span className="rounded border border-fuchsia-400/40 bg-fuchsia-500/20 px-1 py-0 text-[9px] font-bold text-fuchsia-300">
                    {compact ? t('尾', 'Last') : t('尾選', 'Last Pick')}
                  </span>
                )}
                {!compact && showSampleDebug && (
                  <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                    n={b.matches}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Single Unified Score (half-height decimals, 3-tier color) */}
          <div className="shrink-0 text-right">
            {!compact && (
              <div className="text-[11px] font-bold text-slate-300">
                {t('綜合分數', 'Score')}
              </div>
            )}
            <div
              className={`font-black drop-shadow-[0_2px_0_#000] ${
                compact ? 'text-lg' : 'text-2xl'
              } ${
                b.bpScore <= 0
                  ? 'text-slate-500'
                  : b.bpScore >= 60
                    ? 'text-[#84cc16]'
                    : b.bpScore >= 40
                      ? 'text-[#FFC800]'
                      : 'text-rose-400'
              }`}
            >
              <RollingNumber value={b.bpScore} decimals={1} smallDecimals />
            </div>
          </div>
        </div>

        {/* 3-Column Telemetry Bar */}
        <div
          className={`grid grid-cols-3 gap-1 rounded-xl border-2 border-black bg-[#090d1a]/85 text-center ${
            compact ? 'mt-2 p-1.5 text-[10px]' : 'mt-4 p-2.5 text-[11px]'
          }`}
        >
          <div>
            <div className="text-slate-400">
              {compact ? t('勝率', 'WR') : t('統計勝率', 'Win Rate')}
            </div>
            <div className="font-bold text-slate-100">
              <RollingNumber
                value={b.win_rate * 100}
                decimals={1}
                suffix="%"
              />
            </div>
          </div>
          <div>
            <div className="text-slate-400">
              {compact ? t('出場', 'PR') : t('出場率', 'Pick Rate')}
            </div>
            <div className="font-bold text-[#00E5FF]">
              <RollingNumber
                value={b.pick_rate * 100}
                decimals={1}
                suffix="%"
              />
            </div>
          </div>
          <div>
            <div className="text-slate-400">
              {compact ? t('克制', 'CTR') : t('對位克制', 'Counter')}
            </div>
            <div
              className={`font-bold ${
                b.counterDelta > 0
                  ? 'text-[#84cc16]'
                  : b.counterDelta < 0
                    ? 'text-rose-400'
                    : 'text-slate-500'
              }`}
            >
              <RollingNumber
                value={b.counterDelta * 100}
                decimals={1}
                suffix="%"
                showSign
              />
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons: Enemy | Ally | Ban | Info */}
      <div className={`flex items-center gap-1.5 ${compact ? 'mt-2' : 'mt-3.5'}`}>
        <button
          onClick={() => onAddEnemy(b.id)}
          disabled={enemyDisabled}
          title={t('敵方選', 'Pick Enemy')}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/15 text-xs font-bold text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-35 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <Swords className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>{t('敵方', 'Enemy')}</span>}
          {shortcutMode && isFocused && (
            <kbd className="hidden rounded bg-black/30 px-1 font-mono text-[9px] text-rose-200 md:inline">E</kbd>
          )}
        </button>
        <button
          onClick={() => onAddAlly(b.id)}
          disabled={allyDisabled}
          title={t('我方選', 'Pick Ally')}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-400/15 text-xs font-bold text-cyan-300 transition hover:bg-cyan-400/25 disabled:opacity-35 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <Shield className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>{t('我方', 'Ally')}</span>}
          {shortcutMode && isFocused && (
            <kbd className="hidden rounded bg-black/30 px-1 font-mono text-[9px] text-cyan-200 md:inline">A</kbd>
          )}
        </button>
        <button
          onClick={() => onAddBan(b.id)}
          disabled={banDisabled}
          title={t('禁用', 'Ban')}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl border border-amber-400/35 bg-amber-400/15 text-xs font-bold text-amber-300 transition hover:bg-amber-400/25 disabled:opacity-35 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <Ban className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>{t('禁用', 'Ban')}</span>}
          {shortcutMode && isFocused && (
            <kbd className="hidden rounded bg-black/30 px-1 font-mono text-[9px] text-amber-200 md:inline">B</kbd>
          )}
        </button>
        <button
          onClick={() => onOpenModal(b)}
          className={`flex items-center justify-center rounded-xl border border-white/15 bg-white/5 font-bold text-slate-200 transition hover:bg-white/15 ${
            compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
          }`}
          title={t('查看詳情', 'Details')}
        >
          <Info className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
          {shortcutMode && isFocused && (
            <kbd className="ml-1 hidden rounded bg-white/15 px-1 font-mono text-[9px] text-slate-200 md:inline">I</kbd>
          )}
        </button>
      </div>
    </div>
  );
}
