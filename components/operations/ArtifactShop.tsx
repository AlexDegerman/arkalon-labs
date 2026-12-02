'use client'

import {
  buyOperationArtifact,
  buyRepeatableCosmicSink
} from '@/app/stores/actions/operationActions'
import { useGameStore } from '@/app/stores/gameStore'
import {
  OPERATION_ARTIFACTS,
  TEMPORAL_SINK_CAP,
  getAttunementCost,
  getTemporalCost,
  getActiveCosmicTitle,
  getTotalPhaseCompletions,
  meetsOperationArtifactGate,
  type OperationArtifactDefinition
} from '@/lib/operationDefs'
import { formatPointsShort } from '@/lib/format'
import type { OperationArtifactId } from '@/types/game'

export default function ArtifactShop() {
  const operationPoints = useGameStore((s) => s.currentOperationPoints)
  const artifactsUnlocked = useGameStore((s) => s.operationArtifactsUnlocked)
  const totalPointsInvested = useGameStore(
    (s) => s.operationPointsInvested ?? 0
  )
  const completions = useGameStore((s) => s.operationPhaseCompletions)
  const seals = useGameStore((s) => s.operationSeals ?? 0)

  const attunementLevel = useGameStore((s) => s.cosmicAttunementLevel ?? 0)
  const temporalLevel = useGameStore((s) => s.cosmicTemporalLevel ?? 0)
  const attunementCost = getAttunementCost(attunementLevel)
  const temporalCost = getTemporalCost(temporalLevel)

  const totalCompletions = getTotalPhaseCompletions(completions)
  const activeTitle = getActiveCosmicTitle(totalPointsInvested)

  const attunementMult = Math.pow(1.02, attunementLevel)
  const durationBonus = Math.min(30, temporalLevel)
  const buffPowerBonus = Math.min(30, Math.max(0, temporalLevel - 30)) * 0.5
  const formatSinkCost = (cost: number) =>
    cost >= 1_000_000 ? formatPointsShort(BigInt(cost)) : cost.toLocaleString()

  const coreArtifacts = OPERATION_ARTIFACTS.filter((a) => a.tier === 'core')
  const deepArtifacts = OPERATION_ARTIFACTS.filter((a) => a.tier === 'deep')

  function renderArtifactRow(def: OperationArtifactDefinition) {
    const owned = artifactsUnlocked.includes(def.id as OperationArtifactId)
    const gateMet = meetsOperationArtifactGate(def, completions, seals)
    const canAfford = operationPoints >= def.cost && !owned && gateMet

    const gateLabel =
      def.requiredCompletions !== undefined
        ? `Requires: Completions ${Math.min(def.requiredCompletions, totalCompletions)}/${def.requiredCompletions}`
        : def.requiredSeals !== undefined
          ? `Requires: Seals ${Math.min(def.requiredSeals, seals)}/${def.requiredSeals}`
          : null

    return (
      <div
        key={def.id}
        className={[
          'card rounded-xl p-2.5 flex items-center justify-between gap-2 border transition-colors',
          owned
            ? 'border-(--status-success)/40 bg-(--status-success)/5'
            : !gateMet
              ? 'border-(--border-default) bg-(--bg-surface) opacity-45'
              : 'border-(--border-default) bg-(--bg-surface)'
        ].join(' ')}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
            <span className="text-xs font-bold text-(--text-primary)">
              {def.name}
            </span>
            {owned && (
              <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded border border-(--status-success)/30 bg-(--status-success)/10 text-(--status-success)">
                OWNED
              </span>
            )}
          </div>
          <p className="text-[11px] text-(--text-secondary) leading-snug">
            {def.effect}
          </p>
          {!owned && !gateMet && gateLabel && (
            <p className="text-[10px] font-mono text-amber-400 mt-1">
              {gateLabel}
            </p>
          )}
        </div>

        {!owned && (
          <button
            onClick={() => buyOperationArtifact(def.id as OperationArtifactId)}
            disabled={!canAfford}
            aria-label={`Acquire ${def.name} for ${def.cost} Operation Points`}
            className={[
              'shrink-0 px-3 py-1.5 text-xs font-mono font-bold uppercase rounded-lg border transition-all select-none',
              canAfford
                ? 'border-(--border-accent) bg-(--border-accent) text-[#080c14] hover:brightness-110 shadow-[0_0_10px_rgba(0,240,255,0.25)] cursor-pointer'
                : 'border-(--border-default) bg-(--bg-elevated)/40 text-(--text-secondary)/40 cursor-not-allowed opacity-60'
            ].join(' ')}
          >
            {def.cost.toLocaleString()} PTS
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3.5">
      {/* Operational Title Rank */}
      <div className="p-2.5 rounded-xl border border-cyan-400/40 bg-cyan-950/20 flex items-center justify-between gap-2 flex-wrap font-mono text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-cyan-400/20 text-cyan-300 border border-cyan-400/40">
            {activeTitle ? activeTitle.badge : 'INIT'}
          </span>
          <span className="font-bold text-cyan-200">
            {activeTitle ? activeTitle.title : 'Initiate Observer'}
          </span>
        </div>
        <span className="text-[10px] text-(--text-secondary)">
          {activeTitle
            ? `${totalPointsInvested.toLocaleString()} Total PTS Invested`
            : `${totalPointsInvested.toLocaleString()} / 50,000 PTS to Epoch Observer`}
        </span>
      </div>

      {/* Repeatable Cosmic Sinks */}
      <div className="@container flex flex-col gap-2">
        <p className="text-[10px] font-mono font-bold text-(--text-secondary) uppercase tracking-widest px-1">
          Repeatable Cosmic Sinks
        </p>
        <div className="grid grid-cols-1 @[440px]:grid-cols-2 gap-2">
          <div className="card rounded-xl p-2.5 sm:p-3 flex flex-row @[440px]:flex-col items-center @[440px]:items-stretch justify-between gap-2.5 border border-(--border-default) bg-(--bg-surface)">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-(--text-primary)">
                  Singularity Attunement
                </span>
                <span className="text-[9px] font-mono font-black px-1.5 py-0.2 rounded bg-(--bg-elevated) text-cyan-300 shrink-0">
                  Lv{attunementLevel}
                </span>
              </div>
              <p className="text-[11px] text-(--text-secondary) mt-0.5 leading-snug">
                1.02x compounding global RP per level (
                {attunementMult.toFixed(2)}x active).
              </p>
            </div>
            <button
              onClick={() => buyRepeatableCosmicSink('attunement')}
              disabled={operationPoints < attunementCost}
              className={[
                'shrink-0 @[440px]:w-full min-w-24 px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded-lg border transition-all select-none cursor-pointer flex flex-col @[440px]:flex-row items-center justify-center @[440px]:justify-between gap-0 @[440px]:gap-1.5 leading-tight whitespace-nowrap',
                operationPoints >= attunementCost
                  ? 'border-cyan-400 bg-cyan-400 text-black hover:brightness-110 shadow-[0_0_10px_rgba(0,240,255,0.25)]'
                  : 'border-(--border-default) bg-(--bg-elevated)/40 text-(--text-secondary)/40 cursor-not-allowed opacity-50'
              ].join(' ')}
            >
              <span>Upgrade</span>
              <span className="text-[10px] @[440px]:text-[11px] font-black">
                {formatSinkCost(attunementCost)} PTS
              </span>
            </button>
          </div>

          <div className="card rounded-xl p-2.5 sm:p-3 flex flex-row @[440px]:flex-col items-center @[440px]:items-stretch justify-between gap-2.5 border border-(--border-default) bg-(--bg-surface)">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-(--text-primary)">
                  Temporal Extension
                </span>
                <span className="text-[9px] font-mono font-black px-1.5 py-0.2 rounded bg-(--bg-elevated) text-purple-300 shrink-0">
                  Lv{Math.min(TEMPORAL_SINK_CAP, temporalLevel)}/
                  {TEMPORAL_SINK_CAP}
                </span>
              </div>
              <p className="text-[11px] text-(--text-secondary) mt-0.5 leading-snug">
                <span className="whitespace-nowrap">Lv1–30:</span> +1s duration
                (+{durationBonus}s).{' '}
                <span className="whitespace-nowrap">Lv31–60:</span> +0.5% buff
                power (+{buffPowerBonus.toFixed(1)}%).
              </p>
            </div>
            <button
              onClick={() => buyRepeatableCosmicSink('temporal')}
              disabled={temporalCost <= 0 || operationPoints < temporalCost}
              className={[
                'shrink-0 @[440px]:w-full min-w-24 px-3 py-1.5 text-[11px] font-mono font-bold uppercase rounded-lg border transition-all select-none flex flex-col @[440px]:flex-row items-center justify-center @[440px]:justify-between gap-0 @[440px]:gap-1.5 leading-tight whitespace-nowrap',
                temporalCost <= 0
                  ? 'border-(--status-success)/40 bg-(--status-success)/10 text-(--status-success) cursor-default'
                  : operationPoints >= temporalCost
                    ? 'border-purple-400 bg-purple-400 text-black hover:brightness-110 shadow-[0_0_10px_rgba(168,85,247,0.25)] cursor-pointer'
                    : 'border-(--border-default) bg-(--bg-elevated)/40 text-(--text-secondary)/40 cursor-not-allowed opacity-50'
              ].join(' ')}
            >
              {temporalCost <= 0 ? (
                <>
                  <span>MAX</span>
                  <span className="text-[10px]">+30s · +15%</span>
                </>
              ) : (
                <>
                  <span>Upgrade</span>
                  <span className="text-[10px] @[440px]:text-[11px] font-black">
                    {formatSinkCost(temporalCost)} PTS
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Core Artifacts */}
      <div className="flex flex-col gap-2">
        <p className="text-[10px] font-mono font-bold text-(--text-secondary) uppercase tracking-widest px-1">
          Core Artifacts
        </p>
        <div className="flex flex-col gap-2">
          {coreArtifacts.map(renderArtifactRow)}
        </div>
      </div>

      {/* Deep Artifacts */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <p className="text-[10px] font-mono font-bold text-(--text-secondary) uppercase tracking-widest">
            Deep Artifacts
          </p>
          <span className="text-[10px] font-mono text-(--text-secondary)">
            Completions: {totalCompletions} · Seals: {seals}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {deepArtifacts.map(renderArtifactRow)}
        </div>
      </div>
    </div>
  )
}