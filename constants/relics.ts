// Static relic definitions - display metadata and balance parameters

export type RelicRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythical'

export function getRelicRarity(id: number): RelicRarity {
  if (id >= 17) return 'mythical'
  if (id >= 13) return 'legendary'
  if (id >= 9) return 'epic'
  if (id >= 5) return 'rare'
  return 'common'
}

export type RelicClass = 'computation' | 'energy' | 'reality' | 'arkalon'

export const RELIC_CLASSES: Record<number, RelicClass> = {
  1: 'arkalon',
  2: 'reality',
  3: 'energy',
  4: 'computation',
  5: 'reality',
  6: 'computation',
  7: 'computation',
  8: 'reality',
  9: 'arkalon',
  10: 'energy',
  11: 'computation',
  12: 'energy',
  13: 'computation',
  14: 'reality',
  15: 'reality',
  16: 'arkalon',
  17: 'energy',
  18: 'energy',
  19: 'reality',
  20: 'arkalon'
}

export interface RelicDefinition {
  id: number // 1-20
  name: string
  sourceDescription: string
  baseDustCost: number // cost per upgrade level
  dustCostScaling: number // multiplier per level (1.08^level)
  effectPerLevel: string
  maxLevel: number // 100 (20 for Relic 20)
}

export const RELICS: RelicDefinition[] = [
  {
    id: 1,
    name: "Arkalon's Left Eye",
    sourceDescription: 'Auto-awarded on Relic tab unlock.',
    baseDustCost: 10,
    dustCostScaling: 1.08,
    effectPerLevel: '+2% Arkalon Branch research speed per level',
    maxLevel: 100
  },
  {
    id: 2,
    name: 'Fractured Chrono-Hourglass',
    sourceDescription: 'Complete 10 standard research nodes.',
    baseDustCost: 15,
    dustCostScaling: 1.08,
    effectPerLevel: '+0.5s anomaly duration per level (capped at +50s)',
    maxLevel: 100
  },
  {
    id: 3,
    name: 'Zero-Point Dynamo',
    sourceDescription: 'Singular Synthesis reset.',
    baseDustCost: 25,
    dustCostScaling: 1.08,
    effectPerLevel: '+5% energy-class generator output per level',
    maxLevel: 100
  },
  {
    id: 4,
    name: 'Infinite Ledger',
    sourceDescription:
      'Research project completion (1% drop, guaranteed by 25th node).',
    baseDustCost: 30,
    dustCostScaling: 1.08,
    effectPerLevel: '-0.001 growth factor on first 5 generators per level',
    maxLevel: 100
  },
  {
    id: 5,
    name: 'Entropic Anchor',
    sourceDescription: '50 total hours offline progression.',
    baseDustCost: 40,
    dustCostScaling: 1.08,
    effectPerLevel:
      '+1% offline RP efficiency per level (total efficiency capped at 100%)',
    maxLevel: 100
  },
  {
    id: 6,
    name: 'Quantum Die',
    sourceDescription: 'Experience 10 spatial anomalies.',
    baseDustCost: 50,
    dustCostScaling: 1.08,
    effectPerLevel: '-1s anomaly spawn interval per level (min floor 120s)',
    maxLevel: 100
  },
  {
    id: 7,
    name: 'Sierpinski Gasket Node',
    sourceDescription: '50 AR spent.',
    baseDustCost: 75,
    dustCostScaling: 1.08,
    effectPerLevel: '+10% computation-class generator output per level',
    maxLevel: 100
  },
  {
    id: 8,
    name: 'Tachyon Prism',
    sourceDescription: 'First Timeline Severance.',
    baseDustCost: 100,
    dustCostScaling: 1.08,
    effectPerLevel: '+0.02 global production exponent per level',
    maxLevel: 100
  },
  {
    id: 9,
    name: 'Void Compass',
    sourceDescription:
      'Unstable Rifts (5%) or Void Depths (15%) scan (guaranteed by 8th expedition).',
    baseDustCost: 125,
    dustCostScaling: 1.08,
    effectPerLevel: '+3% AR awarded on Reality Recalibration per level',
    maxLevel: 100
  },
  {
    id: 10,
    name: 'Singularity Lens',
    sourceDescription: '50 Singularity Reactors owned.',
    baseDustCost: 150,
    dustCostScaling: 1.08,
    effectPerLevel: '+15% Singularity Reactor output per level',
    maxLevel: 100
  },
  {
    id: 11,
    name: 'Superrecursive Core',
    sourceDescription: 'Purchasing 500th unit of any generator.',
    baseDustCost: 200,
    dustCostScaling: 1.08,
    effectPerLevel:
      'Quantity milestones trigger 2 units earlier per level (floor 10)',
    maxLevel: 100
  },
  {
    id: 12,
    name: 'Dyson Siphon',
    sourceDescription: '50 Stellar Harvesters owned.',
    baseDustCost: 250,
    dustCostScaling: 1.08,
    effectPerLevel:
      '+0.5% Energy-class RP per Stellar Harvester owned per level',
    maxLevel: 100
  },
  {
    id: 13,
    name: 'Matter-Data Bridge',
    sourceDescription: 'Acquire 3 Anomalous Operation artifacts.',
    baseDustCost: 300,
    dustCostScaling: 1.08,
    effectPerLevel: '+5% cross-generator synergy coefficients per level',
    maxLevel: 100
  },
  {
    id: 14,
    name: 'Paradoxical Coil',
    sourceDescription: 'Complete any research node requiring 24h+ study time.',
    baseDustCost: 400,
    dustCostScaling: 1.08,
    effectPerLevel: '-1.5% base cost of all tech nodes per level',
    maxLevel: 100
  },
  {
    id: 15,
    name: 'Planck Shell',
    sourceDescription: '250 Reality Engines owned.',
    baseDustCost: 500,
    dustCostScaling: 1.08,
    effectPerLevel: '+10% Reality Engine RP output per level',
    maxLevel: 100
  },
  {
    id: 16,
    name: "Arkalon's Monolith",
    sourceDescription: 'Arkalon Branch Tier 8 completion.',
    baseDustCost: 600,
    dustCostScaling: 1.08,
    effectPerLevel:
      '+2% Arkalon Interface RP per other owned generator tier per level',
    maxLevel: 100
  },
  {
    id: 17,
    name: 'Dark Core Extract',
    sourceDescription: '100 Dark Matter Synthesizers owned.',
    baseDustCost: 800,
    dustCostScaling: 1.08,
    effectPerLevel:
      '-2% cost of Vacuum Fluctuators & Dark Matter Synthesizers per level',
    maxLevel: 100
  },
  {
    id: 18,
    name: 'Galactic Hub',
    sourceDescription: '10 OS spent.',
    baseDustCost: 1000,
    dustCostScaling: 1.08,
    effectPerLevel:
      'Galactic Engines boost Stellar Harvesters +1% per Engine per level',
    maxLevel: 100
  },
  {
    id: 19,
    name: 'Dimensional Map',
    sourceDescription: 'Reach 10^63 RP in a single run.',
    baseDustCost: 1200,
    dustCostScaling: 1.08,
    effectPerLevel: '-3% Reality Branch research RP costs per level (max -90%)',
    maxLevel: 100
  },
  {
    id: 20,
    name: 'Omega Catalyst',
    sourceDescription: '10 Absolute Void Compressors owned.',
    baseDustCost: 1500,
    dustCostScaling: 1.08,
    effectPerLevel:
      '+50% Void Compressor output per level (capped at level 20)',
    maxLevel: 20
  }
]

// O(1) lookup by relic ID
export const RELIC_MAP: Record<number, RelicDefinition> = Object.fromEntries(
  RELICS.map((r) => [r.id, r])
)
