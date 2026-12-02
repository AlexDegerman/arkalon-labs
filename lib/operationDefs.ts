// Anomalous Operations 3-day rotating epoch definitions

export const OPERATION_EPOCH_MS = 72 * 3600 * 1000
export const OPERATION_ANOMALY_ACCELERATION_MS = 2 * 3600 * 1000
export const OPERATION_PHASE_CAP = 6
export const OPERATION_SEAL_CAP = 8
export const TEMPORAL_SINK_CAP = 60

export type OperationPhase = 1 | 2 | 3 | 4

export interface OperationArtifactDefinition {
  id: string
  name: string
  cost: number // Operation Points
  tier: 'core' | 'deep'
  requiredCompletions?: number
  requiredSeals?: number
  effect: string
}

export interface OperationCycleDefinition {
  cycleNumber: OperationPhase
  name: string
  anomalyType: string // operation anomaly type ID
  visual: string // visual description for UI
  commitmentLabel: string
}

export const OPERATION_ARTIFACTS: OperationArtifactDefinition[] = [
  {
    id: 'empirical_compass',
    name: 'Empirical Compass',
    cost: 2500,
    tier: 'core',
    effect: '-10% Reality Branch study time permanently'
  },
  {
    id: 'chronos_loom',
    name: 'Chronos Loom',
    cost: 7500,
    tier: 'core',
    effect: 'Offline window max 8h → 12h'
  },
  {
    id: 'anomalous_lens',
    name: 'Anomalous Lens',
    cost: 15000,
    tier: 'core',
    effect: '+10% anomaly spawn frequency'
  },
  {
    id: 'arkalon_core_synapse',
    name: 'Arkalon Core Synapse',
    cost: 30000,
    tier: 'core',
    effect: '1.15x computation-class production permanently'
  },
  {
    id: 'phase_prism',
    name: 'Phase Prism',
    cost: 60000,
    tier: 'deep',
    requiredCompletions: 2,
    effect: 'Operation anomaly replacement 20% → 25%, +10s their duration'
  },
  {
    id: 'epoch_anchor',
    name: 'Epoch Anchor',
    cost: 120000,
    tier: 'deep',
    requiredCompletions: 4,
    effect: '+15% Operation Points from all sources'
  },
  {
    id: 'stellar_cartograph',
    name: 'Stellar Cartograph',
    cost: 250000,
    tier: 'deep',
    requiredCompletions: 6,
    effect: '+10% probe Dust and +10% probe Operation Points'
  },
  {
    id: 'harmonic_observatory',
    name: 'Harmonic Observatory',
    cost: 400000,
    tier: 'deep',
    requiredCompletions: 8,
    effect: '+0.01 global production exponent'
  },
  {
    id: 'void_antenna',
    name: 'Void Antenna',
    cost: 600000,
    tier: 'deep',
    requiredCompletions: 10,
    effect: '-10% anomaly spawn interval'
  },
  {
    id: 'omega_ephemeris',
    name: 'Omega Ephemeris',
    cost: 750000,
    tier: 'deep',
    requiredSeals: 1,
    effect: 'Doubles all phase-completion commitment rewards'
  }
]

export const OPERATION_ARTIFACT_MAP: Record<
  string,
  OperationArtifactDefinition
> = Object.fromEntries(OPERATION_ARTIFACTS.map((a) => [a.id, a]))

// Four 3-day operation phases in non-repeating rotation
export const OPERATION_CYCLES: OperationCycleDefinition[] = [
  {
    cycleNumber: 1,
    name: 'Chrono-Freeze Flux',
    anomalyType: 'operation_chrono_freeze',
    visual: 'Ice-blue neon border fractures',
    commitmentLabel: '-2% research study time per completion'
  },
  {
    cycleNumber: 2,
    name: 'Solar Flare Overload',
    anomalyType: 'operation_solar_flare',
    visual: 'Arkalon sphere glows gold',
    commitmentLabel: '+15% Energy-class output per completion'
  },
  {
    cycleNumber: 3,
    name: 'Gravity Sink Collapse',
    anomalyType: 'operation_gravity_sink',
    visual: 'Violet gravity rings contract',
    commitmentLabel: '+10% global RP per completion'
  },
  {
    cycleNumber: 4,
    name: 'Matrix Inversion',
    anomalyType: 'operation_matrix_inversion',
    visual: 'Matrix binary code streams',
    commitmentLabel: '+5% AR gain per completion'
  }
]

export function getCurrentCycle(phase: number): OperationCycleDefinition {
  const safePhase = Math.max(1, Math.min(4, Math.floor(phase || 1)))
  return OPERATION_CYCLES[safePhase - 1] ?? OPERATION_CYCLES[0]
}

// Uniformly samples a 4-phase rotation whose first entry differs from excludePhase
export function buildNextPhaseRotation(
  excludePhase: OperationPhase
): OperationPhase[] {
  const candidates = ([1, 2, 3, 4] as OperationPhase[]).filter(
    (p) => p !== excludePhase
  )
  const firstIdx = Math.floor(Math.random() * candidates.length)
  const first = candidates[firstIdx]
  const rest = ([1, 2, 3, 4] as OperationPhase[]).filter((p) => p !== first)
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = rest[i]
    rest[i] = rest[j]
    rest[j] = tmp
  }
  return [first, ...rest]
}

export function getTotalPhaseCompletions(
  completions: readonly number[] | undefined
): number {
  if (!completions) return 0
  return completions.reduce((sum, n) => sum + Math.max(0, n), 0)
}

export function meetsOperationArtifactGate(
  def: OperationArtifactDefinition,
  completions: readonly number[] | undefined,
  seals: number
): boolean {
  if (
    def.requiredCompletions !== undefined &&
    getTotalPhaseCompletions(completions) < def.requiredCompletions
  ) {
    return false
  }
  if (def.requiredSeals !== undefined && seals < def.requiredSeals) {
    return false
  }
  return true
}

export function getAttunementCost(level: number): number {
  return Math.floor(500 * Math.pow(1 + level, 1.6))
}

export function getTemporalCost(level: number): number {
  if (level >= TEMPORAL_SINK_CAP) return 0
  return Math.floor(1000 * Math.pow(1 + level, 1.5))
}

export interface CosmicTitle {
  title: string
  pointsRequired: number
  badge: string
}

export const COSMIC_TITLES: CosmicTitle[] = [
  { title: 'Epoch Observer', pointsRequired: 50000, badge: 'OBS' },
  { title: 'Chronal Navigator', pointsRequired: 250000, badge: 'NAV' },
  { title: 'Void Mastermind', pointsRequired: 750000, badge: 'VOID' },
  { title: 'Architect of Constants', pointsRequired: 2000000, badge: 'ARCH' },
  { title: 'Epoch Sovereign', pointsRequired: 5000000, badge: 'SOV' }
]

export function getActiveCosmicTitle(
  totalPointsInvested: number
): CosmicTitle | null {
  let highest: CosmicTitle | null = null
  for (const t of COSMIC_TITLES) {
    if (totalPointsInvested >= t.pointsRequired) highest = t
    else break
  }
  return highest
}
