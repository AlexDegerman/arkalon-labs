import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'

const { mockResolveCoreId, cookieJar, mockCookies } = vi.hoisted(() => {
  process.env.INTERNAL_NETWORK_URL = 'http://hub.test'
  process.env.INTERNAL_SERVICE_SECRET = 'test-secret'

  const jar = new Map<string, string>()
  const store = {
    get: vi.fn((name: string) =>
      jar.has(name) ? { name, value: jar.get(name) } : undefined
    ),
    set: vi.fn((name: string, value: string) => {
      jar.set(name, value)
    })
  }

  return {
    mockResolveCoreId: vi.fn<() => Promise<string | null>>(),
    cookieJar: jar,
    mockCookies: vi.fn(async () => store)
  }
})

vi.mock('@/lib/friendsSession', () => ({
  resolveCoreId: mockResolveCoreId
}))

vi.mock('next/headers', () => ({
  cookies: mockCookies
}))

import * as friendsActions from '@/app/actions/friends'

const CALLER_ID = '11111111-1111-4111-8111-111111111111'
const OTHER_ID = '22222222-2222-4222-8222-222222222222'

const EXPECTED_EXPORTS = [
  'blockUser',
  'cancelRequest',
  'getBlocked',
  'getFriends',
  'getMessages',
  'getPending',
  'getSummary',
  'markRead',
  'removeFriend',
  'reportPresence',
  'reportUser',
  'respondToRequest',
  'sendMessage',
  'sendRequest',
  'setNote',
  'unblockUser'
]

describe('friends actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('exports exactly the 16 action functions', () => {
    expect(Object.keys(friendsActions).sort()).toEqual(EXPECTED_EXPORTS)
    for (const key of EXPECTED_EXPORTS) {
      expect(typeof (friendsActions as Record<string, unknown>)[key]).toBe(
        'function'
      )
    }
  })

  it('handles signed-out calls without calling fetch', async () => {
    mockResolveCoreId.mockResolvedValue(null)

    await expect(friendsActions.getFriends()).resolves.toEqual({
      friends: [],
      meta: { count: 0, limit: 0 }
    })
    await expect(friendsActions.removeFriend(OTHER_ID)).resolves.toEqual({
      success: false,
      error: 'Not signed in.'
    })
    await expect(friendsActions.reportPresence(true)).resolves.toBeUndefined()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('posts removeFriend with secret header and session coreId', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: true })
    } as Response)

    const result = await friendsActions.removeFriend(OTHER_ID)
    expect(result).toEqual({ success: true })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://hub.test/api/friends/remove')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>)['x-internal-secret']).toBe(
      'test-secret'
    )
    expect(JSON.parse(init.body as string)).toEqual({
      otherCoreId: OTHER_ID,
      coreId: CALLER_ID
    })
  })

  it('sends the labs slug in reportPresence and reportUser', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true })
    } as Response)

    await friendsActions.reportPresence(true)
    const presenceBody = JSON.parse(
      (fetchMock.mock.calls[0][1] as RequestInit).body as string
    )
    expect(presenceBody).toMatchObject({ app: 'labs', coreId: CALLER_ID })

    await friendsActions.reportUser(OTHER_ID, 'spam', 'test details')
    const reportBody = JSON.parse(
      (fetchMock.mock.calls[1][1] as RequestInit).body as string
    )
    expect(reportBody).toMatchObject({ source: 'labs', coreId: CALLER_ID })
  })

  it('handles fetch rejection for mutations and getters', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    const fetchMock = vi.mocked(fetch)

    fetchMock.mockRejectedValueOnce(new Error('network down'))
    await expect(friendsActions.sendRequest('Player')).resolves.toEqual({
      success: false,
      error: 'Could not reach the network. Try again.'
    })

    fetchMock.mockRejectedValueOnce(new Error('network down'))
    await expect(friendsActions.getFriends()).rejects.toThrow()
  })

  it('returns a hub 200 error response unchanged', async () => {
    mockResolveCoreId.mockResolvedValue(CALLER_ID)
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ success: false, error: 'Already friends' })
    } as Response)

    await expect(friendsActions.sendRequest('Player')).resolves.toEqual({
      success: false,
      error: 'Already friends'
    })
  })
})

describe('resolveCoreId', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    cookieJar.clear()
    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('INTERNAL_NETWORK_URL', 'http://hub.test')
    vi.stubEnv('INTERNAL_SERVICE_SECRET', 'test-secret')
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('returns null when cookies are missing, invalid, or hub rejects validity', async () => {
    const { resolveCoreId } = await vi.importActual<
      typeof import('@/lib/friendsSession')
    >('@/lib/friendsSession')

    await expect(resolveCoreId()).resolves.toBeNull()

    cookieJar.set('arkalon_core_id', 'not-a-uuid')
    cookieJar.set('arkalon_session', 'token-invalid-uuid')
    await expect(resolveCoreId()).resolves.toBeNull()

    cookieJar.set('arkalon_core_id', CALLER_ID)
    cookieJar.set('arkalon_session', 'token-invalid-hub')
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ valid: false })
    } as Response)
    await expect(resolveCoreId()).resolves.toBeNull()

    cookieJar.set('arkalon_session', 'token-throws')
    mockCookies.mockRejectedValueOnce(new Error('no cookies'))
    await expect(resolveCoreId()).rejects.toThrow('no cookies')
  })

  it('returns coreId when valid and accepts no arguments', async () => {
    const { resolveCoreId } = await vi.importActual<
      typeof import('@/lib/friendsSession')
    >('@/lib/friendsSession')

    expect(resolveCoreId.length).toBe(0)

    cookieJar.set('arkalon_core_id', CALLER_ID)
    cookieJar.set('arkalon_session', 'token-valid')
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ valid: true })
    } as Response)

    await expect(resolveCoreId()).resolves.toBe(CALLER_ID)
  })
})
