'use client';

import { BrawlerMapStat } from '@/types/brawl';
import { estimateMatchWinRate, getBrawlerImageUrl } from '@/lib/bpScoring';
import { RollingNumber } from '@/components/RollingNumber';
import { RotateCcw, ShieldAlert, TrendingUp, Users, X, Zap } from 'lucide-react';

interface DraftBarProps {
  enemyIds: number[];
  allyIds: number[];
  brawlerMap: Map<number, BrawlerMapStat>;
  matchMode: boolean;
  onToggleMatchMode: () => void;
  onRemoveEnemy: (id: number) => void;
  onRemoveAlly: (id: number) => void;
  onClearAll: () => void;
}

export function DraftBar({
  enemyIds,
  allyIds,
  brawlerMap,
  matchMode,
  onToggleMatchMode,
  onRemoveEnemy,
  onRemoveAlly,
  onClearAll,
}: DraftBarProps) {
  const hasAny = enemyIds.length > 0 || allyIds.length > 0;
  const estWinRate = estimateMatchWinRate(brawlerMap, allyIds, enemyIds);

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
        {/* Left: Enemy (top row) & Ally (bottom row) */}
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
        </div>

        {/* Right: Estimated Match Win Rate + Clear Button */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 pt-3 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:pt-0">
          <div className="flex items-center gap-3 rounded-xl border-2 border-black bg-[#090d1a] px-4 py-2.5 shadow-[0_3px_0_#000]">
            <TrendingUp className="h-5 w-5 text-[#00E5FF]" />
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-400">系統預估勝率</div>
              <div className={`text-2xl font-black leading-tight ${winRateColor}`}>
                <RollingNumber value={estWinRate} decimals={1} suffix="%" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMatchMode}
              className={`brawl-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                matchMode
                  ? 'bg-[#84cc16] text-black'
                  : 'bg-[#1e293b] text-slate-200 hover:bg-[#273549]'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              對局模式
            </button>

            {hasAny && (
              <button
                onClick={onClearAll}
                className="brawl-btn inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                清空重選
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
