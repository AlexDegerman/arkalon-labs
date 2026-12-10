'use client'

import {
  FriendsDrawer,
  useFriendsSummary,
  usePresenceHeartbeat
} from '@alexdegerman/arkalonfriends'
import * as friends from '@/app/actions/friends'
import { useUIStore } from '@/app/stores/uiStore'

// Keeps one shared heartbeat and summary poller alive
// and hosts the friends drawer
export default function FriendsBridge() {
  usePresenceHeartbeat(friends.reportPresence)
  useFriendsSummary(friends.getSummary)
  const open = useUIStore((s) => s.friendsDrawerOpen)
  const setFriendsDrawerOpen = useUIStore((s) => s.setFriendsDrawerOpen)

  return (
    <FriendsDrawer
      {...friends}
      app="labs"
      open={open}
      onClose={() => setFriendsDrawerOpen(false)}
    />
  )
}
