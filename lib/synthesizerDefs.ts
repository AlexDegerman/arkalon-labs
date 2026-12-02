import type { GameState } from '@/types/game'
import type { FeatureKey } from '@/lib/featureRegistry'
import { getCurrentEra } from '@/lib/eraThresholds'
import { OPERATION_SEAL_CAP } from '@/lib/operationDefs'

export interface SynthesizerDefinition {
  index: number
  id:
    | 'dust_condenser'
    | 'subspace_dredger'
    | 'telemetry_array'
    | 'entropic_crucible'
  name: string
  description: string
  unlockFeature: FeatureKey
  baseCost: bigint
  growthFactor: number
  dustPerMin: number
  opPerMin: number
}

export const SYNTHESIZERS: SynthesizerDefinition[] = [
  {
    index: 0,
    id: 'dust_condenser',
    name: 'Dust Condenser',
    description:
      '+1.0 Artifact Dust/min per unit (used to upgrade Relics and power the Particle Collider).',
    unlockFeature: 'relics',
    baseCost: 10_000n,
    growthFactor: 1.35,
    dustPerMin: 1.0,
    opPerMin: 0
  },
  {
    index: 1,
    id: 'subspace_dredger',
    name: 'Sub-Space Dredger',
    description: '+4 Artifact Dust/min and +5% Probe scan speed per unit.',
    unlockFeature: 'excavation',
    baseCost: 50_000n,
    growthFactor: 1.35,
    dustPerMin: 4.0,
    opPerMin: 0
  },
  {
    index: 2,
    id: 'telemetry_array',
    name: 'Cosmic Telemetry Array',
    description:
      '+0.8 Operation Points/min base (diminishes past 25 units; 2x during Operation Anomalies).',
    unlockFeature: 'anomalousOperations',
    baseCost: 25_000_000n,
    growthFactor: 1.45,
    dustPerMin: 0,
    opPerMin: 0.8
  },
  {
    index: 3,
    id: 'entropic_crucible',
    name: 'Entropic Crucible',
    description:
      '+35 Dust/min, +3 Operation Points/min base (diminishes past 10), and tapered +25% Synthesizer boost.',
    unlockFeature: 'megaprojects',
    baseCost: 10n ** 12n,
    growthFactor: 1.55,
    dustPerMin: 35.0,
    opPerMin: 3
  }
]

export function isSynthesizersDisabled(state: GameState): boolean {
  return Boolean(
    state.activeChallengeRestrictions?.relicsDisabled &&
    state.activeChallengeRestrictions?.excavationDisabled
  )
}

export function isSynthesizerUnlocked(
  index: number,
  state: GameState
): boolean {
  const def = SYNTHESIZERS[index]
  if (!def) return false
  if (isSynthesizersDisabled(state)) return false
  return Boolean(state.unlocks[def.unlockFeature])
}

export function getSynthesizerCost(index: number, quantity: number): bigint {
  const def = SYNTHESIZERS[index]
  if (!def) return 0n

  const log10Total =
    Math.log10(Number(def.baseCost)) + quantity * Math.log10(def.growthFactor)
  if (log10Total > 15) {
    const exp = Math.floor(log10Total)
    const mantissa = Math.pow(10, log10Total - exp)
    const scaled = BigInt(Math.ceil(mantissa * 1e12))
    return scaled * 10n ** BigInt(Math.max(0, exp - 12))
  }

  return BigInt(
    Math.ceil(Number(def.baseCost) * Math.pow(def.growthFactor, quantity))
  )
}

export function getSynthesizerCostToBuyN(
  index: number,
  amount: number,
  currentQty: number
): bigint {
  let total = 0n
  for (let i = 0; i < amount; i++) {
    total += getSynthesizerCost(index, currentQty + i)
  }
  return total
}

export function getSynthesizerMaxAffordable(
  index: number,
  state: GameState
): number {
  const def = SYNTHESIZERS[index]
  if (!def) return 0

  let remaining = state.researchPoints
  let qty = state.synthesizers[index] ?? 0
  let count = 0

  while (count < 500) {
    const next = getSynthesizerCost(index, qty)
    if (remaining < next) break
    remaining -= next
    qty++
    count++
  }
  return count
}

export interface SynthesizerRates {
  dustPerMin: number
  opPerMin: number
  dustPerSec: number
  opPerSec: number
  probeSpeedBonus: number
}

export function getDustGlobalMultiplier(
  state: Pick<GameState, 'lifetimePoints' | 'dysonSwarmLevel' | 'achievements'>
): number {
  const era = getCurrentEra(state.lifetimePoints).era
  const eraDustMult = 1 + 0.5 * Math.max(0, era - 1)
  const swarmDustMult = 1 + 0.25 * (state.dysonSwarmLevel ?? 0)
  const relicMasterMult = state.achievements?.includes('relic_all') ? 1.15 : 1
  return eraDustMult * swarmDustMult * relicMasterMult
}

export function getEffectiveArrayUnits(count: number): number {
  const c = Math.max(0, count)
  const tier1 = Math.min(25, c)
  const tier2 = Math.min(25, Math.max(0, c - 25)) * 0.5
  const tier3 = Math.max(0, c - 50) * 0.25
  return tier1 + tier2 + tier3
}

export function getEffectiveCrucibleUnits(count: number): number {
  const c = Math.max(0, count)
  const tier1 = Math.min(10, c)
  const tier2 = Math.min(15, Math.max(0, c - 10)) * 0.5
  const tier3 = Math.max(0, c - 25) * 0.25
  return tier1 + tier2 + tier3
}

export function getCrucibleMultiplier(count: number): number {
  const c = Math.max(0, count)
  return (
    1 +
    0.25 * Math.min(10, c) +
    0.05 * Math.min(20, Math.max(0, c - 10)) +
    0.01 * Math.max(0, c - 30)
  )
}

export function getOPGlobalMultiplier(
  state: Pick<GameState, 'operationSeals' | 'operationArtifactsUnlocked'>
): number {
  const seals = Math.min(OPERATION_SEAL_CAP, state.operationSeals ?? 0)
  const sealMult = 1 + 0.05 * seals
  const anchorMult = state.operationArtifactsUnlocked?.includes('epoch_anchor')
    ? 1.15
    : 1
  return sealMult * anchorMult
}

export function getSynthesizerRates(state: GameState): SynthesizerRates {
  if (isSynthesizersDisabled(state)) {
    return {
      dustPerMin: 0,
      opPerMin: 0,
      dustPerSec: 0,
      opPerSec: 0,
      probeSpeedBonus: 1
    }
  }

  const counts = state.synthesizers ?? [0, 0, 0, 0]
  const opsActive = state.unlocks.anomalousOperations

  const crucibleMult = getCrucibleMultiplier(counts[3] ?? 0)
  const opAnomalyMult = state.activeAnomalyType?.startsWith('operation_')
    ? 2
    : 1

  const rawDustPerMin =
    (counts[0] ?? 0) * SYNTHESIZERS[0].dustPerMin +
    (counts[1] ?? 0) * SYNTHESIZERS[1].dustPerMin +
    (counts[3] ?? 0) * SYNTHESIZERS[3].dustPerMin

  let rawOpPerMin = 0
  if (opsActive) {
    const effectiveArrays = getEffectiveArrayUnits(counts[2] ?? 0)
    const effectiveCrucibles = getEffectiveCrucibleUnits(counts[3] ?? 0)
    rawOpPerMin =
      effectiveArrays * SYNTHESIZERS[2].opPerMin * opAnomalyMult +
      effectiveCrucibles * SYNTHESIZERS[3].opPerMin
  }

  const dustPerMin =
    rawDustPerMin * crucibleMult * getDustGlobalMultiplier(state)
  const opPerMin = rawOpPerMin * crucibleMult * getOPGlobalMultiplier(state)

  return {
    dustPerMin,
    opPerMin,
    dustPerSec: dustPerMin / 60,
    opPerSec: opPerMin / 60,
    probeSpeedBonus: 1 + 0.05 * (counts[1] ?? 0)
  }
}

// Particle Collider ignition cost: 10 minutes of current Dust income, floor 25
export function getColliderCost(state: GameState): number {
  return Math.max(25, Math.ceil(getSynthesizerRates(state).dustPerSec * 600))
}
