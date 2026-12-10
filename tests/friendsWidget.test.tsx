import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useUIStore } from '@/app/stores/uiStore'

let summaryState = {
  total: 0,
  incomingRequests: 0,
  unreadMessages: 0
}

vi.mock('@alexdegerman/arkalonfriends', () => ({
  useFriendsSummary: vi.fn(() => summaryState),
  usePresenceHeartbeat: vi.fn(),
  FriendsDrawer: ({
    app,
    open,
    onClose
  }: {
    app: string
    open: boolean
    onClose: () => void
  }) => (
    <div data-testid="friends-drawer" data-app={app} data-open={String(open)}>
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  )
}))

vi.mock('@/app/actions/friends', () => ({
  getSummary: vi.fn(),
  reportPresence: vi.fn()
}))

vi.mock('@/app/actions/getOrCreateLabsPlayer', () => ({
  getOrCreateLabsPlayer: vi.fn().mockResolvedValue({
    coreId: '11111111-1111-4111-8111-111111111111',
    displayName: 'Director'
  })
}))

import FriendsButton from '@/components/friends/FriendsButton'
import FriendsBridge from '@/components/friends/FriendsBridge'

describe('friends widget', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    summaryState = { total: 0, incomingRequests: 0, unreadMessages: 0 }
    useUIStore.setState({ friendsDrawerOpen: false })
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('shows the pip when total is above 0 and hides it at 0', () => {
    act(() => {
      root.render(<FriendsButton />)
    })
    expect(container.querySelector('[role="img"]')).toBeNull()

    summaryState = { total: 3, incomingRequests: 2, unreadMessages: 1 }
    act(() => {
      root.render(<FriendsButton />)
    })
    const pip = container.querySelector('[role="img"]')
    expect(pip).not.toBeNull()
    expect(pip?.textContent).toBe('3')
  })

  it('opens the drawer on click and closes it via onClose', async () => {
    act(() => {
      root.render(
        <>
          <FriendsButton />
          <FriendsBridge />
        </>
      )
    })

    const drawer = () =>
      container.querySelector('[data-testid="friends-drawer"]')
    expect(drawer()?.getAttribute('data-open')).toBe('false')

    const button = container.querySelector(
      'button[aria-label="Friends"]'
    ) as HTMLButtonElement
    await act(async () => {
      button.click()
      await Promise.resolve()
    })
    expect(drawer()?.getAttribute('data-open')).toBe('true')

    const closeBtn = drawer()?.querySelector('button') as HTMLButtonElement
    act(() => {
      closeBtn.click()
    })
    expect(drawer()?.getAttribute('data-open')).toBe('false')
  })

  it('passes the labs slug as app to FriendsDrawer', () => {
    act(() => {
      root.render(<FriendsBridge />)
    })
    const drawer = container.querySelector('[data-testid="friends-drawer"]')
    expect(drawer?.getAttribute('data-app')).toBe('labs')
  })
})
