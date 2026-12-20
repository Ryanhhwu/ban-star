'use client';

import { BrawlerMapStat } from '@/types/brawl';
import { estimateMatchWinRate, getBrawlerImageUrl } from '@/lib/bpScoring';
import { RollingNumber } from '@/components/RollingNumber';
import {
  Ban,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

interface DraftBarProps {
  enemyIds: number[];
  allyIds: number[];
  banIds: number[];
  brawlerMap: Map<number, BrawlerMapStat>;
  matchMode: boolean;
  banMode: boolean;
  onToggleMatchMode: () => void;
  onToggleBanMode: () => void;
  onRemoveEnemy: (id: number) => void;
  onRemoveAlly: (id: number) => void;
  onRemoveBan: (id: number) => void;
  onClearAll: () => void;
}

export function DraftBar({
  enemyIds,
  allyIds,
  banIds,
  brawlerMap,
  matchMode,
  banMode,
  onToggleMatchMode,
  onToggleBanMode,
  onRemoveEnemy,
  onRemoveAlly,
  onRemoveBan,
  onClearAll,
}: DraftBarProps) {
  const hasAny = enemyIds.length > 0 || allyIds.length > 0 || banIds.length > 0;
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

        {/* Right: Estimated Match Win Rate + Switches (對局模式 & 禁用) + Clear */}
        <div className="flex flex-col gap-2.5 border-t border-slate-800 pt-3 sm:items-end sm:border-t-0 sm:pt-0">
          <div className="flex items-center gap-3 rounded-xl border-2 border-black bg-[#090d1a] px-4 py-2 shadow-[0_3px_0_#000]">
            <TrendingUp className="h-5 w-5 text-[#00E5FF]" />
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-400">系統預估勝率</div>
              <div className={`text-2xl font-black leading-tight ${winRateColor}`}>
                <RollingNumber value={estWinRate} decimals={1} suffix="%" />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Match Mode Left/Right Slider Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={matchMode}
              onClick={onToggleMatchMode}
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-200"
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

            {/* Ban Mode Left/Right Slider Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={banMode}
              onClick={onToggleBanMode}
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-200"
            >
              <span className={banMode ? 'text-amber-300' : ''}>
                禁用 ({banIds.length}/6)
              </span>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 border-black transition-colors ${
                  banMode ? 'bg-amber-400' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full border border-black bg-white transition-transform ${
                    banMode ? 'translate-x-5' : 'translate-x-0.5'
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

      {/* Ban Slots Row (shown when Ban Mode is ON or at least 1 brawler is banned) */}
      {(banMode || banIds.length > 0) && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-3">
          <div className="flex w-28 items-center gap-1.5 text-xs font-bold text-amber-400">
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
      )}
    </div>
  );
}
