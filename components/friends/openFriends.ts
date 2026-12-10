import { getOrCreateLabsPlayer } from '@/app/actions/getOrCreateLabsPlayer'
import { useUIStore } from '@/app/stores/uiStore'

let identityReady: Promise<void> | null = null

// Provisions the shared identity before the first open, so a first visit is never signed out
export async function openFriends(): Promise<void> {
  identityReady ??= getOrCreateLabsPlayer()
    .then(() => undefined)
    .catch(() => {
      identityReady = null
    })
  await identityReady
  useUIStore.getState().setFriendsDrawerOpen(true)
}
