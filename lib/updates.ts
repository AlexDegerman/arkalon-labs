export interface UpdateEntry {
  id: string
  version: string
  date: string
  changes: string[]
}

// Version history for the UpdateModal and Updates page.
export const UPDATES: UpdateEntry[] = [
  {
    id: 'v1.0.1-patch',
    version: '1.0.1',
    date: '02.12.2026',
    changes: [
      'Resolved a critical hardlock in Advanced Challenge AC5 (Module Overload) where the 10x cost multiplier prevented purchasing the initial Research Desk. Starting RP in challenge simulations now scales with active generator cost multipliers.',
    ]
  },
  {
    id: 'v1.0.0-launch',
    version: '1.0.0',
    date: '23.11.2026',
    changes: [
      '20-tier generator scaling from Research Desk to Absolute Void Compressor.',
      'Generator Modules with Output Boost, Cost Discount, Cross-Boost links, 2x Maxed Set bonuses, and Prestige/Era Overdrive scaling up to Lv250.',
      '40-node research tree across Computation, Energy, Reality, and Arkalon branches.',
      'Three nested prestige loops: Reality Recalibration, Timeline Severance, Singular Synthesis.',
      'Spontaneous anomaly booster surges with four anomaly types.',
      'Relic and artifact dust system with 20 relics.',
      'Excavation operations with sub-space probes.',
      'Three megaprojects unlocking prestige tiers.',
      '24 facility challenges across Standard, Advanced, and Extreme tiers.',
      'Anomalous Operations 3-day rotating epochs with phase commitments, Harmonic Seals, and 10 Cosmic Artifacts.',
      'Arkalon AI communication engine.'
    ]
  }
]

export const LATEST_UPDATE = UPDATES[0]
export const UPDATES_VERSION = LATEST_UPDATE.id
