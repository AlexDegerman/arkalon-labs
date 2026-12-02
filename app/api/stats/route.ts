import crypto from 'crypto'
import { NextResponse } from 'next/server'
import pool from '@/lib/db'
import { getCurrentEra } from '@/lib/eraThresholds'

export const dynamic = 'force-dynamic'

const COMPACT_UNITS: readonly [bigint, string][] = [
  [10n ** 162n, 'Tqgs'],
  [10n ** 159n, 'Dqgs'],
  [10n ** 156n, 'Uqgs'],
  [10n ** 153n, 'Qg'],
  [10n ** 150n, 'Noqg'],
  [10n ** 147n, 'Ocqg'],
  [10n ** 144n, 'Spqg'],
  [10n ** 141n, 'Sxqg'],
  [10n ** 138n, 'Qnqg'],
  [10n ** 135n, 'Qqg'],
  [10n ** 132n, 'Tqg'],
  [10n ** 129n, 'Dqg'],
  [10n ** 126n, 'Uqg'],
  [10n ** 123n, 'Qag'],
  [10n ** 120n, 'Ntg'],
  [10n ** 117n, 'Otg'],
  [10n ** 114n, 'Stg'],
  [10n ** 111n, 'Str'],
  [10n ** 108n, 'Qntr'],
  [10n ** 105n, 'Qtr'],
  [10n ** 102n, 'Ttr'],
  [10n ** 99n, 'Dtr'],
  [10n ** 96n, 'Utr'],
  [10n ** 93n, 'Trg'],
  [10n ** 90n, 'Nvg'],
  [10n ** 87n, 'Ovg'],
  [10n ** 84n, 'Spv'],
  [10n ** 81n, 'Svg'],
  [10n ** 78n, 'Qiv'],
  [10n ** 75n, 'Qvg'],
  [10n ** 72n, 'Tvg'],
  [10n ** 69n, 'Dvg'],
  [10n ** 66n, 'Uvg'],
  [10n ** 63n, 'Vg'],
  [10n ** 60n, 'Nod'],
  [10n ** 57n, 'Ocd'],
  [10n ** 54n, 'Spd'],
  [10n ** 51n, 'Sxd'],
  [10n ** 48n, 'Qid'],
  [10n ** 45n, 'Qad'],
  [10n ** 42n, 'Td'],
  [10n ** 39n, 'Dd'],
  [10n ** 36n, 'Ud'],
  [10n ** 33n, 'Dc'],
  [10n ** 30n, 'No'],
  [10n ** 27n, 'Oc'],
  [10n ** 24n, 'Sp'],
  [10n ** 21n, 'Sx'],
  [10n ** 18n, 'Qi'],
  [10n ** 15n, 'Qa'],
  [10n ** 12n, 'T'],
  [10n ** 9n, 'B'],
  [10n ** 6n, 'M'],
  [1_000n, 'K']
]

function parseBigIntSafe(raw: string | number | null | undefined): bigint {
  if (raw === null || raw === undefined) return 0n
  const cleaned = String(raw).split('.')[0].trim()
  if (!/^\d+$/.test(cleaned)) return 0n
  try {
    return BigInt(cleaned)
  } catch {
    return 0n
  }
}

function formatBigInt(value: bigint): string {
  if (value <= 0n) return '0'
  if (value < 1_000n) return value.toString()

  if (value >= 10n ** 168n) {
    const str = value.toString()
    const exp = str.length - 1
    return `${str[0]}.${str.slice(1, 3)}e${exp}`
  }

  for (const [threshold, symbol] of COMPACT_UNITS) {
    if (value >= threshold) {
      const whole = value / threshold
      if (whole >= 1_000n) {
        const str = value.toString()
        const exp = str.length - 1
        return `${str[0]}.${str.slice(1, 3)}e${exp}`
      }
      const frac = ((value % threshold) * 100n) / threshold
      return `${whole}.${frac.toString().padStart(2, '0')}${symbol}`
    }
  }

  return value.toString()
}

function formatHours(seconds: number): string {
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  return `${(seconds / 3600).toFixed(1)}h`
}

function authorize(request: Request): NextResponse | null {
  const expectedSecret = process.env.INTERNAL_SERVICE_SECRET
  if (expectedSecret) {
    const provided = request.headers.get('x-internal-secret') ?? ''
    const a = Buffer.from(provided)
    const b = Buffer.from(expectedSecret)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'INTERNAL_SERVICE_SECRET not configured' },
      { status: 503 }
    )
  }
  return null
}

const PLAYER_METRICS_CTE = `
  WITH player_metrics AS (
    SELECT
      p.id,
      COALESCE(p.short_id, LEFT(p.id::text, 8)) AS short_id,
      p.display_name,
      p.last_seen_at,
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

interface TotalsRow {
  total_players: string
  players_with_save: string
  active_24h: string
  active_7d: string
  total_current_rp: string
  total_all_time_rp: string
  total_generators: string
  total_synthesizers: string
  total_probes: string
  total_ar: string
  total_cf: string
  total_os: string
  total_dust: string
  total_op_points: string
  total_prestiges_t1: string
  total_prestiges_t2: string
  total_prestiges_t3: string
  total_anomalies: string
  total_research: string
  total_megaprojects: string
  total_dyson_levels: string
  total_challenge_tiers: string
  total_playtime_seconds: string
}

interface TopPlayerRow {
  short_id: string
  display_name: string
  current_rp: string
  all_time_rp: string
  generators_owned: string
  synthesizers_owned: string
  prestiges_t1: number
  prestiges_t2: number
  prestiges_t3: number
  ar: string
  cf: string
  os: string
  playtime_seconds: string
  research_count: number
  relics_count: number
  challenge_tiers: number
  achievements_count: number
}

function mapTopPlayer(r: TopPlayerRow) {
  const allTimeRP = parseBigIntSafe(r.all_time_rp)
  const currentRP = parseBigIntSafe(r.current_rp)
  const generators = parseBigIntSafe(r.generators_owned)
  const synthesizers = parseBigIntSafe(r.synthesizers_owned)
  const era = getCurrentEra(allTimeRP)
  return {
    shortId: r.short_id,
    displayName: r.display_name,
    era: era.era,
    eraName: era.name,
    allTimeRP: formatBigInt(allTimeRP),
    currentRP: formatBigInt(currentRP),
    generators: formatBigInt(generators),
    synthesizers: formatBigInt(synthesizers),
    buildings: formatBigInt(generators + synthesizers),
    prestiges: {
      total: r.prestiges_t1 + r.prestiges_t2 + r.prestiges_t3,
      t1: r.prestiges_t1,
      t2: r.prestiges_t2,
      t3: r.prestiges_t3
    },
    ar: formatBigInt(parseBigIntSafe(r.ar)),
    cf: formatBigInt(parseBigIntSafe(r.cf)),
    os: formatBigInt(parseBigIntSafe(r.os)),
    playtime: formatHours(Number(r.playtime_seconds ?? 0)),
    research: r.research_count,
    relics: r.relics_count,
    challengeTiers: r.challenge_tiers,
    achievements: r.achievements_count
  }
}

export async function GET(request: Request) {
  const authError = authorize(request)
  if (authError) return authError

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Database offline' }, { status: 503 })
  }

  try {
    const [
      totalsRes,
      topPointsRes,
      topBuildingsRes,
      topPrestigesRes,
      topPlaytimeRes
    ] = await Promise.all([
      pool.query<TotalsRow>(`
          ${PLAYER_METRICS_CTE}
          SELECT
            COUNT(*)::text AS total_players,
            COUNT(*) FILTER (WHERE has_save)::text AS players_with_save,
            COUNT(*) FILTER (WHERE last_seen_at >= now() - interval '24 hours')::text AS active_24h,
            COUNT(*) FILTER (WHERE last_seen_at >= now() - interval '7 days')::text AS active_7d,
            COALESCE(SUM(current_rp), 0)::text AS total_current_rp,
            COALESCE(SUM(all_time_rp), 0)::text AS total_all_time_rp,
            COALESCE(SUM(generators_owned), 0)::text AS total_generators,
            COALESCE(SUM(synthesizers_owned), 0)::text AS total_synthesizers,
            COALESCE(SUM(probes_owned), 0)::text AS total_probes,
            COALESCE(SUM(ar), 0)::text AS total_ar,
            COALESCE(SUM(cf), 0)::text AS total_cf,
            COALESCE(SUM(os), 0)::text AS total_os,
            COALESCE(SUM(dust), 0)::text AS total_dust,
            COALESCE(SUM(op_points), 0)::text AS total_op_points,
            COALESCE(SUM(prestiges_t1), 0)::text AS total_prestiges_t1,
            COALESCE(SUM(prestiges_t2), 0)::text AS total_prestiges_t2,
            COALESCE(SUM(prestiges_t3), 0)::text AS total_prestiges_t3,
            COALESCE(SUM(anomalies_resolved), 0)::text AS total_anomalies,
            COALESCE(SUM(research_count), 0)::text AS total_research,
            COALESCE(SUM(megaprojects_count), 0)::text AS total_megaprojects,
            COALESCE(SUM(dyson_level), 0)::text AS total_dyson_levels,
            COALESCE(SUM(challenge_tiers), 0)::text AS total_challenge_tiers,
            COALESCE(SUM(playtime_seconds), 0)::text AS total_playtime_seconds
          FROM player_metrics
        `),
      pool.query<TopPlayerRow>(`
          ${PLAYER_METRICS_CTE}
          SELECT * FROM player_metrics
          WHERE has_save
          ORDER BY all_time_rp DESC, current_rp DESC
          LIMIT 5
        `),
      pool.query<TopPlayerRow>(`
          ${PLAYER_METRICS_CTE}
          SELECT * FROM player_metrics
          WHERE has_save
          ORDER BY (generators_owned + synthesizers_owned) DESC, all_time_rp DESC
          LIMIT 5
        `),
      pool.query<TopPlayerRow>(`
          ${PLAYER_METRICS_CTE}
          SELECT * FROM player_metrics
          WHERE has_save
          ORDER BY (prestiges_t1 + prestiges_t2 + prestiges_t3) DESC, ar DESC
          LIMIT 5
        `),
      pool.query<TopPlayerRow>(`
          ${PLAYER_METRICS_CTE}
          SELECT * FROM player_metrics
          WHERE has_save
          ORDER BY playtime_seconds DESC
          LIMIT 5
        `)
    ])

    const t = totalsRes.rows[0]
    const totalGens = parseBigIntSafe(t.total_generators)
    const totalSynths = parseBigIntSafe(t.total_synthesizers)

    const payload = {
      generatedAt: new Date().toISOString(),
      totals: {
        players: Number(t.total_players),
        playersWithSave: Number(t.players_with_save),
        active24h: Number(t.active_24h),
        active7d: Number(t.active_7d),
        currentRP: formatBigInt(parseBigIntSafe(t.total_current_rp)),
        allTimeRP: formatBigInt(parseBigIntSafe(t.total_all_time_rp)),
        buildings: formatBigInt(totalGens + totalSynths),
        generators: formatBigInt(totalGens),
        synthesizers: formatBigInt(totalSynths),
        probes: Number(t.total_probes),
        ar: formatBigInt(parseBigIntSafe(t.total_ar)),
        cf: formatBigInt(parseBigIntSafe(t.total_cf)),
        os: formatBigInt(parseBigIntSafe(t.total_os)),
        dust: formatBigInt(parseBigIntSafe(t.total_dust)),
        operationPoints: formatBigInt(parseBigIntSafe(t.total_op_points)),
        prestiges: {
          t1: Number(t.total_prestiges_t1),
          t2: Number(t.total_prestiges_t2),
          t3: Number(t.total_prestiges_t3)
        },
        anomaliesResolved: Number(t.total_anomalies),
        researchCompleted: Number(t.total_research),
        megaprojectsBuilt: Number(t.total_megaprojects),
        dysonSwarmLevels: Number(t.total_dyson_levels),
        challengeTiers: Number(t.total_challenge_tiers),
        totalPlaytime: formatHours(Number(t.total_playtime_seconds ?? 0))
      },
      top: {
        byPoints: topPointsRes.rows.map(mapTopPlayer),
        byBuildings: topBuildingsRes.rows.map(mapTopPlayer),
        byPrestiges: topPrestigesRes.rows.map(mapTopPlayer),
        byPlaytime: topPlaytimeRes.rows.map(mapTopPlayer)
      }
    }

    const format = new URL(request.url).searchParams.get('format')
    if (format === 'text') {
      const tot = payload.totals
      const lines: string[] = [
        `=== ARKALON LABS STATS (${payload.generatedAt}) ===`,
        `Players:    ${tot.players} total (${tot.playersWithSave} saved | ${tot.active24h} 24h | ${tot.active7d} 7d)`,
        `RP:         ${tot.allTimeRP} All-Time | ${tot.currentRP} Current`,
        `Buildings:  ${tot.buildings} total (${tot.generators} Gens | ${tot.synthesizers} Synths | ${tot.probes} Probes)`,
        `Currencies: ${tot.ar} AR | ${tot.cf} CF | ${tot.os} OS | ${tot.dust} Dust | ${tot.operationPoints} OP`,
        `Prestiges:  T1=${tot.prestiges.t1} | T2=${tot.prestiges.t2} | T3=${tot.prestiges.t3}`,
        `Progress:   ${tot.researchCompleted} Tech | ${tot.anomaliesResolved} Anomalies | ${tot.megaprojectsBuilt} Megas (${tot.dysonSwarmLevels} Dyson) | ${tot.challengeTiers} Challenges`,
        `Playtime:   ${tot.totalPlaytime}`,
        '',
        '--- TOP BY ALL-TIME RP ---',
        ...payload.top.byPoints.map(
          (p, i) =>
            `${i + 1}. ${p.displayName} (${p.shortId}) | ${p.allTimeRP} RP (Cur: ${p.currentRP}) | Era ${p.era} | P: ${p.prestiges.t1}/${p.prestiges.t2}/${p.prestiges.t3}`
        ),
        '',
        '--- TOP BY BUILDINGS ---',
        ...payload.top.byBuildings.map(
          (p, i) =>
            `${i + 1}. ${p.displayName} (${p.shortId}) | ${p.buildings} total (${p.generators} Gens, ${p.synthesizers} Synths) | ${p.allTimeRP} RP`
        ),
        '',
        '--- TOP BY PRESTIGES ---',
        ...payload.top.byPrestiges.map(
          (p, i) =>
            `${i + 1}. ${p.displayName} (${p.shortId}) | ${p.prestiges.total} runs (${p.prestiges.t1}/${p.prestiges.t2}/${p.prestiges.t3}) | ${p.ar} AR, ${p.cf} CF, ${p.os} OS`
        ),
        '',
        '--- TOP BY PLAYTIME ---',
        ...payload.top.byPlaytime.map(
          (p, i) =>
            `${i + 1}. ${p.displayName} (${p.shortId}) | ${p.playtime} | ${p.research} Tech | ${p.relics} Relics | ${p.challengeTiers} Chal | ${p.achievements} Ach`
        )
      ]

      return new NextResponse(lines.join('\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store, no-cache'
        }
      })
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache'
      }
    })
  } catch (err) {
    console.error('[GET /api/stats] error:', err)
    return NextResponse.json(
      { error: 'Failed to query stats' },
      { status: 500 }
    )
  }
}
