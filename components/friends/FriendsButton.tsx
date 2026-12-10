'use client'

import { Users } from 'lucide-react'
import { useFriendsSummary } from '@alexdegerman/arkalonfriends'
import { getSummary } from '@/app/actions/friends'
import { openFriends } from '@/components/friends/openFriends'

export default function FriendsButton() {
  const { total, incomingRequests, unreadMessages } =
    useFriendsSummary(getSummary)
  const badgeLabel = total > 9 ? '9+' : String(total)
  const badgeAriaLabel = `${incomingRequests} friend requests, ${unreadMessages} unread messages`

  return (
    <button
      type="button"
      onClick={() => void openFriends()}
      title="Friends"
      aria-label="Friends"
      aria-haspopup="dialog"
      className="relative flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg border border-(--border-default) bg-bg-elevated text-text-muted hover:text-text-primary hover:border-(--border-accent) transition-colors cursor-pointer"
    >
      <Users size={15} />
      {total > 0 && (
        <span
          role="img"
          aria-label={badgeAriaLabel}
          className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-1 rounded-full flex items-center justify-center text-[9px] font-black leading-none bg-status-fail text-text-inverted"
        >
          {badgeLabel}
        </span>
      )}
    </button>
  )
}
