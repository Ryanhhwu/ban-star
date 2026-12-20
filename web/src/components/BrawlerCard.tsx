'use client';

import { BrawlerTagMeta, ScoredBrawler } from '@/types/brawl';
import { getBrawlerImageUrl } from '@/lib/bpScoring';
import { useBrawlerTint } from '@/lib/colorExtract';
import { getBrawlerStaticInfo, ROLE_LABELS } from '@/lib/zhTwMap';
import { RollingNumber } from '@/components/RollingNumber';
import { Info, Shield, Swords } from 'lucide-react';

interface BrawlerCardProps {
  brawler: ScoredBrawler;
  rankIndex: number;
  tagMeta?: BrawlerTagMeta;
  showSampleDebug: boolean;
  myPowerLevel?: number | null; // undefined = not loaded; null = not unlocked; 1..11 = level
  enemyDisabled: boolean;
  allyDisabled: boolean;
  onAddEnemy: (id: number) => void;
  onAddAlly: (id: number) => void;
  onOpenModal: (b: ScoredBrawler) => void;
}

export function BrawlerCard({
  brawler: b,
  rankIndex: idx,
  tagMeta,
  showSampleDebug,
  myPowerLevel,
  enemyDisabled,
  allyDisabled,
  onAddEnemy,
  onAddAlly,
  onOpenModal,
}: BrawlerCardProps) {
  const tintGradient = useBrawlerTint(b.id);
  const info = getBrawlerStaticInfo(b.name, tagMeta?.tactical_tags);
  const isTop3 = idx < 3;
  const isNiche = b.matches < 50;
  const isPopular = b.matches > 300;
  const showNotMaxWarning = myPowerLevel !== undefined && (myPowerLevel === null || myPowerLevel < 11);
  const notMaxTitle =
    myPowerLevel === null
      ? '尚未解鎖此角色（非 11 等）'
      : `此角色尚未練滿 11 等（目前 Lv.${myPowerLevel}）`;

  return (
    <div
      style={tintGradient ? { backgroundImage: tintGradient } : undefined}
      className={`brawl-card flex flex-col justify-between rounded-2xl bg-[#131b33] p-4 transition duration-150 hover:-translate-y-0.5 ${
        isTop3 ? 'ring-2 ring-[#00E5FF]' : ''
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={getBrawlerImageUrl(b.id)}
                alt={b.name}
                className="h-14 w-14 rounded-xl border-2 border-black bg-slate-900 object-cover"
              />
              <span
                className={`absolute -left-2 -top-2 flex h-6 min-w-[24px] items-center justify-center rounded-lg border border-black px-1.5 text-[11px] font-black shadow ${
                  idx === 0
                    ? 'bg-[#FFC800] text-black'
                    : idx === 1
                      ? 'bg-slate-200 text-black'
                      : idx === 2
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-900 text-slate-300'
                }`}
              >
                #{idx + 1}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black tracking-wide text-white">
                  {b.name}
                </span>
                {showNotMaxWarning && (
                  <span
                    title={notMaxTitle}
                    className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-black bg-[#FFC800] text-[10px] font-black text-black shadow"
                  >
                    !
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {isNiche && (
                  <span className="rounded-md border border-slate-500/40 bg-slate-700/60 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                    冷門
                  </span>
                )}
                {isPopular && (
                  <span className="rounded-md border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                    熱門
                  </span>
                )}
                <span className="rounded-md border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                  {ROLE_LABELS[info.role]}
                </span>
                {info.wall_break && (
                  <span className="rounded-md border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                    破牆
                  </span>
                )}
                {showSampleDebug && (
                  <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                    n={b.matches}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Single Unified Score (half-height decimals, 3-tier color) */}
          <div className="text-right">
            <div className="text-[11px] font-bold text-slate-300">綜合分數</div>
            <div
              className={`text-2xl font-black drop-shadow-[0_2px_0_#000] ${
                b.bpScore >= 60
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
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border-2 border-black bg-[#090d1a]/85 p-2.5 text-center text-[11px]">
          <div>
            <div className="text-slate-400">統計勝率</div>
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
            <div className="text-slate-400">對位克制</div>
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

      {/* Action Buttons */}
      <div className="mt-3.5 flex items-center gap-2">
        <button
          onClick={() => onAddEnemy(b.id)}
          disabled={enemyDisabled}
          className="brawl-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2 text-xs font-black text-white hover:bg-rose-500 disabled:opacity-40"
        >
          <Swords className="h-3.5 w-3.5" />
          敵方選
        </button>
        <button
          onClick={() => onAddAlly(b.id)}
          disabled={allyDisabled}
          className="brawl-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#00E5FF] py-2 text-xs font-black text-black hover:bg-cyan-300 disabled:opacity-40"
        >
          <Shield className="h-3.5 w-3.5" />
          我方選
        </button>
        <button
          onClick={() => onOpenModal(b)}
          className="brawl-btn rounded-xl bg-[#1e293b] px-3 py-2 text-xs font-bold text-slate-200 hover:bg-[#273549]"
          title="查看詳情"
        >
          <Info className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
