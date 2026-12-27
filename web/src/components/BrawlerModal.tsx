'use client';

import { useEffect } from 'react';
import { BrawlerMapStat, BrawlerTagMeta, ScoredBrawler } from '@/types/brawl';
import { getBrawlerImageUrl } from '@/lib/bpScoring';
import { useBrawlerTint } from '@/lib/colorExtract';
import { getBrawlerStaticInfo, RANGE_LABELS, ROLE_LABELS } from '@/lib/zhTwMap';
import { X } from 'lucide-react';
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

const RANGE_EN_LABELS: Record<string, string> = {
  short: 'Short',
  medium: 'Medium',
  long: 'Long',
};

const RARITY_ZH_LABELS: Record<string, string> = {
  'Starting Brawler': '初始英雄',
  Rare: '稀有',
  'Super Rare': '超稀有',
  Epic: '史詩',
  Mythic: '神話',
  Legendary: '傳奇',
  'Ultra Legendary': '極限傳奇',
};

interface BrawlerModalProps {
  brawler: ScoredBrawler | null;
  brawlerMap: Map<number, BrawlerMapStat>;
  tagMeta?: BrawlerTagMeta;
  showSampleDebug: boolean;
  onClose: () => void;
}

export function BrawlerModal({
  brawler,
  brawlerMap,
  tagMeta,
  showSampleDebug,
  onClose,
}: BrawlerModalProps) {
  const { lang, t } = useLang();
  const tintGradient = useBrawlerTint(brawler?.id);

  useEffect(() => {
    if (!brawler) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [brawler, onClose]);

  if (!brawler) return null;

  const info = getBrawlerStaticInfo(brawler.name, tagMeta?.tactical_tags);
  const displayName = lang === 'zh' ? info.zh : brawler.name;
  const localizeName = (rawName: string) =>
    lang === 'zh' ? getBrawlerStaticInfo(rawName).zh : rawName;

  const compositeScore = brawler.bpScore;

  const counterEntries = Object.entries(brawler.counters).map(([idStr, delta]) => ({
    id: Number(idStr),
    name: localizeName(brawlerMap.get(Number(idStr))?.name ?? `#${idStr}`),
    delta,
  }));

  const strongAgainst = counterEntries
    .filter((c) => c.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);

  const weakAgainst = counterEntries
    .filter((c) => c.delta < 0)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 5);

  const bestTeammates = Object.entries(brawler.synergies)
    .map(([idStr, delta]) => ({
      id: Number(idStr),
      name: localizeName(brawlerMap.get(Number(idStr))?.name ?? `#${idStr}`),
      delta,
    }))
    .filter((s) => s.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={displayName}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        style={tintGradient ? { backgroundImage: tintGradient } : undefined}
        className="brawl-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-[#0d1424] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-4">
            <img
              src={getBrawlerImageUrl(brawler.id)}
              alt={brawler.name}
              className="h-16 w-16 rounded-xl border-2 border-black bg-slate-900 object-cover"
            />
            <div>
              <h2 className="text-xl font-black text-white">{displayName}</h2>
              {showSampleDebug && (
                <p className="mt-0.5 text-xs text-cyan-300">
                  {t('樣本數：', 'Samples: ')}n={brawler.matches}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('關閉', 'Close')}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Core Stats */}
        <div className="mt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            {t('排位賽數據表現', 'Ranked Performance')}
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border-2 border-black bg-[#131b33] p-3 text-center shadow-[0_3px_0_#000]">
              <div className="text-xs font-bold text-slate-300">{t('綜合分數', 'Composite Score')}</div>
              <div className="mt-1 text-lg font-black text-[#FFC800]">
                {compositeScore.toFixed(1)}
              </div>
            </div>
            <div className="rounded-xl border-2 border-black bg-[#131b33] p-3 text-center shadow-[0_3px_0_#000]">
              <div className="text-xs font-bold text-slate-300">{t('統計勝率', 'Win Rate')}</div>
              <div className="mt-1 text-lg font-black text-slate-100">
                {(brawler.win_rate * 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl border-2 border-black bg-[#131b33] p-3 text-center shadow-[0_3px_0_#000]">
              <div className="text-xs font-bold text-slate-300">{t('出場率', 'Pick Rate')}</div>
              <div className="mt-1 text-lg font-black text-[#00E5FF]">
                {(brawler.pick_rate * 100).toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* 3 Separate Columns: 克制對象 | 劣勢對位 | 最佳合作隊友 */}
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <h4 className="mb-2 text-xs font-bold text-emerald-300">{t('克制對象', 'Strong Against')}</h4>
            {strongAgainst.length === 0 ? (
              <p className="text-xs text-slate-500">{t('暫無顯著克制數據', 'No significant data')}</p>
            ) : (
              <div className="space-y-1.5">
                {strongAgainst.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={getBrawlerImageUrl(c.id)}
                        alt={c.name}
                        className="h-6 w-6 shrink-0 rounded object-cover"
                      />
                      <span className="truncate font-semibold text-slate-200">
                        {c.name}
                      </span>
                    </div>
                    <span className="ml-1 shrink-0 font-mono font-semibold text-emerald-400">
                      +{(c.delta * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold text-rose-300">{t('劣勢對位', 'Weak Against')}</h4>
            {weakAgainst.length === 0 ? (
              <p className="text-xs text-slate-500">{t('暫無顯著劣勢數據', 'No significant data')}</p>
            ) : (
              <div className="space-y-1.5">
                {weakAgainst.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={getBrawlerImageUrl(c.id)}
                        alt={c.name}
                        className="h-6 w-6 shrink-0 rounded object-cover"
                      />
                      <span className="truncate font-semibold text-slate-200">
                        {c.name}
                      </span>
                    </div>
                    <span className="ml-1 shrink-0 font-mono font-semibold text-rose-400">
                      {(c.delta * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold text-cyan-300">{t('最佳合作隊友', 'Best Teammates')}</h4>
            {bestTeammates.length === 0 ? (
              <p className="text-xs text-slate-500">{t('暫無顯著合作數據', 'No significant data')}</p>
            ) : (
              <div className="space-y-1.5">
                {bestTeammates.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={getBrawlerImageUrl(s.id)}
                        alt={s.name}
                        className="h-6 w-6 shrink-0 rounded object-cover"
                      />
                      <span className="truncate font-semibold text-slate-200">
                        {s.name}
                      </span>
                    </div>
                    <span className="ml-1 shrink-0 font-mono font-semibold text-cyan-300">
                      +{(s.delta * 100).toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-slate-800 pt-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t('戰術標籤', 'Tactical Tags')}
          </h3>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-violet-200">
              {lang === 'zh' ? ROLE_LABELS[info.role] : (ROLE_EN_LABELS[info.role] ?? info.role)}
            </span>
            <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/15 px-2.5 py-1 text-cyan-200">
              {lang === 'zh' ? RANGE_LABELS[info.range] : (RANGE_EN_LABELS[info.range] ?? info.range)}
            </span>
            <span className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-amber-200">
              {info.wall_break ? t('可破牆', 'Wall Break') : t('無破牆', 'No Wall Break')}
            </span>
            {tagMeta?.rarity && (
              <span
                style={{
                  borderColor: `${tagMeta.rarity.color}66`,
                  backgroundColor: `${tagMeta.rarity.color}22`,
                  color: tagMeta.rarity.color,
                }}
                className="rounded-lg border px-2.5 py-1 font-bold"
              >
                {lang === 'zh'
                  ? (RARITY_ZH_LABELS[tagMeta.rarity.name] ?? tagMeta.rarity.name)
                  : tagMeta.rarity.name}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
