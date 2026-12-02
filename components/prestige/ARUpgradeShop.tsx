'use client'

import { buyPrestigeUpgrade } from '@/app/stores/actions/prestigeActions'
import { useGameStore } from '@/app/stores/gameStore'
import { useUIStore } from '@/app/stores/uiStore'
import {
  AR_UPGRADES,
  getUpgradeCost,
  getPrestigeMaxAffordable
} from '@/lib/prestigeUpgradeDefs'
import { formatPointsCompact } from '@/lib/format'
import { playSound } from '@/hooks/useSound'

function ARBulkToggle() {
  const bulkAmount = useUIStore((s) => s.arBulkAmount)
  const setBulkAmount = useUIStore((s) => s.setArBulkAmount)
  return (
    <div
      className="flex items-center p-0.5 rounded-lg bg-(--bg-elevated) border border-(--border-default) shrink-0 font-mono text-[10px]"
      role="group"
      aria-label="AR upgrade purchase amount"
    >
      {([1, 'max'] as const).map((opt) => (
        <button
          key={String(opt)}
          type="button"
          onClick={() => {
            playSound('click')
            setBulkAmount(opt)
          }}
          title={
            opt === 1
              ? 'Buy 1 upgrade level per click'
              : 'Buy max affordable upgrade levels per click'
          }
          className={[
            'px-2 py-1 rounded font-bold uppercase transition-all cursor-pointer select-none whitespace-nowrap',
            bulkAmount === opt
              ? 'bg-(--border-accent) text-[#080c14] shadow-[0_0_8px_rgba(0,240,255,0.35)]'
              : 'text-(--text-secondary) hover:text-(--text-primary)'
          ].join(' ')}
          aria-pressed={bulkAmount === opt}
        >
          {opt === 1 ? 'x1' : 'MAX'}
        </button>
      ))}
    </div>
  )
}

export default function ARUpgradeShop() {
  const ar = useGameStore((s) => s.arkalonResonance)
  const arUpgrades = useGameStore((s) => s.arUpgrades)
  const bulkAmount = useUIStore((s) => s.arBulkAmount)
  const prestigeDisabled = useGameStore(
    (s) => s.activeChallengeRestrictions?.prestigeUpgradesDisabled ?? false
  )

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-mono text-(--text-secondary) uppercase tracking-wide">
          Arkalon Resonance Upgrades
        </p>
        <ARBulkToggle />
      </div>
      <p className="text-[10px] font-mono text-(--text-secondary)/70">
        Standard repeatables scale linearly; deep tiers scale exponentially.
      </p>
      <div className="grid grid-cols-1 gap-1.5">
        {AR_UPGRADES.map((def) => {
          const currentLevel = arUpgrades[def.id] ?? 0
          const atCap = currentLevel >= def.maxLevel
          const cost = atCap ? 0 : getUpgradeCost(def, currentLevel)
          const buyMax = bulkAmount === 'max'
          const maxUnits = atCap
            ? 0
            : getPrestigeMaxAffordable(def, currentLevel, ar)
          let maxCost = 0
          for (let l = 0; l < maxUnits; l++) {
            maxCost += getUpgradeCost(def, currentLevel + l)
          }
          const displayCost = buyMax && maxUnits > 0 ? maxCost : cost
          const canAfford =
            !atCap && !prestigeDisabled && (buyMax ? maxUnits > 0 : ar >= cost)

          return (
            <div
              key={def.id}
              className={[
                'card rounded-xl p-2 sm:p-2.5 flex items-center justify-between gap-2 border transition-colors',
                atCap
                  ? 'border-(--status-success)/40 bg-(--status-success)/5'
                  : 'border-(--border-default) bg-(--bg-surface)'
              ].join(' ')}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                  <span className="text-xs font-bold text-(--text-primary)">
                    {def.label}
                  </span>
                  {def.maxLevel > 1 && !atCap && (
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border border-(--border-default) bg-(--bg-elevated) text-(--text-secondary)">
                      {currentLevel}/{def.maxLevel}
                    </span>
                  )}
                  {atCap && (
                    <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border border-(--status-success)/30 bg-(--status-success)/10 text-(--status-success)">
                      MAX
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-(--text-secondary) leading-snug">
                  {def.description}
                </p>
                {currentLevel > 0 && (
                  <p className="text-[10px] font-mono text-(--status-success) mt-0.5">
                    Active: {def.effectAtLevel(currentLevel)}
                  </p>
                )}
              </div>

              {!atCap && (
                <button
                  onClick={() =>
                    buyPrestigeUpgrade(def.id, 'ar', buyMax ? 'max' : 1)
                  }
                  disabled={!canAfford}
                  className={[
                    'shrink-0 px-3 py-1.5 text-xs font-mono font-bold rounded-lg border transition-all cursor-pointer',
                    canAfford
                      ? 'border-(--border-accent) bg-(--border-accent) text-[#080c14] hover:brightness-110'
                      : 'border-(--border-default) bg-(--bg-elevated)/40 text-(--text-secondary)/40 cursor-not-allowed opacity-60'
                  ].join(' ')}
                >
                  {prestigeDisabled
                    ? 'Suspended'
                    : buyMax && maxUnits > 0
                      ? `+${maxUnits} · ${formatPointsCompact(BigInt(displayCost))} AR`
                      : `${formatPointsCompact(BigInt(displayCost))} AR`}
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
