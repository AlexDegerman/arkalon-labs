import { NextResponse } from 'next/server'
import pool from '@/lib/db'
import { getCurrentEra } from '@/lib/eraThresholds'
import { authorize } from '@/lib/internalAuth'
import { PLAYER_METRICS_CTE, parseBigIntSafe } from '@/lib/statsQueries'

export const dynamic = 'force-dynamic'

interface TotalsRow {
  total_players: string
  active_24h: string
  active_7d: string
  new_24h: string
  new_7d: string
  first_created_at: Date | null
  playtime_seconds: string
  offline_seconds: string
  rp_all_time: string
  rp_current: string
  generators: string
  synthesizers: string
  probes: string
  ar: string
  cf: string
  os: string
  dust: string
  op_points: string
  prestiges_t1: string
  prestiges_t2: string
  prestiges_t3: string
  research: string
  anomalies: string
  megaprojects: string
  dyson_levels: string
  challenge_tiers: string
  relics: string
  achievements: string
  omega_players: string
  capped_players: string
}

interface StandingRow {
  all_time_rp: string
  prestiges_t1: number
  prestiges_t2: number
  prestiges_t3: number
}

const TOTALS_SQL = `
  ${PLAYER_METRICS_CTE}
  SELECT
    COUNT(*)::text AS total_players,
    COUNT(*) FILTER (WHERE last_seen_at >= now() - interval '24 hours')::text AS active_24h,
    COUNT(*) FILTER (WHERE last_seen_at >= now() - interval '7 days')::text AS active_7d,
    COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')::text AS new_24h,
    COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')::text AS new_7d,
    MIN(created_at) AS first_created_at,
    COALESCE(SUM(playtime_seconds), 0)::text AS playtime_seconds,
    COALESCE(SUM(offline_seconds), 0)::text AS offline_seconds,
    COALESCE(SUM(all_time_rp), 0)::text AS rp_all_time,
    COALESCE(SUM(current_rp), 0)::text AS rp_current,
    COALESCE(SUM(generators_owned), 0)::text AS generators,
    COALESCE(SUM(synthesizers_owned), 0)::text AS synthesizers,
    COALESCE(SUM(probes_owned), 0)::text AS probes,
    COALESCE(SUM(ar), 0)::text AS ar,
    COALESCE(SUM(cf), 0)::text AS cf,
    COALESCE(SUM(os), 0)::text AS os,
    COALESCE(SUM(dust), 0)::text AS dust,
    COALESCE(SUM(op_points), 0)::text AS op_points,
    COALESCE(SUM(prestiges_t1), 0)::text AS prestiges_t1,
    COALESCE(SUM(prestiges_t2), 0)::text AS prestiges_t2,
    COALESCE(SUM(prestiges_t3), 0)::text AS prestiges_t3,
    COALESCE(SUM(research_count), 0)::text AS research,
    COALESCE(SUM(anomalies_resolved), 0)::text AS anomalies,
    COALESCE(SUM(megaprojects_count), 0)::text AS megaprojects,
    COALESCE(SUM(dyson_level), 0)::text AS dyson_levels,
    COALESCE(SUM(challenge_tiers), 0)::text AS challenge_tiers,
    COALESCE(SUM(relics_count), 0)::text AS relics,
    COALESCE(SUM(achievements_count), 0)::text AS achievements,
    COUNT(*) FILTER (WHERE prestiges_t3 > 0)::text AS omega_players,
    COUNT(*) FILTER (WHERE all_time_rp >= 10::numeric ^ 1000)::text AS capped_players
  FROM player_metrics
`

const STANDING_SQL = `
  ${PLAYER_METRICS_CTE}
  SELECT
    all_time_rp::text AS all_time_rp,
    prestiges_t1,
    prestiges_t2,
    prestiges_t3
  FROM player_metrics
`

function big(raw: string): string {
  return parseBigIntSafe(raw).toString()
}

function buildDistributions(rows: StandingRow[]) {
  const eras: Record<string, number> = {
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
    '6': 0,
    '7': 0
  }
  const deepest: Record<string, number> = { none: 0, t1: 0, t2: 0, t3: 0 }

  for (const row of rows) {
    const era = String(getCurrentEra(parseBigIntSafe(row.all_time_rp)).era)
    eras[era] = (eras[era] ?? 0) + 1

    const tier =
      row.prestiges_t3 > 0
        ? 't3'
        : row.prestiges_t2 > 0
          ? 't2'
          : row.prestiges_t1 > 0
            ? 't1'
            : 'none'
    deepest[tier] += 1
  }

  return { players_by_era: eras, deepest_prestige: deepest }
}

export async function GET(request: Request) {
  const authError = authorize(request)
  if (authError) return authError

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Database offline' }, { status: 503 })
  }

  try {
    const [totalsRes, standingRes] = await Promise.all([
      pool.query<TotalsRow>(TOTALS_SQL),
      pool.query<StandingRow>(STANDING_SQL)
    ])

    const t = totalsRes.rows[0]
    const generators = parseBigIntSafe(t.generators)
    const synthesizers = parseBigIntSafe(t.synthesizers)
    const prestiges =
      parseBigIntSafe(t.prestiges_t1) +
      parseBigIntSafe(t.prestiges_t2) +
      parseBigIntSafe(t.prestiges_t3)
    const trackedSince = (t.first_created_at ?? new Date())
      .toISOString()
      .slice(0, 10)

    const payload = {
      schemaVersion: 1,
      app: 'labs',
      generatedAt: new Date().toISOString(),
      players: {
        total: Number(t.total_players),
        active24h: Number(t.active_24h),
        active7d: Number(t.active_7d),
        new24h: Number(t.new_24h),
        new7d: Number(t.new_7d)
      },
      playtime: {
        activeSeconds: big(t.playtime_seconds),
        trackedSince
      },
      metrics: {
        offline_seconds_total: big(t.offline_seconds),
        rp_all_time_sum: big(t.rp_all_time),
        rp_current_sum: big(t.rp_current),
        buildings_total: (generators + synthesizers).toString(),
        generators_total: generators.toString(),
        synthesizers_total: synthesizers.toString(),
        probes_total: big(t.probes),
        ar_total: big(t.ar),
        cf_total: big(t.cf),
        os_total: big(t.os),
        dust_total: big(t.dust),
        op_total: big(t.op_points),
        prestiges_total: prestiges.toString(),
        prestige_t1_total: big(t.prestiges_t1),
        prestige_t2_total: big(t.prestiges_t2),
        prestige_t3_total: big(t.prestiges_t3),
        tech_nodes_total: big(t.research),
        anomalies_resolved_total: big(t.anomalies),
        megaprojects_total: big(t.megaprojects),
        dyson_total: big(t.dyson_levels),
        challenge_tiers_completed_total: big(t.challenge_tiers),
        relics_owned_total: big(t.relics),
        achievements_unlocked_total: big(t.achievements),
        omega_convergence_players: big(t.omega_players),
        capped_players: big(t.capped_players)
      },
      distributions: buildDistributions(standingRes.rows)
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: { 'Cache-Control': 'no-store, no-cache' }
    })
  } catch (err) {
    console.error('[GET /api/internal/nexus-stats] error:', err)
    return NextResponse.json(
      { error: 'Failed to query stats' },
      { status: 500 }
    )
  }
}
