'use client'

import { useEffect, useState } from 'react'
import { useGameStore } from '@/app/stores/gameStore'
import ArtifactShop from '@/components/operations/ArtifactShop'
import {
  OPERATION_ARTIFACTS,
  OPERATION_CYCLES,
  OPERATION_EPOCH_MS,
  OPERATION_PHASE_CAP,
  OPERATION_SEAL_CAP,
  getCurrentCycle
} from '@/lib/operationDefs'
import ProgressBar from '@/components/ui/ProgressBar'
import {
  SYNTHESIZERS,
  getCrucibleMultiplier,
  getEffectiveArrayUnits,
  getEffectiveCrucibleUnits,
  getSynthesizerRates
} from '@/lib/synthesizerDefs'

const TWELVE_HOURS_MS = 12 * 3600 * 1000

function formatRemainingEpoch(remainingMs: number): string {
  const safeMs = Math.max(0, remainingMs)
  const totalHours = Math.floor(safeMs / (3600 * 1000))
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  if (days > 0) return `${days}d ${hours}h`
  const mins = Math.floor((safeMs % (3600 * 1000)) / 60000)
  return `${hours}h ${mins}m`
}

function formatOpRate(val: number): string {
  if (val >= 100) return val.toFixed(0)
  if (val >= 10) return val.toFixed(1)
  return val.toFixed(2).replace(/\.00$/, '')
}

export default function OperationsWorkspace() {
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5000)
    return () => clearInterval(timer)
  }, [])

  const epochStartMs = useGameStore((s) => s.operationEpochStartMs)
  const operationPhase = useGameStore((s) => s.operationPhase)
  const phaseQueue = useGameStore((s) => s.operationPhaseQueue)
  const arrayActive = useGameStore((s) => s.operationEpochArrayActive)
  const completions = useGameStore((s) => s.operationPhaseCompletions)
  const seals = useGameStore((s) => s.operationSeals ?? 0)
  const operationPoints = useGameStore((s) => s.currentOperationPoints)
  const artifactsUnlocked = useGameStore((s) => s.operationArtifactsUnlocked)
  const anomaliesUnlocked = useGameStore((s) => s.unlocks.anomalies)
  const opAnomalyActive = useGameStore((s) =>
    Boolean(s.activeAnomalyType?.startsWith('operation_'))
  )
  const arrayCount = useGameStore((s) => s.synthesizers?.[2] ?? 0)
  const crucibleCount = useGameStore((s) => s.synthesizers?.[3] ?? 0)
  const opPerMin = useGameStore((s) => getSynthesizerRates(s).opPerMin)

  const currentCycle = getCurrentCycle(operationPhase)
  const elapsedMs = epochStartMs > 0 ? Math.max(0, nowMs - epochStartMs) : 0
  const remainingMs = Math.max(0, OPERATION_EPOCH_MS - elapsedMs)
  const progress = Math.min(1, elapsedMs / OPERATION_EPOCH_MS)

  const hasPrism = artifactsUnlocked.includes('phase_prism')
  const hasAnchor = artifactsUnlocked.includes('epoch_anchor')
  const hasEphemeris = artifactsUnlocked.includes('omega_ephemeris')
  const ephemerisMult = hasEphemeris ? 2 : 1

  const nextPhase = phaseQueue[0]
  const revealNext = remainingMs <= TWELVE_HOURS_MS && nextPhase !== undefined
  const nextLabel = revealNext ? getCurrentCycle(nextPhase).name : '???'

  const effectiveArrays = getEffectiveArrayUnits(arrayCount)
  const arrayMult = opAnomalyActive ? 2 : 1
  const crucibleMult = getCrucibleMultiplier(crucibleCount)
  const sealMult = 1 + 0.05 * Math.min(OPERATION_SEAL_CAP, seals)
  const anchorMult = hasAnchor ? 1.15 : 1
  const arrayOpPerMin =
    effectiveArrays *
    SYNTHESIZERS[2].opPerMin *
    arrayMult *
    crucibleMult *
    sealMult *
    anchorMult
  const crucibleOpPerMin =
    getEffectiveCrucibleUnits(crucibleCount) *
    SYNTHESIZERS[3].opPerMin *
    crucibleMult *
    sealMult *
    anchorMult

  const arrayDiminishTier =
    arrayCount > 50
      ? '25% tier (51+)'
      : arrayCount > 25
        ? '50% tier (26-50)'
        : '100% tier (1-25)'

  const phaseAnomalyReward =
    currentCycle.cycleNumber === 1
      ? '✦ 2x RP & 3x Research Speed'
      : currentCycle.cycleNumber === 2
        ? '✦ 3x Energy Generator Output'
        : currentCycle.cycleNumber === 3
          ? '✦ 2.5x Global RP Production'
          : '✦ 2x Arkalon Resonance Output'

  return (
    <div className="@container flex flex-col gap-2.5 p-2 sm:p-3 h-full overflow-y-auto scrollbar-dark bg-(--bg-primary)/40">
      {/* Header */}
      <div className="flex flex-col gap-1 px-1">
        <p className="text-[10px] font-mono font-bold text-(--text-secondary) uppercase tracking-widest">
          Anomalous Operations
        </p>
        <p className="text-[0.65rem] text-(--text-secondary) leading-relaxed">
          3-day rotating cosmic epochs. Keep a Telemetry Array online through an
          epoch to earn permanent phase perks, and finish all four without
          missing one for a Harmonic Seal. Resolving Operation Anomalies trims
          2h from the current epoch.
        </p>
      </div>

      {/* Current Epoch Panel */}
      <div className="card rounded-xl p-3.5 sm:p-4 flex flex-col gap-3 border border-(--border-accent)/60 bg-linear-to-b from-(--border-accent)/10 via-(--bg-surface) to-(--bg-surface)">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex flex-col">
            <span
              className={[
                'text-xs sm:text-sm font-bold font-mono uppercase tracking-wide',
                currentCycle.cycleNumber === 1
                  ? 'g-dc'
                  : currentCycle.cycleNumber === 2
                    ? 'g-ttr'
                    : currentCycle.cycleNumber === 3
                      ? 'g-dd'
                      : 'g-uqgs'
              ].join(' ')}
            >
              {currentCycle.name}
            </span>
            <span className="text-[10px] font-mono text-(--text-secondary)">
              Current Epoch · Phase {currentCycle.cycleNumber} of 4
            </span>
          </div>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-(--border-accent) bg-(--border-accent)/15 text-(--border-accent)">
            {formatRemainingEpoch(remainingMs)} left
          </span>
        </div>

        <ProgressBar
          progress={progress}
          variant="default"
          height={4}
          label="72h Epoch Progress"
          showPercent
        />

        <div className="p-2.5 rounded-lg bg-(--bg-elevated) border border-(--border-default) text-[11px] font-mono">
          <div className="flex items-center justify-between gap-1 flex-wrap mb-0.5">
            <span className="text-(--text-secondary) text-[10px] uppercase tracking-wider">
              Operation Anomaly ({hasPrism ? '25%' : '20%'} Spawn)
            </span>
            <span className="text-[10px] font-bold text-cyan-300">
              {phaseAnomalyReward}
            </span>
          </div>
          <p className="text-[10px] text-(--text-secondary)/80 mt-0.5">
            {currentCycle.visual} · 2x Telemetry Array OP &amp; -2h epoch timer
            on resolution.
          </p>
        </div>

        {/* Commitment Status & Incoming Epoch */}
        <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] font-mono pt-1 border-t border-(--border-default)/50">
          <span
            className={
              arrayActive || arrayCount > 0
                ? 'text-(--status-success) font-bold'
                : 'text-amber-400'
            }
          >
            {arrayActive || arrayCount > 0
              ? '✓ Telemetry Array Active (Epoch Credit Secured)'
              : '○ Build 1 Telemetry Array before epoch ends for credit'}
          </span>
          <span className="text-(--text-secondary)">
            Incoming epoch:{' '}
            <strong
              className={
                revealNext ? 'text-cyan-300' : 'text-(--text-secondary)'
              }
            >
              {nextLabel}
            </strong>
          </span>
        </div>

        {/* Per-phase Completion Pips & Harmonic Seals */}
        <div className="flex flex-col gap-1.5 pt-2 border-t border-(--border-default)/50 font-mono text-[10px]">
          <div className="flex items-center justify-between">
            <span className="text-(--text-secondary) uppercase tracking-wider font-bold">
              Phase Commitments {hasEphemeris && '(2x Ephemeris)'}
            </span>
            <span className="font-bold text-amber-300">
              Seals {seals}/{OPERATION_SEAL_CAP} · +{seals * 5}% OP · +
              {(seals * 0.005).toFixed(3)} Exp
            </span>
          </div>
          <div className="grid grid-cols-1 @[400px]:grid-cols-2 gap-1.5">
            {OPERATION_CYCLES.map((c, idx) => {
              const count = Math.min(
                OPERATION_PHASE_CAP,
                completions?.[idx] ?? 0
              )
              const activeBonus =
                idx === 0
                  ? `${((1 - Math.pow(0.98, count * ephemerisMult)) * 100).toFixed(1)}% faster research`
                  : idx === 1
                    ? `+${((Math.pow(1.15, count * ephemerisMult) - 1) * 100).toFixed(0)}% Energy RP`
                    : idx === 2
                      ? `+${((Math.pow(1.1, count * ephemerisMult) - 1) * 100).toFixed(0)}% Global RP`
                      : `+${((Math.pow(1.05, count * ephemerisMult) - 1) * 100).toFixed(0)}% AR gain`
              return (
                <div
                  key={c.cycleNumber}
                  className="p-2 rounded-lg bg-(--bg-elevated)/60 border border-(--border-default)/70 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-(--text-primary) truncate">
                      P{c.cycleNumber}: {c.name}
                    </span>
                    <span className="text-(--text-secondary) shrink-0">
                      {count}/{OPERATION_PHASE_CAP}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: OPERATION_PHASE_CAP }, (_, p) => (
                        <span
                          key={p}
                          className={[
                            'w-2 h-2 rounded-full border',
                            p < count
                              ? 'bg-(--status-success) border-(--status-success)'
                              : 'bg-(--bg-surface) border-(--border-default)'
                          ].join(' ')}
                        />
                      ))}
                    </div>
                    <span className="text-[9px] text-cyan-300 truncate">
                      {count > 0 ? activeBonus : c.commitmentLabel}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Points Telemetry */}
      <div className="card rounded-xl p-3 flex flex-col gap-1.5 border border-(--border-default) bg-(--bg-surface)">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono text-(--text-secondary) uppercase tracking-wider">
              Operation Points
            </span>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-lg font-black font-mono text-(--text-accent)">
                {operationPoints.toLocaleString()} PTS
              </span>
              {opPerMin > 0 && (
                <span className="text-[11px] font-mono text-cyan-300/80 font-bold">
                  +{formatOpRate(opPerMin)}/m
                  {opAnomalyActive && ' (2x arrays)'}
                </span>
              )}
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold px-2 py-1 rounded bg-(--bg-elevated) border border-(--border-default) text-(--text-secondary)">
            {artifactsUnlocked.length}/{OPERATION_ARTIFACTS.length} Artifacts
          </span>
        </div>
        {(arrayCount > 0 || crucibleCount > 0) && (
          <div className="flex items-center gap-2 flex-wrap text-[10px] font-mono text-(--text-secondary) pt-1 border-t border-(--border-default)/40">
            <span>
              Arrays:{' '}
              <strong className="text-(--text-primary)">{arrayCount}</strong> (
              {formatOpRate(effectiveArrays)} eff · {arrayDiminishTier}) →{' '}
              <strong className="text-cyan-300">
                +{formatOpRate(arrayOpPerMin)}/m
              </strong>
            </span>
            {crucibleCount > 0 && (
              <span>
                · Crucibles:{' '}
                <strong className="text-purple-300">
                  +{formatOpRate(crucibleOpPerMin)}/m
                </strong>
              </span>
            )}
            {seals > 0 && (
              <span className="text-amber-300">· Seals +{seals * 5}%</span>
            )}
            {hasAnchor && (
              <span className="text-(--status-success)">· Anchor +15%</span>
            )}
          </div>
        )}
      </div>

      {/* Anomaly not yet unlocked hint */}
      {!anomaliesUnlocked && (
        <div className="p-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs font-mono">
          Complete 2 research nodes to unlock anomaly events. Operation
          anomalies will then spawn alongside standard ones.
        </div>
      )}

      {/* Artifact Shop */}
      <div className="pt-2 border-t border-(--border-default)/60">
        <ArtifactShop />
      </div>
    </div>
  )
}