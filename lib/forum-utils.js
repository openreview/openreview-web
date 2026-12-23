import escapeRegExp from 'lodash/escapeRegExp'
import get from 'lodash/get'
import isEmpty from 'lodash/isEmpty'
import truncate from 'lodash/truncate'
import uniqBy from 'lodash/uniqBy'
import { buildNoteSearchText } from './edge-utils'
import { prettyId, buildNoteTitle } from './utils'

/**
 * Convert a flat list of tags into a list of tags where each item in the list is
 * a tuple consisting of the tag value and a list of tags with that value.
 *
 * For example: [ [value1, [tag1, tag2]], [value2, [tag3, tag4]] ]
 *
 * @param {array} tags - list of tags
 * @returns {array} list of tags grouped by value
 */
export function groupTagsByValue(tags) {
  if (!tags) return []

  const sortedTags = tags.sort((a, b) => a.cdate - b.cdate)
  const groupedTags = []
  for (let i = 0; i < sortedTags.length; i += 1) {
    const tag = sortedTags[i]

    if (tag.label && !tag.ddate) {
      const existingIndex = groupedTags.findIndex((t) => t[0] === tag.label)
      const tagInfo = {
        id: tag.id,
        signature: tag.signature,
        cdate: tag.cdate,
      }
      if (existingIndex > -1) {
        groupedTags[existingIndex][1].push(tagInfo)
      } else {
        groupedTags.push([tag.label, [tagInfo]])
      }
    }
  }
  return groupedTags
}

/**
 * Add a tag object to the list of note reactions. Returns a new list of reactions
 * with the format: [ [value1, [tag1, tag2]], [value2, [tag3, tag4]] ]
 *
 * @param {array} reactions - list of tags
 * @param {object} tag - tag object from API
 * @returns {array} list of tags grouped by value
 */
export function addTagToReactionsList(reactions, tag) {
  const newReactions = []
  const newTagInfo = tag.ddate
    ? null
    : { id: tag.id, signature: tag.signature, cdate: tag.cdate }
  let reactionExists = false

  reactions.forEach((tuple) => {
    if (tuple[0] !== tag.label) {
      newReactions.push(tuple)
    } else {
      if (tag.ddate) {
        const filteredList = tuple[1].filter((t) => t.id !== tag.id)
        if (filteredList.length > 0) {
          newReactions.push([tuple[0], filteredList])
        }
      } else if (tuple[1].find((t) => t.id === tag.id)) {
        newReactions.push(tuple)
      } else {
        newReactions.push([tuple[0], tuple[1].concat(newTagInfo)])
      }
      reactionExists = true
    }
  })
  if (!reactionExists && !tag.ddate) {
    newReactions.push([tag.label, [newTagInfo]])
  }
  return newReactions
}

/**
 * Categorize invitations for a given note
 *
 * @param {array} invitations
 * @param {object} note
 * @param {string} forumId
 * @returns array
 */
export function getNoteInvitations(invitations, note) {
  let deleteInvitation = null
  let editInvitations = []
  if (note.details?.writable) {
    editInvitations = invitations.filter((p) => {
      const invNoteId = p.edit?.note?.id
      const appliesToNote =
        invNoteId === note.id ||
        note.invitations.includes(invNoteId?.param?.withInvitation) ||
        (note.content?.venueid?.value &&
          note.content.venueid.value === invNoteId?.param?.withVenueid)
      const invitationExpired = p.expdate && p.expdate < Date.now()
      return appliesToNote && (!invitationExpired || p.details?.writable)
    })
    deleteInvitation = editInvitations.find((p) => p.edit?.note?.ddate)

    // pure delete invitations should not be included as an edit invitation
    if (!deleteInvitation?.edit?.note?.content) {
      editInvitations = editInvitations.filter((p) => p.id !== deleteInvitation?.id)
    }
  }

  const replyInvitations = invitations.filter((p) => {
    const replyTo = p.edit?.note?.replyto
    const invitationExpired = p.expdate && p.expdate < Date.now()
    return (
      p.details.repliesAvailable &&
      (!invitationExpired || p.details?.writable) &&
      replyTo &&
      (replyTo === note.id ||
        replyTo.param?.withForum === note.forum ||
        (replyTo.param?.withInvitation &&
          note.invitations.includes(replyTo.param?.withInvitation)))
    )
  })

  const tagInvitations = invitations.filter((p) => {
    const invitationExpired = p.expdate && p.expdate < Date.now()
    return (
      !invitationExpired &&
      (p.tag?.note?.id === note.id || p.tag?.note?.param?.withForum === note.forum)
    )
  })

  return { editInvitations, replyInvitations, deleteInvitation, tagInvitations }
}

/**
 * Format note object from API into a forum-ready object
 *
 * @param {object} note
 * @returns object
 */
export function formatNote(note, invitations) {
  const { editInvitations, deleteInvitation, replyInvitations, tagInvitations } =
    getNoteInvitations(invitations, note)

  // note.details.invitation can sometimes be missing or contain an empty object
  let replyInvitation
  if (!isEmpty(note.details?.originalInvitation)) {
    replyInvitation = note.details?.originalInvitation
  } else if (!isEmpty(note.details?.invitation)) {
    replyInvitation = note.details?.invitation
  } else {
    replyInvitation = null
  }

  const groupedTags = note.reactions
    ? note.reactions
    : groupTagsByValue(
        note.details?.tags?.filter((t) => t.invitation.endsWith('/Chat_Reaction'))
      )

  return {
    id: note.id,
    externalIds: note.externalIds,
    forum: note.forum,
    invitations: note.invitations,
    cdate: note.cdate,
    tcdate: note.tcdate,
    mdate: note.mdate,
    tmdate: note.tmdate,
    ddate: note.ddate,
    pdate: note.pdate,
    odate: note.odate,
    replyto: note.replyto || note.forum,
    content: note.content || {},
    ...(typeof note.number === 'number' ? { number: note.number } : {}),
    signatures: note.signatures,
    readers: note.readers,
    license: note.license,
    sortedReaders: [...(note.readers ?? [])].sort(),
    searchText: buildNoteSearchText(note, true),
    generatedTitle: buildNoteTitle(note.invitations[0], note.signatures),
    reactions: groupedTags,
    details: {
      ...note.details,
      invitation: replyInvitation,
      tags: null,
    },
    editInvitations,
    deleteInvitation,
    replyInvitations,
    tagInvitations,
  }
}

/**
 * Get note content values
 *
 * @param {object} content
 * @param {string} apiVersion
 * @returns object
 */
export function getNoteContentValues(content, apiVersion) {
  if (apiVersion === 1) return content || {}
  return Object.keys(content ?? {}).reduce((acc, key) => {
    const val = content[key].value
    acc[key] = val
    return acc
  }, {})
}

/**
 * Convert filter query string into object representing all the active filters
 *
 * @param {string} filterQuery - filter query parameter
 * @param {string} searchQuery - search query parameter
 * @returns object
 */
export function parseFilterQuery(filterQuery, searchQuery) {
  const filterObj = (filterQuery || '').split(' ').reduce((map, token) => {
    const [field, val] = token.split(':')
    if (val) {
      const mapKey = field.startsWith('-')
        ? `excluded${field.slice(1, 2).toUpperCase()}${field.slice(2)}`
        : field
      map[mapKey] = val.split(',')
    }
    return map
  }, {})

  if (searchQuery) {
    filterObj.keywords = [searchQuery.toLowerCase()]
  }

  return filterObj
}

/**
 * Convert filter query string into object representing all the active filters
 *
 * @param {string} filterQuery - filter query from replyForumViews field
 * @param {object} replyNote - note object replying to invitation
 * @returns string
 */
export function replaceFilterWildcards(filterQuery, replyNote) {
  if (!filterQuery) return ''

  return filterQuery.replace(/\${note\.([\w.]+)}/g, (match, field) =>
    get(replyNote, field, '')
  )
}

/**
 * Check if a group or invitation id matches a forum filter value, which is a regex when it
 * contains .*
 *
 * @param {string} groupId - filter value
 * @param {string} replyGroup - group or invitation id of a reply
 * @returns boolean
 */
export function checkGroupMatch(groupId, replyGroup) {
  if (groupId.includes('.*')) {
    return new RegExp(groupId).test(replyGroup)
  }
  return groupId === replyGroup
}

export function checkSignaturesMatch(selectedSignatures, replySignature) {
  return selectedSignatures.some((sig) => checkGroupMatch(sig, replySignature))
}

export function checkReadersMatch(selectedReaders, replyReaders) {
  return selectedReaders.every((reader) =>
    replyReaders.some((replyReader) => checkGroupMatch(reader, replyReader))
  )
}

// This function is also used for matching invitations
export function checkExReadersMatch(selectedReaders, replyReaders) {
  return selectedReaders.some((reader) =>
    replyReaders.some((replyReader) => checkGroupMatch(reader, replyReader))
  )
}

/**
 * Check if a reply matches forum filters, e.g. the filters of a tab or the ones selected in the filter form
 *
 * @param {object} note - reply note with its searchText
 * @param {object} filters - invitations, excludedInvitations, signatures, keywords, readers and excludedReaders, each optional
 * @returns boolean
 */
export function checkFiltersMatch(note, filters) {
  const keywordRegex = filters.keywords
    ? new RegExp(`\\b${escapeRegExp(filters.keywords[0])}`, 'mi')
    : null
  return (
    (!filters.invitations || checkExReadersMatch(filters.invitations, note.invitations)) &&
    (!filters.excludedInvitations ||
      !checkExReadersMatch(filters.excludedInvitations, note.invitations)) &&
    (!filters.signatures || checkSignaturesMatch(filters.signatures, note.signatures[0])) &&
    (!keywordRegex || keywordRegex.test(note.searchText)) &&
    (!filters.readers || checkReadersMatch(filters.readers, note.readers)) &&
    (!filters.excludedReaders || !checkExReadersMatch(filters.excludedReaders, note.readers))
  )
}

/**
 * Get the readers of the latest reply posted with an invitation, e.g. to show who reads a chat
 * that the user can read but not post to
 *
 * @param {object[]} replyNotes - replies the user can read
 * @param {string} invitationId - invitation of the replies
 * @returns string[]
 */
export function getLatestReplyReaders(replyNotes, invitationId) {
  const replies = replyNotes.filter((note) =>
    note.invitations?.some((noteInvitationId) =>
      checkGroupMatch(invitationId, noteInvitationId)
    )
  )
  if (replies.length === 0) return null

  return replies.reduce((latest, note) => (note.cdate > latest.cdate ? note : latest)).readers
}

function replaceFilterInvitations(filterQuery, invitationId) {
  const otherFilters = (filterQuery || '')
    .split(' ')
    .filter((token) => token && !token.startsWith('invitations:'))
  return [`invitations:${invitationId}`, ...otherFilters].join(' ')
}

/**
 * Get the part of an invitation id that names its tab: the segments matched by the wildcard segments of the
 * primary invitation, e.g. Reviewer_ABC for a Reviewer_.* group or Chat_A for a Chat_.* invitation name,
 * or the full invitation id when its other segments differ from the primary invitation. It only depends
 * on the invitation, so a tab keeps its id, and its url hash keeps working, when other chats are found.
 *
 * @param {string} primaryInvitationId - first item of the expandedInvitations of the forum view
 * @param {string} invitationId - invitation matching the primary invitation
 * @returns string
 */
function getExpandedTabKey(primaryInvitationId, invitationId) {
  const patternSegments = primaryInvitationId.split('/')
  const segments = invitationId.split('/')
  if (segments.length !== patternSegments.length) return invitationId

  const wildcardSegments = []
  for (let i = 0; i < segments.length; i += 1) {
    if (patternSegments[i].includes('.*')) {
      wildcardSegments.push(segments[i])
    } else if (patternSegments[i] !== segments[i]) {
      return invitationId
    }
  }
  return wildcardSegments.length > 0 ? wildcardSegments.join('/') : invitationId
}

/**
 * Split each forum view with tabPerInvitation into one tab per invitation matching its primary invitation,
 * the first item of expandedInvitations: the invitations the user can post to and the invitations of the
 * replies the user can read. For example the area chair of a submission gets one tab per reviewer chat they
 * can read. A user who can post to a single matching invitation and read no other keeps the view as it is.
 *
 * @param {object[]} forumViews - forum views with their wildcards replaced
 * @param {object[]} replyInvitations - invitations the user can post replies with
 * @param {object[]} replyNotes - replies the user can read
 * @returns object[]
 */
export function expandForumViews(forumViews, replyInvitations = [], replyNotes = []) {
  if (!forumViews) return null

  return forumViews.flatMap((view) => {
    const primaryInvitationId = view.expandedInvitations?.[0]
    if (!view.tabPerInvitation || !primaryInvitationId) return [view]

    const postableIds = (replyInvitations ?? [])
      .map((invitation) => invitation.id)
      .filter((invitationId) => checkGroupMatch(primaryInvitationId, invitationId))
    const readableIds = replyNotes
      .map((note) => note.invitations?.[0])
      .filter(
        (invitationId) => invitationId && checkGroupMatch(primaryInvitationId, invitationId)
      )
    const invitationIds = [...new Set([...postableIds, ...readableIds])].sort()

    const getTabId = (tabKey) => `${view.id}-${encodeURIComponent(tabKey)}`

    // The view kept as it is can also be found by the id its chat has in a split view, e.g. in a link
    // shared from the read-only tab of an area chair with the reviewer who owns the chat
    if (invitationIds.length === 1 && postableIds.length === 1) {
      return [
        { ...view, aliasId: getTabId(getExpandedTabKey(primaryInvitationId, postableIds[0])) },
      ]
    }

    return invitationIds.map((invitationId) => {
      const tabKey = getExpandedTabKey(primaryInvitationId, invitationId)
      return {
        ...view,
        id: getTabId(tabKey),
        label: `${view.label} (${prettyId(tabKey, tabKey === invitationId)})`,
        filter: replaceFilterInvitations(view.filter, invitationId),
        expandedInvitations: [invitationId, ...view.expandedInvitations.slice(1)],
        readOnly: !postableIds.includes(invitationId),
        sourceViewId: view.id,
      }
    })
  })
}

/**
 * Find the tab that replaced a forum view split by expandForumViews, e.g. when the url hash of an open
 * page or a bookmark still has the id of a view that showed a single chat until another chat became
 * readable. The view is only kept as it is for a user who can post to a single invitation, so its
 * conversation is the tab the user can post to.
 *
 * @param {object[]} forumViews - forum views returned by expandForumViews
 * @param {string} viewId - id of the original forum view
 * @returns object|null
 */
export function findExpandedForumView(forumViews, viewId) {
  const tabs = (forumViews ?? []).filter((view) => view.sourceViewId === viewId)
  return tabs.find((tab) => !tab.readOnly) ?? tabs[0] ?? null
}

/**
 * Find the forum view of a url hash by its id, by the id its chat has in a split view (aliasId), or by
 * the id of the view it was split from (see findExpandedForumView), since the hash can come from a link
 * shared by another user or from before more chats were found
 *
 * @param {object[]} forumViews - forum views returned by expandForumViews
 * @param {string} tabId - id in the url hash
 * @returns object|null
 */
export function findForumView(forumViews, tabId) {
  if (!forumViews || !tabId) return null
  return (
    forumViews.find((view) => view.id === tabId) ??
    forumViews.find((view) => view.aliasId === tabId) ??
    findExpandedForumView(forumViews, tabId)
  )
}

/**
 * Check if the user can open the tab of a forum view. Unless the view is read-only, the user must have
 * permission to post to the primary invitation, which by convention is the first item of expandedInvitations
 *
 * @param {object} view - forum view returned by expandForumViews
 * @param {object[]} replyInvitations - invitations the user can post replies with
 * @returns boolean
 */
export function canOpenTab(view, replyInvitations) {
  const primaryInvitationId = view.expandedInvitations?.[0]
  if (!primaryInvitationId || view.readOnly) return true

  const primaryInvitation = replyInvitations?.find((invitation) =>
    checkGroupMatch(primaryInvitationId, invitation.id)
  )
  if (!primaryInvitation) return false
  return !(primaryInvitation.expdate && primaryInvitation.expdate < Date.now())
}

/**
 * Convert selected filter object into string representation that can be url encoded
 *
 * @param {object} replyNote - note object replying to invitation
 * @returns string
 */
export function stringifyFilters(filterObj) {
  return Object.entries(filterObj)
    .map(([key, val]) => {
      if (!val) return null
      return `${key === 'excludedReaders' ? '-readers' : key}:${val.join(',')}`
    })
    .filter(Boolean)
    .join(' ')
}

/**
 * Get unique styles for a given invitation name. Uses a basic hash function to
 * generate colors if not one of the common names.
 *
 * @param {string} formattedId - the user-readable version of the invitation id
 * @returns object
 */
export function getInvitationColors(formattedId) {
  const styleMap = {
    Comment: { backgroundColor: '#bfb', color: '#2c3a4a' },
    'Official Comment': { backgroundColor: '#bbf', color: '#2c3a4a' },
    'Public Comment': { backgroundColor: '#bfb', color: '#2c3a4a' }, // Same as Comment
    Review: { backgroundColor: '#fbb', color: '#2c3a4a' },
    'Meta Review': { backgroundColor: '#fbf', color: '#2c3a4a' },
    'Official Review': { backgroundColor: '#fbb', color: '#2c3a4a' }, // Same as Review
    Decision: { backgroundColor: '#bff', color: '#2c3a4a' },
  }
  if (styleMap[formattedId]) {
    return styleMap[formattedId]
  }

  let sum = 0
  for (let i = 0; i < formattedId.length; i += 1) {
    sum += formattedId.charCodeAt(i)
  }

  const additionalColors = [
    '#8cf',
    '#8fc',
    '#8ff',
    '#8cc',
    '#fc8',
    '#f8c',
    '#cf8',
    '#c8f',
    '#cc8',
    '#ccf',
  ]
  const selectedColor = additionalColors[sum % additionalColors.length]
  return { backgroundColor: selectedColor, color: '#2c3a4a' }
}

export function getSignatureColors(groupId) {
  let sum = 0
  for (let i = 0; i < groupId.length; i += 1) {
    sum += groupId.charCodeAt(i)
  }

  const colorOptions = [
    '#dd3333',
    '#aa8033',
    '#aaaa33',
    '#80aa33',
    '#33aa33',
    '#33aa80',
    '#33aaaa',
    '#3380aa',
    '#3333aa',
    '#8033aa',
    '#aa33aa',
    '#aa3380',
  ]
  return colorOptions[sum % colorOptions.length]
}

/**
 * Return the first 100 characters of chat note content stripping out all
 * non-alphanumeric characters
 *
 * @param {string} replyContent - content of chat message
 * @returns {string} snippet
 */
export function getReplySnippet(replyContent) {
  if (!replyContent) return ''

  return truncate(replyContent.replace(/[^a-zA-Z0-9\s]/g, ' '), {
    length: 100,
    omission: '...',
    separator: ' ',
  })
}

/**
 * Get the unique (by domain and country/region) institutions of a note's authors
 *
 * @param {array} authorsValue - array of author objects with an institutions field
 * @returns {array} unique institution objects with a domain
 */
export function getUniqueInstitutions(authorsValue) {
  return uniqBy(
    (authorsValue ?? [])
      .map((p) => p?.institutions)
      .flat()
      .filter((p) => p?.domain),
    (p) => `${p.domain}|${p.country ?? ''}`
  )
}

/**
 * Get all the properties of a license based on it's short name
 *
 * @param {string} licenseName - short name of license
 * @returns {(Object|null)} license info including full name and url
 */
export default function getLicenseInfo(licenseName) {
  const licenseData = {
    'CC BY 4.0': {
      fullName: 'Creative Commons Attribution 4.0 International',
      url: 'https://creativecommons.org/licenses/by/4.0/',
    },
    'CC BY-SA 4.0': {
      fullName: 'Creative Commons Attribution-ShareAlike 4.0 International',
      url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    'CC BY-NC 4.0': {
      fullName: 'Creative Commons Attribution-NonCommercial 4.0 International',
      url: 'https://creativecommons.org/licenses/by-nc/4.0/',
    },
    'CC BY-ND 4.0': {
      fullName: 'Creative Commons Attribution-NoDerivs 4.0 International',
      url: 'https://creativecommons.org/licenses/by-nd/4.0/',
    },
    'CC BY-NC-SA 4.0': {
      fullName: 'Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International',
      url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    },
    'CC BY-NC-ND 4.0': {
      fullName: 'Creative Commons Attribution-NonCommercial-NoDerivs 4.0 International',
      url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
    },
    'CC0 1.0': {
      fullName: 'CC0 1.0 Universal Public Domain Dedication',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
    },
    'WM2024 Conference': {
      fullName: 'WM2024 Conference',
      url: 'https://www.xcdsystem.com/wmsym/2024/license.cfm',
    },
  }

  if (!licenseName) return null
  return licenseData[licenseName] ?? null
}
