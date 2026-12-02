import { describe, it, expect, beforeEach, vi } from 'vitest'
import { makeInitialState, useGameStore } from '@/app/stores/gameStore'
import { useUIStore } from '@/app/stores/uiStore'
import {
  OPERATION_EPOCH_MS,
  getAttunementCost,
  getTemporalCost
} from '@/lib/operationDefs'
import {
  advanceOperationEpochs,
  buyOperationArtifact,
  buyRepeatableCosmicSink
} from '@/app/stores/actions/operationActions'
import { completeAnomaly } from '@/app/stores/actions/anomalyActions'
import {
  getEffectiveArrayUnits,
  getEffectiveCrucibleUnits,
  getCrucibleMultiplier,
  getSynthesizerRates
} from '@/lib/synthesizerDefs'
import { getAnomalyBuffScale } from '@/lib/anomalyDefs'
import { getEffectiveStudyTime } from '@/lib/researchNodes'
import { getTechMultiplierForGenerator } from '@/lib/researchEffects'
import { recalculatePPS } from '@/lib/productionEngine'
import { calculateARGain } from '@/lib/prestigeCalc'
import type { GameState } from '@/types/game'

vi.mock('@/hooks/useSound', () => ({
  playSound: vi.fn(),
  useSound: () => ({ play: vi.fn() }),
  SOUND_MAP: {}
}))

function seedOps(overrides: Partial<GameState> = {}): GameState {
  const base = makeInitialState()
  const next: GameState = {
    ...base,
    unlocks: { ...base.unlocks, anomalousOperations: true },
    operationEpochStartMs: 1_700_000_000_000,
    ...overrides
  }
  useGameStore.setState(next)
  return useGameStore.getState()
}

describe('anomalous operations rework', () => {
  beforeEach(() => {
    useGameStore.setState(makeInitialState())
    useUIStore.setState({
      alertQueue: [],
      activeAlert: null,
      terminalLines: []
    })
  })

  it('rotates 200 epochs with no back-to-back repeats and all 4 phases per block', () => {
    const startMs = 1_700_000_000_000
    seedOps({
      operationEpochStartMs: startMs,
      operationPhase: 1,
      operationPhaseQueue: [2, 3, 4],
      synthesizers: [0, 0, 1, 0]
    })

    const history: number[] = [1]
    for (let i = 1; i <= 200; i++) {
      const res = advanceOperationEpochs(startMs + i * OPERATION_EPOCH_MS)
      expect(res.epochsAdvanced).toBe(1)
      const phase = useGameStore.getState().operationPhase
      expect(phase).not.toBe(history[history.length - 1])
      history.push(phase)
    }

    for (let block = 0; block < 50; block++) {
      const slice = history.slice(block * 4, block * 4 + 4)
      expect(slice).toHaveLength(4)
      expect(new Set(slice)).toEqual(new Set([1, 2, 3, 4]))
    }
  })

  it('grants completions only with arrays active and seals only with zero missed epochs', () => {
    const startMs = 1_700_000_000_000
    seedOps({
      operationEpochStartMs: startMs,
      operationPhase: 1,
      operationPhaseQueue: [2, 3, 4],
      synthesizers: [0, 0, 0, 0],
      operationEpochArrayActive: false
    })

    advanceOperationEpochs(startMs + 4 * OPERATION_EPOCH_MS)
    let s = useGameStore.getState()
    expect(s.operationPhaseCompletions).toEqual([0, 0, 0, 0])
    expect(s.operationSeals).toBe(0)

    seedOps({
      operationEpochStartMs: startMs,
      operationPhase: 1,
      operationPhaseQueue: [2, 3, 4],
      synthesizers: [0, 0, 1, 0]
    })

    const multi = advanceOperationEpochs(startMs + 12 * OPERATION_EPOCH_MS)
    expect(multi.epochsAdvanced).toBe(12)
    expect(multi.completionsGained).toBe(12)
    expect(multi.sealsGained).toBe(3)

    s = useGameStore.getState()
    expect(s.operationPhaseCompletions).toEqual([3, 3, 3, 3])
    expect(s.operationSeals).toBe(3)

    // Tier II reset mid-epoch preserves seal via operationEpochArrayActive
    seedOps({
      operationEpochStartMs: startMs,
      operationPhase: 4,
      operationPhaseQueue: [],
      synthesizers: [0, 0, 0, 0],
      operationEpochArrayActive: true,
      operationRotationMissed: 0
    })
    advanceOperationEpochs(startMs + OPERATION_EPOCH_MS)
    s = useGameStore.getState()
    expect(s.operationPhaseCompletions[3]).toBe(1)
    expect(s.operationSeals).toBe(1)
  })

  it('accelerates active epoch by 2h when an operation anomaly resolves', () => {
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(1_700_000_060_000)
    const startMs = 1_700_000_000_000
    seedOps({
      operationEpochStartMs: startMs,
      activeAnomalyType: 'operation_chrono_freeze',
      anomalyTimeRemaining: 0
    })

    completeAnomaly()
    expect(useGameStore.getState().operationEpochStartMs).toBe(
      startMs - 2 * 3600 * 1000
    )
    nowSpy.mockRestore()
  })

  it('enforces strictly monotonic sink cost curves and cap 60 on temporal', () => {
    let prevAtt = 0
    for (let l = 0; l < 100; l++) {
      const cost = getAttunementCost(l)
      expect(cost).toBeGreaterThan(prevAtt)
      prevAtt = cost
    }

    let prevTemp = 0
    for (let l = 0; l < 60; l++) {
      const cost = getTemporalCost(l)
      expect(cost).toBeGreaterThan(prevTemp)
      prevTemp = cost
    }
    expect(getTemporalCost(60)).toBe(0)
  })

  it('applies diminishing array and crucible math accurately', () => {
    expect(getEffectiveArrayUnits(25)).toBe(25)
    expect(getEffectiveArrayUnits(50)).toBe(37.5)
    expect(getEffectiveArrayUnits(70)).toBe(42.5)

    expect(getEffectiveCrucibleUnits(10)).toBe(10)
    expect(getEffectiveCrucibleUnits(25)).toBe(17.5)
    expect(getEffectiveCrucibleUnits(45)).toBe(22.5)

    expect(getCrucibleMultiplier(10)).toBeCloseTo(3.5, 6)
    expect(getCrucibleMultiplier(30)).toBeCloseTo(4.5, 6)

    const s = seedOps({
      synthesizers: [0, 0, 50, 0],
      operationSeals: 4,
      operationArtifactsUnlocked: ['epoch_anchor']
    })
    // 37.5 * 0.8 * (1 + 0.20) * 1.15 = 41.4 OP/min
    expect(getSynthesizerRates(s).opPerMin).toBeCloseTo(41.4, 6)
  })

  it('applies commitment rewards, deep artifact gates, invested tracking and temporal 31-60 buff power', () => {
    seedOps({
      currentOperationPoints: 1_000_000,
      operationPhaseCompletions: [1, 1, 0, 0],
      operationSeals: 0
    })

    // phase_prism requires 2 completions -> allowed; stellar_cartograph requires 6 -> blocked; omega_ephemeris requires 1 seal -> blocked
    buyOperationArtifact('phase_prism')
    buyOperationArtifact('stellar_cartograph')
    buyOperationArtifact('omega_ephemeris')
    const s = useGameStore.getState()
    expect(s.operationArtifactsUnlocked).toEqual(['phase_prism'])
    expect(s.operationPointsInvested).toBe(60_000)

    buyRepeatableCosmicSink('attunement')
    expect(useGameStore.getState().operationPointsInvested).toBe(60_500)

    // Temporal Lv60 adds +15% buff power above the 2.0 scale cap
    const maxBuffState = seedOps({
      completedResearchNodes: ['C6'],
      challengeRecords: {
        SC5: { completedTiers: 3, bestRP: 0n },
        AC7: { completedTiers: 3, bestRP: 0n }
      },
      cosmicTemporalLevel: 60
    })
    expect(getAnomalyBuffScale(maxBuffState)).toBeCloseTo(2.15, 6)

    // Commitment rewards & Ephemeris doubling
    const noCommit = seedOps({
      generators: makeInitialState().generators.map((g, i) =>
        i === 5 ? { ...g, quantity: 1n } : g
      ),
      lifetimePoints: 10n ** 12n
    })
    const withCommit = seedOps({
      ...noCommit,
      operationPhaseCompletions: [5, 5, 5, 5],
      operationArtifactsUnlocked: ['omega_ephemeris']
    })

    expect(getEffectiveStudyTime('C2', withCommit)).toBeCloseTo(
      getEffectiveStudyTime('C2', noCommit) * Math.pow(0.98, 10),
      6
    )
    expect(getTechMultiplierForGenerator(5, withCommit)).toBeCloseTo(
      getTechMultiplierForGenerator(5, noCommit) * Math.pow(1.15, 10),
      6
    )
    expect(Number(recalculatePPS(withCommit))).toBeGreaterThan(
      Number(recalculatePPS(noCommit))
    )
    expect(calculateARGain(withCommit)).toBeGreaterThan(
      calculateARGain(noCommit)
    )
  })
})
