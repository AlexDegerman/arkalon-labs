'use client'

import { useGameStore } from '@/app/stores/gameStore'
import { useUIStore } from '@/app/stores/uiStore'
import {
  OPERATION_ARTIFACT_MAP,
  OPERATION_EPOCH_MS,
  OPERATION_PHASE_CAP,
  OPERATION_SEAL_CAP,
  buildNextPhaseRotation,
  getCurrentCycle,
  getAttunementCost,
  getTemporalCost,
  meetsOperationArtifactGate,
  type OperationPhase
} from '@/lib/operationDefs'
import {
  dispatchOperationArtifact,
  dispatchOperationEpoch,
  dispatchOperationSeal
} from '@/lib/dialogueDispatcher'
import type { OperationArtifactId } from '@/types/game'
import { playSound } from '@/hooks/useSound'
import { awardRelic } from './relicActions'

// Operations actions

export function buyRepeatableCosmicSink(type: 'attunement' | 'temporal'): void {
  const store = useGameStore.getState()
  const points = store.currentOperationPoints

  if (type === 'attunement') {
    const currentLevel = store.cosmicAttunementLevel ?? 0
    const cost = getAttunementCost(currentLevel)
    if (points < cost) return

    useGameStore.setState((s) => ({
      currentOperationPoints: points - cost,
      cosmicAttunementLevel: currentLevel + 1,
      operationPointsInvested: (s.operationPointsInvested ?? 0) + cost
    }))

    playSound('purchase')
    useGameStore.getState().recalcPPS()
  } else {
    const currentLevel = store.cosmicTemporalLevel ?? 0
    const cost = getTemporalCost(currentLevel)
    if (cost <= 0 || points < cost) return

    useGameStore.setState((s) => ({
      currentOperationPoints: points - cost,
      cosmicTemporalLevel: currentLevel + 1,
      operationPointsInvested: (s.operationPointsInvested ?? 0) + cost
    }))

    playSound('purchase')
    if (store.activeAnomalyType && currentLevel >= 30) {
      useGameStore.getState().recalcPPS()
    }
  }
}

// Purchases an operation artifact with operation points
export function buyOperationArtifact(artifactId: OperationArtifactId): void {
  const store = useGameStore.getState()
  const def = OPERATION_ARTIFACT_MAP[artifactId]
  if (!def) return

  if (store.operationArtifactsUnlocked.includes(artifactId)) return
  if (
    !meetsOperationArtifactGate(
      def,
      store.operationPhaseCompletions,
      store.operationSeals ?? 0
    )
  ) {
    return
  }
  if (store.currentOperationPoints < def.cost) return

  useGameStore.setState((s) => ({
    currentOperationPoints: s.currentOperationPoints - def.cost,
    operationPointsInvested: (s.operationPointsInvested ?? 0) + def.cost,
    operationArtifactsUnlocked: [...s.operationArtifactsUnlocked, artifactId]
  }))

  playSound('purchase')
  useGameStore.getState().recalcPPS()
  useUIStore.getState().pushAlert({
    priority: 2,
    variant: 'unlock',
    title: 'Operation Artifact Acquired',
    message: `${def.name}: ${def.effect}`,
    autoDismissMs: 5000
  })
  dispatchOperationArtifact()

  if (store.operationArtifactsUnlocked.length + 1 >= 3) {
    awardRelic(13)
  }
}

// Advances elapsed 72h operation epochs, awards phase completions and Harmonic Seals
export function advanceOperationEpochs(nowMs = Date.now()): {
  epochsAdvanced: number
  completionsGained: number
  sealsGained: number
} {
  const store = useGameStore.getState()
  if (!store.unlocks.anomalousOperations) {
    return { epochsAdvanced: 0, completionsGained: 0, sealsGained: 0 }
  }

  if (!store.operationEpochStartMs || store.operationEpochStartMs <= 0) {
    useGameStore.setState({ operationEpochStartMs: nowMs })
    return { epochsAdvanced: 0, completionsGained: 0, sealsGained: 0 }
  }

  if (nowMs - store.operationEpochStartMs < OPERATION_EPOCH_MS) {
    return { epochsAdvanced: 0, completionsGained: 0, sealsGained: 0 }
  }

  let epochStartMs = store.operationEpochStartMs
  let phase: OperationPhase = store.operationPhase ?? 1
  let queue: number[] = Array.isArray(store.operationPhaseQueue)
    ? [...store.operationPhaseQueue]
    : buildNextPhaseRotation(phase)
  let missed = store.operationRotationMissed ?? 0
  const completions: [number, number, number, number] = [
    store.operationPhaseCompletions?.[0] ?? 0,
    store.operationPhaseCompletions?.[1] ?? 0,
    store.operationPhaseCompletions?.[2] ?? 0,
    store.operationPhaseCompletions?.[3] ?? 0
  ]
  let seals = store.operationSeals ?? 0

  const hasCurrentArrays =
    (store.synthesizers[2] ?? 0) > 0 ||
    (store.preChallengeSnapshot?.synthesizers[2] ?? 0) > 0
  let firstEpochActive = Boolean(store.operationEpochArrayActive) || hasCurrentArrays

  let epochsAdvanced = 0
  let completionsGained = 0
  let sealsGained = 0

  while (
    nowMs - epochStartMs >= OPERATION_EPOCH_MS &&
    epochsAdvanced < 4096
  ) {
    const finished = phase
    const active = epochsAdvanced === 0 ? firstEpochActive : hasCurrentArrays

    if (active) {
      const idx = finished - 1
      if (completions[idx] < OPERATION_PHASE_CAP) {
        completions[idx] += 1
        completionsGained += 1
      }
    } else {
      missed += 1
    }

    if (queue.length === 0) {
      if (missed === 0 && seals < OPERATION_SEAL_CAP) {
        seals += 1
        sealsGained += 1
      }
      queue = buildNextPhaseRotation(finished)
      missed = 0
    }

    phase = queue.shift() as OperationPhase
    epochStartMs += OPERATION_EPOCH_MS
    epochsAdvanced += 1
  }

  if (nowMs - epochStartMs >= OPERATION_EPOCH_MS) {
    epochStartMs = nowMs - ((nowMs - epochStartMs) % OPERATION_EPOCH_MS)
  }

  firstEpochActive = hasCurrentArrays

  useGameStore.setState({
    operationEpochStartMs: epochStartMs,
    operationPhase: phase,
    operationPhaseQueue: queue,
    operationRotationMissed: missed,
    operationEpochArrayActive: firstEpochActive,
    operationPhaseCompletions: completions,
    operationSeals: seals
  })

  useGameStore.getState().recalcPPS()

  const cycleInfo = getCurrentCycle(phase)
  if (sealsGained > 0) {
    dispatchOperationSeal()
    useUIStore.getState().pushAlert({
      priority: 2,
      variant: 'unlock',
      title: 'Harmonic Seal Forged',
      message: `Rotation sustained (${seals}/${OPERATION_SEAL_CAP} Seals · +${seals * 5}% OP).`,
      autoDismissMs: 6000
    })
  }

  dispatchOperationEpoch(phase)
  useUIStore.getState().pushAlert({
    priority: 2,
    variant: 'unlock',
    title: 'New Operation Epoch',
    message:
      epochsAdvanced === 1
        ? `${cycleInfo.name} active for 3 days.`
        : `${epochsAdvanced} epochs elapsed. ${cycleInfo.name} active.`,
    autoDismissMs: 6000
  })

  return { epochsAdvanced, completionsGained, sealsGained }
}