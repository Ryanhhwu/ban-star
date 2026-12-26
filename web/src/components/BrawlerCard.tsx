'use client';

import { BrawlerTagMeta, ScoredBrawler } from '@/types/brawl';
import { getBrawlerImageUrl } from '@/lib/bpScoring';
import { useBrawlerTint } from '@/lib/colorExtract';
import { getBrawlerStaticInfo, ROLE_LABELS, ROLE_SHORT_LABELS } from '@/lib/zhTwMap';
import { RollingNumber } from '@/components/RollingNumber';
import { AlertTriangle, Ban, Info, Shield, Swords } from 'lucide-react';

interface BrawlerCardProps {
  brawler: ScoredBrawler;
  rankIndex: number;
  tagMeta?: BrawlerTagMeta;
  showSampleDebug: boolean;
  compact?: boolean;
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
  myPowerLevel,
  enemyDisabled,
  allyDisabled,
  banDisabled,
  onAddEnemy,
  onAddAlly,
  onAddBan,
  onOpenModal,
}: BrawlerCardProps) {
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
      style={tintGradient ? { backgroundImage: tintGradient } : undefined}
      className={`brawl-card flex flex-col justify-between rounded-2xl bg-[#131b33] transition duration-150 hover:-translate-y-0.5 ${
        compact ? 'p-2.5' : 'p-4'
      } ${isTop3 ? 'ring-2 ring-[#00E5FF]' : ''}`}
    >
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
                className={`absolute -left-2 -top-2 flex items-center justify-center rounded-lg border border-black px-1.5 font-black shadow ${
                  compact ? 'h-5 min-w-[20px] text-[10px]' : 'h-6 min-w-[24px] text-[11px]'
                } ${
                  idx === 0
                    ? 'bg-gradient-to-br from-[#FFF3B0] via-[#FFD700] to-[#B8860B] text-black shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_2px_4px_rgba(0,0,0,0.7)]'
                    : idx === 1
                      ? 'bg-gradient-to-br from-[#FFFFFF] via-[#CBD5E1] to-[#64748B] text-black shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_2px_4px_rgba(0,0,0,0.7)]'
                      : idx === 2
                        ? 'bg-gradient-to-br from-[#FDBA74] via-[#CD7F32] to-[#7C2D12] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_2px_4px_rgba(0,0,0,0.7)]'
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
                  {b.name}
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
                    {compact ? '冷' : '冷門'}
                  </span>
                )}
                {isPopular && (
                  <span className="rounded border border-amber-400/40 bg-amber-500/20 px-1 py-0 text-[9px] font-bold text-amber-300">
                    {compact ? '熱' : '熱門'}
                  </span>
                )}
                <span className="rounded border border-violet-500/30 bg-violet-500/15 px-1 py-0 text-[9px] font-semibold text-violet-200">
                  {compact ? ROLE_SHORT_LABELS[info.role] : ROLE_LABELS[info.role]}
                </span>
                {info.wall_break && (
                  <span className="rounded border border-rose-500/30 bg-rose-500/15 px-1 py-0 text-[9px] font-semibold text-rose-300">
                    {compact ? '破' : '破牆'}
                  </span>
                )}
                {b.draftOrder === 'first' && (
                  <span className="rounded border border-emerald-400/40 bg-emerald-500/20 px-1 py-0 text-[9px] font-bold text-emerald-300">
                    {compact ? '首' : '首選'}
                  </span>
                )}
                {b.draftOrder === 'last' && (
                  <span className="rounded border border-fuchsia-400/40 bg-fuchsia-500/20 px-1 py-0 text-[9px] font-bold text-fuchsia-300">
                    {compact ? '尾' : '尾選'}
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
              <div className="text-[11px] font-bold text-slate-300">綜合分數</div>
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
            <div className="text-slate-400">{compact ? '勝率' : '統計勝率'}</div>
            <div className="font-bold text-slate-100">
              <RollingNumber
                value={b.win_rate * 100}
                decimals={1}
                suffix="%"
                smallDecimals
              />
            </div>
          </div>
          <div>
            <div className="text-slate-400">出場率</div>
            <div className="font-bold text-[#00E5FF]">
              <RollingNumber
                value={b.pick_rate * 100}
                decimals={1}
                suffix="%"
                smallDecimals
              />
            </div>
          </div>
          <div>
            <div className="text-slate-400">{compact ? '克制' : '對位克制'}</div>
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
          title="敵方選"
          className={`brawl-btn flex flex-1 items-center justify-center gap-1 rounded-xl bg-rose-600 text-xs font-black text-white hover:bg-rose-500 disabled:opacity-40 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <Swords className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>敵方</span>}
        </button>
        <button
          onClick={() => onAddAlly(b.id)}
          disabled={allyDisabled}
          title="我方選"
          className={`brawl-btn flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#00E5FF] text-xs font-black text-black hover:bg-cyan-300 disabled:opacity-40 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <Shield className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>我方</span>}
        </button>
        <button
          onClick={() => onAddBan(b.id)}
          disabled={banDisabled}
          title="禁用"
          className={`brawl-btn flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-400 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-40 ${
            compact ? 'py-1.5' : 'py-2'
          }`}
        >
          <Ban className="h-3.5 w-3.5 shrink-0" />
          {!compact && <span>禁用</span>}
        </button>
        <button
          onClick={() => onOpenModal(b)}
          className={`brawl-btn rounded-xl bg-[#1e293b] font-bold text-slate-200 hover:bg-[#273549] ${
            compact ? 'px-2 py-1.5' : 'px-2.5 py-2'
          }`}
          title="查看詳情"
        >
          <Info className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        </button>
      </div>
    </div>
  );
}
