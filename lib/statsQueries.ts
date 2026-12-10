export function parseBigIntSafe(
  raw: string | number | null | undefined
): bigint {
  if (raw === null || raw === undefined) return 0n
  const cleaned = String(raw).split('.')[0].trim()
  if (!/^\d+$/.test(cleaned)) return 0n
  try {
    return BigInt(cleaned)
  } catch {
    return 0n
  }
}

export const PLAYER_METRICS_CTE = `
  WITH player_metrics AS (
    SELECT
      p.id,
      COALESCE(p.short_id, LEFT(p.id::text, 8)) AS short_id,
      p.display_name,
      p.last_seen_at,
      p.created_at,
      CASE
        WHEN gs.current_points::text ~ '^[0-9]+$' THEN gs.current_points::numeric
        ELSE 0
      END AS current_rp,
      GREATEST(
        CASE WHEN COALESCE(gs.stats_data->>'allTimePoints', '') ~ '^[0-9]+$'
          THEN (gs.stats_data->>'allTimePoints')::numeric ELSE 0 END,
        CASE WHEN COALESCE(gs.stats_data->>'peakLifetimePoints', '') ~ '^[0-9]+$'
          THEN (gs.stats_data->>'peakLifetimePoints')::numeric ELSE 0 END,
        CASE WHEN COALESCE(gs.lifetime_points::text, '') ~ '^[0-9]+$'
          THEN gs.lifetime_points::numeric ELSE 0 END
      ) AS all_time_rp,
      COALESCE((
        SELECT SUM(
          CASE WHEN (elem->>'quantity') ~ '^[0-9]+$'
            THEN (elem->>'quantity')::numeric ELSE 0 END
        )
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(gs.generator_data) = 'array'
            THEN gs.generator_data ELSE '[]'::jsonb END
        ) elem
      ), 0) AS generators_owned,
      COALESCE((
        SELECT SUM(
          CASE WHEN (elem#>>'{}') ~ '^[0-9]+$'
            THEN (elem#>>'{}')::numeric ELSE 0 END
        )
        FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(gs.relic_data->'synthesizers') = 'array'
            THEN gs.relic_data->'synthesizers' ELSE '[]'::jsonb END
        ) elem
      ), 0) AS synthesizers_owned,
      COALESCE(jsonb_array_length(
        CASE WHEN jsonb_typeof(gs.excavation_data) = 'array'
          THEN gs.excavation_data ELSE '[]'::jsonb END
      ), 0) AS probes_owned,
      COALESCE((gs.prestige_upgrades->>'arkalonResonance')::numeric, gs.arkalon_resonance::numeric, 0) AS ar,
      COALESCE((gs.prestige_upgrades->>'chronalFractures')::numeric, gs.chronal_fractures::numeric, 0) AS cf,
      COALESCE((gs.prestige_upgrades->>'omniSpars')::numeric, gs.omni_spars::numeric, 0) AS os,
      COALESCE((gs.relic_data->>'artifactDust')::numeric, gs.artifact_dust::numeric, 0) AS dust,
      COALESCE((gs.operation_data->>'points')::numeric, 0) AS op_points,
      COALESCE((gs.stats_data->>'totalPrestigesTier1')::int, 0) AS prestiges_t1,
      COALESCE((gs.stats_data->>'totalPrestigesTier2')::int, 0) AS prestiges_t2,
      COALESCE((gs.stats_data->>'totalPrestigesTier3')::int, 0) AS prestiges_t3,
      COALESCE((gs.stats_data->>'totalAnomaliesResolved')::int, 0) AS anomalies_resolved,
      COALESCE((gs.stats_data->>'totalSessionPlaytime')::numeric, 0) AS playtime_seconds,
      COALESCE((gs.stats_data->>'totalOfflineTime')::numeric, 0) AS offline_seconds,
      COALESCE(jsonb_array_length(
        CASE WHEN jsonb_typeof(gs.research_data->'completedNodes') = 'array'
          THEN gs.research_data->'completedNodes' ELSE '[]'::jsonb END
      ), 0) AS research_count,
      COALESCE(jsonb_array_length(
        CASE WHEN jsonb_typeof(gs.relic_data->'unlocked') = 'array'
          THEN gs.relic_data->'unlocked' ELSE '[]'::jsonb END
      ), 0) AS relics_count,
      COALESCE(jsonb_array_length(
        CASE WHEN jsonb_typeof(gs.megaproject_data->'completed') = 'array'
          THEN gs.megaproject_data->'completed' ELSE '[]'::jsonb END
      ), 0) AS megaprojects_count,
      COALESCE((gs.megaproject_data->>'dysonSwarmLevel')::int, 0) AS dyson_level,
      COALESCE((
        SELECT SUM(COALESCE((rec.value->>'completedTiers')::int, 0))
        FROM jsonb_each(
          CASE WHEN jsonb_typeof(gs.challenge_data->'records') = 'object'
            THEN gs.challenge_data->'records' ELSE '{}'::jsonb END
        ) rec
      ), 0) AS challenge_tiers,
      COALESCE(cardinality(gs.achievements), 0) AS achievements_count,
      (gs.player_id IS NOT NULL) AS has_save
    FROM players p
    LEFT JOIN game_states gs ON gs.player_id = p.id
  )
`
