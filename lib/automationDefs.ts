// Automation feature definitions
// Each feature maps to an AutomationState boolean
import type { AutomationState } from '@/types/game'

export interface AutomationFeatureDef {
  id: keyof AutomationState
  label: string
  description: string
}

export const AUTOMATION_FEATURES: AutomationFeatureDef[] = [
  {
    id: 'autoBuyBasic',
    label: 'Auto-Buy (Basic)',
    description:
      'Automatically buys the cheapest affordable generator every 5 seconds.'
  },
  {
    id: 'autoBuyOptimal',
    label: 'Auto-Buy (Optimal)',
    description:
      'Automatically buys the generator with highest marginal PPS gain every 2 seconds.'
  },
  {
    id: 'autoBuySynthesizers',
    label: 'Auto-Buy Synthesizers',
    description:
      'Automatically buys the cheapest affordable unlocked Synthesizer every 5 seconds.'
  },
  {
    id: 'autoResearchQueue',
    label: 'Auto-Research Queue',
    description:
      'When active research completes, auto-starts next queued node if affordable.'
  },
  {
    id: 'autoPrestigeTierI',
    label: 'Auto-Prestige Tier I',
    description: 'Auto-executes Tier I prestiges when the threshold is reached.'
  },
  {
    id: 'autoPrestigeTierII',
    label: 'Auto-Prestige Tier II',
    description:
      'Auto-executes Tier II prestiges when the threshold is reached.'
  },
  {
    id: 'autoPrestigeTierIII',
    label: 'Auto-Prestige Tier III',
    description: 'Auto-executes Tier III prestiges when available.'
  },
  {
    id: 'autoEquipRelic',
    label: 'Auto-Equip Relic',
    description:
      'Automatically equips the highest-level available relic to empty slots.'
  },
  {
    id: 'autoUpgradeRelics',
    label: 'Auto-Upgrade Relics',
    description:
      'Automatically upgrades unlocked Relics up to your target level cap.'
  },
  {
    id: 'autoLaunchProbe',
    label: 'Auto-Launch Probe (Safe)',
    description:
      'Automatically launches idle probes to Safe Sectors while preserving their subsystem.'
  },
  {
    id: 'autoModuleBuy',
    label: 'Auto-Module Buyer',
    description: 'Automatically purchases affordable module upgrades.'
  },
  {
    id: 'autoDysonSwarm',
    label: 'Auto-Dyson Swarm',
    description: 'Automatically activates the Arkalon Dyson Swarm when idle.'
  }
]

// Tick intervals for each automation type (in ticks, each tick = 100ms)
export const AUTO_BUY_BASIC_INTERVAL_TICKS = 50 // every 5s
export const AUTO_BUY_OPTIMAL_INTERVAL_TICKS = 20 // every 2s
export const AUTO_AUTOMATION_INTERVAL_TICKS = 10 // every 1s for other checks
