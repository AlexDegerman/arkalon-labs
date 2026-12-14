import { captureServer } from '@/lib/sentinel'

export function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routePath: string; routeType: string }
) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  // Undecodable action bodies come from aborted or stale-client posts, not server faults
  if (
    context.routeType === 'action' &&
    err instanceof Error &&
    err.message === 'Invalid forward reference.'
  ) {
    return
  }
  captureServer(err, {
    component: `${context.routeType}:${context.routePath}`,
    url: request.path
  })
}
