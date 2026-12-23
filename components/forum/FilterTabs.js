import Link from 'next/link'
import { canOpenTab } from '../../lib/forum-utils'

export default function FilterTabs({
  forumId,
  forumViews,
  newMessageCounts,
  replyInvitations = [],
}) {
  if (!forumViews || !window) return null

  const currentHash = window.location.hash.slice(1)

  return (
    <ul className="nav nav-tabs filter-tabs">
      {forumViews.map((view) => {
        if (!canOpenTab(view, replyInvitations)) return null

        const newMessageCount = newMessageCounts[view.expandedInvitations?.[0]] ?? 0

        return (
          <li
            key={view.id}
            data-id={view.id}
            className={view.id === currentHash ? 'active' : null}
          >
            <Link
              href={`?id=${forumId}#${view.id}`}
              shallow
              onClick={() => {
                window.location.hash = view.id
              }}
            >
              {view.label}
              {newMessageCount > 0 && <span className="badge">{newMessageCount}</span>}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
