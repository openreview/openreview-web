'use client'

import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import debounce from 'lodash/debounce'
import groupBy from 'lodash/groupBy'
import isEmpty from 'lodash/isEmpty'
import truncate from 'lodash/truncate'
import { useRouter } from 'next/navigation'
import List from 'rc-virtual-list'
import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'
import useLocalStorage from '../../hooks/useLocalStorage'
import useSocket from '../../hooks/useSocket'
import useUser from '../../hooks/useUser'
import api from '../../lib/api-client'
import {
  formatNote,
  addTagToReactionsList,
  parseFilterQuery,
  replaceFilterWildcards,
  canOpenTab,
  checkExReadersMatch,
  checkFiltersMatch,
  checkGroupMatch,
  expandForumViews,
  findForumView,
  getLatestReplyReaders,
} from '../../lib/forum-utils'
import { prettyId, prettyInvitationId, stringToObject } from '../../lib/utils'
import Icon from '../Icon'
import LoadingSpinner from '../LoadingSpinner'
import NoteEditor from '../NoteEditor'
import MarkdownContent from '../webfield/MarkdownContent'
import ChatEditorForm from './ChatEditorForm'
import ChatFilterForm from './ChatFilterForm'
import ChatReadOnlyNotice from './ChatReadOnlyNotice'
import ChatReply from './ChatReply'
import ConfirmDeleteModal from './ConfirmDeleteModal'
import FilterForm from './FilterForm'
import FilterTabs from './FilterTabs'
import ForumNote from './ForumNote'
import ForumReply from './ForumReply'
import ForumReplyContext from './ForumReplyContext'

dayjs.extend(relativeTime)

const scrollToElement = (selector) => {
  const el = document.querySelector(selector)
  if (!el) return

  const navBarHeight = 63
  const y = el.getBoundingClientRect().top + window.scrollY - navBarHeight
  window.scrollTo({ top: y, behavior: 'smooth' })
}

const scrollToChatNote = (selectedNoteId) => {
  const listElem = document.querySelector('#forum-replies .rc-virtual-list-holder')
  const messageElem = document.querySelector(`[data-id="${CSS.escape(selectedNoteId)}"]`)
  if (!listElem || !messageElem) return false

  listElem.scrollTop = messageElem.offsetTop - 6
  return true
}

export default function Forum({
  forumNote,
  selectedNoteId,
  selectedInvitationId,
  prefilledValues,
  query,
  editInvitationIdToHide,
  officialInstitutions,
}) {
  const { user, isRefreshing } = useUser()
  const [parentNote, setParentNote] = useState(forumNote)
  const [replyNoteMap, setReplyNoteMap] = useState(null)
  const [parentMap, setParentMap] = useState(null)
  const [displayOptionsMap, setDisplayOptionsMap] = useState(null)
  const [orderedReplies, setOrderedReplies] = useState(null)
  const [allInvitations, setAllInvitations] = useState(null)
  const [signature, setSignature] = useState(null)
  const [expandedInvitations, setExpandedInvitations] = useState(null)
  const [nesting, setNesting] = useState(2)
  const [layout, setLayout] = useState('default')
  const [sort, setSort] = useState('date-desc')
  const [defaultCollapseLevel, setDefaultCollapseLevel] = useState(2)
  const [filterOptions, setFilterOptions] = useState(null)
  const [selectedFilters, setSelectedFilters] = useState({
    invitations: null,
    signatures: null,
    keywords: null,
    readers: null,
    excludedReaders: null,
  })
  const [defaultFilters, setDefaultFilters] = useState(null)
  const [tabMessage, setTabMessage] = useState(null)
  const [activeInvitation, setActiveInvitation] = useState(null)
  const [newMessageCounts, setNewMessageCounts] = useState({})
  const [maxLength, setMaxLength] = useState(200)
  const [confirmDeleteModalData, setConfirmDeleteModalData] = useState(null)
  const [scrolled, setScrolled] = useState(false)
  const [enableLiveUpdate, setEnableLiveUpdate] = useState(false)
  const [latestMdate, setLatestMdate] = useState(null)
  const [chatReplyNote, setChatReplyNote] = useState(null)
  const [notificationPermissions, setNotificationPermissions] = useState('loading')
  const [showNotifications, setShowNotifications] = useLocalStorage(
    `forum-notifications-${forumNote.id}`,
    false
  )
  const invitationMapRef = useRef(null)
  const appliedTabIdRef = useRef(null)
  const signaturesMapRef = useRef(null)
  const replyNoteCount = useRef(0)
  const numRepliesVisible = useRef(0)
  const cutoffIndex = useRef(0)
  const attachedToBottom = useRef(false)
  const router = useRouter()

  const { id, details } = parentNote
  const repliesLoaded = replyNoteMap && displayOptionsMap && orderedReplies
  const domain = !parentNote.domain?.startsWith(process.env.SUPER_USER)
    ? parentNote.domain
    : undefined

  const events = useSocket(
    repliesLoaded && enableLiveUpdate ? 'forum' : undefined,
    ['edit-upserted'],
    {
      id: forumNote.id,
    }
  )
  // Process forum views config
  let replyForumViews = null
  if (details.invitation?.replyForumViews) {
    replyForumViews = details.invitation.replyForumViews.map((view) => ({
      ...view,
      filter: view.filter ? replaceFilterWildcards(view.filter, parentNote) : null,
      expandedInvitations: view.expandedInvitations
        ? view.expandedInvitations.map((invId) => replaceFilterWildcards(invId, parentNote))
        : null,
    }))
  }
  const forumViews = expandForumViews(
    replyForumViews,
    parentNote.replyInvitations,
    replyNoteMap ? Object.values(replyNoteMap) : []
  )
  const forumViewIds = forumViews?.map((view) => view.id).join(',')

  const numRepliesHidden = useMemo(() => {
    if (!displayOptionsMap) return 0
    return Object.values(displayOptionsMap).reduce(
      (count, opt) => count + (opt.hidden ? 1 : 0),
      0
    )
  }, [displayOptionsMap])

  // API helper functions
  const getInvitationsByReplyForum = (forumId, includeTags) => {
    if (!forumId) return Promise.resolve([])

    const extraParams = includeTags
      ? { type: 'tag', details: 'writable' }
      : { type: 'note', details: 'repliedNotes,writable' }
    return api
      .get('/invitations', { replyForum: forumId, expired: true, domain, ...extraParams })
      .then(({ invitations }) => {
        if (!invitations?.length) return []
        return invitations.flatMap((inv) => {
          if (inv.id === editInvitationIdToHide) return []
          // Check if invitation does not have multiReply prop OR invitation is set to multiReply
          // but it is not false OR there have not been any replies to the invitation yet
          const repliesAvailable =
            !inv.maxReplies || inv.details?.repliedNotes?.length < inv.maxReplies
          const writable = inv.details?.writable
          return {
            ...inv,
            process: null,
            preprocess: null,
            details: { repliesAvailable, writable },
          }
        })
      })
  }

  const getNotesByForumId = (forumId) => {
    if (!forumId) return Promise.resolve([])

    return api.getAll('/notes', {
      forum: forumId,
      trash: true,
      details: 'writable,signatures,invitation,presentation,tags',
      domain,
    })
  }

  const loadNotesAndInvitations = async () => {
    const [notes, invitations, allTagInvitations] = await Promise.all([
      getNotesByForumId(id),
      getInvitationsByReplyForum(id),
      getInvitationsByReplyForum(id, true),
    ])
    const combinedInvitations = invitations.concat(allTagInvitations)
    setAllInvitations(combinedInvitations)

    // Process notes
    const replyMap = {}
    const displayOptions = {}
    const parentIdMap = {}
    const invitationIds = new Set()
    const signatureGroupIds = new Set()
    const readerGroupIds = new Set(['everyone'])
    const numberWildcard = /(Reviewer|Area_Chair)_(\w{4})/g
    const usernameWildcard = /(~[^\d]+\d+)([/_])/g
    invitationMapRef.current = {}
    signaturesMapRef.current = {}
    notes.forEach((note) => {
      const formattedNote = formatNote(note, combinedInvitations)

      // Don't include forum note in replyMap
      if (note.id === note.forum) {
        setParentNote(formattedNote)
        return
      }

      replyMap[note.id] = formattedNote
      displayOptions[note.id] = { collapsed: false, contentExpanded: true, hidden: false }
      invitationMapRef.current[note.invitations[0]] = [
        note.details.invitation,
        note.details.presentation,
      ]
      if (note.details.signatures) {
        note.signatures.forEach((sig) => {
          signaturesMapRef.current[sig] = note.details.signatures.find((s) => s.id === sig)
        })
      }

      // Populate parent map
      const parentId = note.replyto || id
      if (!parentIdMap[parentId]) {
        parentIdMap[parentId] = []
      }
      parentIdMap[parentId].push(note.id)

      // Populate filter options
      invitationIds.add(
        note.invitations[0].replace(numberWildcard, '$1.*').replace(usernameWildcard, '.*$2')
      )
      note.signatures.forEach((noteSig) => signatureGroupIds.add(noteSig))
      note.readers.forEach((rId) => readerGroupIds.add(rId))
    })

    // After replyMap is populated, go back through and add a parentTitle field
    notes.forEach((note) => {
      if (!note.replyto || note.replyto === note.forum) return

      const replyToNote = replyMap[note.replyto]
      if (!replyToNote) return

      replyMap[note.id].parentTitle =
        replyToNote.content.title?.value || replyToNote.generatedTitle
    })

    setReplyNoteMap(replyMap)
    setDisplayOptionsMap(displayOptions)
    setParentMap(parentIdMap)
    setFilterOptions({
      invitations: Array.from(invitationIds),
      signatures: Array.from(signatureGroupIds),
      readers: Array.from(readerGroupIds),
    })
    replyNoteCount.current = notes.length - 1
  }

  const loadNewReplies = useCallback(async () => {
    try {
      const { notes } = await api.get('/notes', {
        forum: id,
        mintmdate: latestMdate,
        sort: 'tmdate:asc',
        details: 'writable',
        trash: true,
        domain,
      })
      return notes?.length > 0 ? notes : []
    } catch (error) {
      // oxlint-disable-next-line no-console
      console.warn('Error loading new replies: ', error.message)
      return []
    }
  }, [latestMdate, id, user])

  const loadNewTags = useCallback(async () => {
    const invitation = parentNote.tagInvitations?.find((inv) =>
      inv.id.endsWith('/Chat_Reaction')
    )
    if (!invitation) return []

    try {
      const { tags } = await api.get('/tags', {
        invitation: invitation.id,
        mintmdate: latestMdate,
        trash: true,
      })
      return tags?.length > 0 ? tags.sort((a, b) => a.tmdate - b.tmdate) : []
    } catch (error) {
      return []
    }
  }, [latestMdate, parentNote, user])

  const loadNewSignatureGroups = async (newSigIds) => {
    if (newSigIds.size === 0) return []

    try {
      const { groups } = await api.get(`/groups`, {
        ids: Array.from(newSigIds),
        select: 'id,members,readers',
      })
      return groups?.length > 0 ? groups : []
    } catch (error) {
      return []
    }
  }

  const delayedScroll = useCallback(
    debounce((layoutMode, isScrolled) => {
      $('.forum-note [data-toggle="tooltip"]').tooltip({ html: true })
      $('#forum-replies [data-toggle="tooltip"]').tooltip({ html: true })

      // Scroll note and invitation specified in url
      if (selectedNoteId && !isScrolled) {
        if (selectedNoteId === id) {
          scrollToElement('.forum-note')
        } else if (layoutMode === 'chat') {
          scrollToElement('.filters-container')
          const didScroll = scrollToChatNote(selectedNoteId)
          if (didScroll) attachedToBottom.current = false
        } else {
          scrollToElement(`.note[data-id="${CSS.escape(selectedNoteId)}"]`)
        }

        if (selectedInvitationId) {
          const buttonSelector = `[data-id="${CSS.escape(selectedInvitationId)}"]`
          const selector =
            selectedNoteId === id
              ? `.forum-note a${buttonSelector}, .invitations-container button${buttonSelector}`
              : `.note[data-id="${CSS.escape(selectedNoteId)}"] button${buttonSelector}`
          const button = document.querySelector(selector)
          if (button) button.click()
        }

        setScrolled(true)
      }

      if (attachedToBottom.current) {
        const listElem = document.querySelector('#forum-replies .rc-virtual-list-holder')
        if (listElem) {
          listElem.scrollTop = listElem.scrollHeight
        }
      }
    }, 500),
    [selectedNoteId, selectedInvitationId]
  )

  const chatListScrollHandler = useCallback(
    debounce((e) => {
      const listElem = e.target
      const scrollDifference =
        listElem.scrollHeight - listElem.scrollTop - listElem.clientHeight
      attachedToBottom.current = Math.abs(scrollDifference) < 8

      // Reset new message count if user scrolls to the bottom
      if (attachedToBottom.current && expandedInvitations?.length > 0) {
        const key = expandedInvitations[0]
        setNewMessageCounts((prevCounts) => ({
          ...prevCounts,
          [key]: 0,
        }))
      }
    }, 50),
    [expandedInvitations]
  )

  // Display helper functions
  const setCollapseLevel = (level) => {
    const newDisplayOptions = {}
    Object.keys(displayOptionsMap).forEach((noteId) => {
      newDisplayOptions[noteId] = {
        ...displayOptionsMap[noteId],
        collapsed: level === 0,
        contentExpanded: level === 2,
      }
    })
    setDisplayOptionsMap(newDisplayOptions)
  }

  const setCollapsed = (noteId, newCollapsed) => {
    setDisplayOptionsMap((prevMap) => ({
      ...prevMap,
      [noteId]: {
        ...prevMap[noteId],
        collapsed: newCollapsed,
      },
    }))
  }

  const setHidden = (noteId, newHidden) => {
    setDisplayOptionsMap((prevMap) => ({
      ...prevMap,
      [noteId]: {
        ...prevMap[noteId],
        hidden: newHidden,
      },
    }))
  }

  const setContentExpanded = (noteId, newContentExpanded) => {
    setDisplayOptionsMap((prevMap) => ({
      ...prevMap,
      [noteId]: {
        ...prevMap[noteId],
        contentExpanded: newContentExpanded,
      },
    }))
  }

  const deleteOrRestoreNote = (note, invitation, updateNote) => {
    flushSync(() => {
      setConfirmDeleteModalData({ note, invitation, updateNote })
    })
    $('#confirm-delete-modal').modal('show')
  }

  // Update forum note after new edit
  const updateParentNote = (note) => {
    setParentNote(formatNote(note, allInvitations))

    setTimeout(() => {
      typesetMathJax()
      $('.forum-note [data-toggle="tooltip"]').tooltip({ html: true })
    }, 200)
  }

  // Add new reply note or update and existing reply note
  const updateNote = (note, scrollToNote) => {
    if (!note) return false

    const noteId = note.id
    const parentId = note.replyto
    const existingNote = replyNoteMap[noteId]
    const isNewNote = isEmpty(existingNote)
    const formattedNote = formatNote(note, allInvitations)

    const replyToNote = replyNoteMap[parentId]
    if (replyToNote) {
      formattedNote.parentTitle =
        replyToNote.content.title?.value || replyToNote.generatedTitle
    }
    setReplyNoteMap((prevNoteMap) => ({
      ...prevNoteMap,
      [noteId]: formattedNote,
    }))

    if (isNewNote) {
      setDisplayOptionsMap((prevOptionsMap) => ({
        ...prevOptionsMap,
        [noteId]: { collapsed: false, contentExpanded: true, hidden: false },
      }))
      setParentMap((preParentMap) => ({
        ...preParentMap,
        [parentId]: parentMap[parentId] ? [...parentMap[parentId], noteId] : [noteId],
      }))
      replyNoteCount.current += 1
    }

    // If updated note is a reply to an invitation with a maxReplies property,
    // update the invitation and the parent note
    if (isNewNote || existingNote.ddate !== note.ddate) {
      const invObj = allInvitations.find((i) => i.id === note.invitations[0])
      if (invObj?.maxReplies) {
        const increment = isNewNote || !note.ddate ? 1 : -1
        const prevRepliesAvailable = invObj.details.repliesAvailable ?? 1
        const remainingReplies = prevRepliesAvailable - increment

        setAllInvitations((prevInvitations) =>
          prevInvitations
            .filter((i) => i.id !== invObj.id)
            .concat({
              ...invObj,
              details: {
                ...invObj.details,
                repliesAvailable: remainingReplies,
              },
            })
        )

        if (remainingReplies < 1) {
          if (parentId === parentNote.id) {
            setParentNote((prevParentNote) => ({
              ...prevParentNote,
              replyInvitations: parentNote.replyInvitations.filter((i) => i.id !== invObj.id),
            }))
          } else {
            setReplyNoteMap((prevMap) => ({
              ...prevMap,
              [parentId]: {
                ...replyToNote,
                replyInvitations: replyToNote.replyInvitations.filter(
                  (i) => i.id !== invObj.id
                ),
              },
            }))
          }
        } else if (prevRepliesAvailable === 0 && remainingReplies > 0) {
          if (parentId === parentNote.id) {
            setParentNote((prevParentNote) => ({
              ...prevParentNote,
              replyInvitations: parentNote.replyInvitations.concat(invObj),
            }))
          } else {
            setReplyNoteMap((prevMap) => ({
              ...prevMap,
              [parentId]: {
                ...replyToNote,
                replyInvitations: replyToNote.replyInvitations.concat(invObj),
              },
            }))
          }
        }
      }
    }

    // Scroll to the bottom if it's a note the user just posted
    if (layout === 'chat' && scrollToNote) {
      attachedToBottom.current = true
    }

    return isNewNote
  }

  const getNotificationState = () => {
    if (!('Notification' in window)) {
      return Promise.resolve('denied')
    }
    if (navigator.permissions) {
      return navigator.permissions
        .query({ name: 'notifications' })
        .then((result) => result.state)
    }
    return Promise.resolve(Notification.permission)
  }

  const renderReplies = () => {
    setTimeout(() => {
      typesetMathJax()
    }, 200)

    const replies =
      layout === 'chat' || cutoffIndex.current >= orderedReplies.length
        ? orderedReplies
        : orderedReplies.slice(0, cutoffIndex.current)

    if (layout === 'chat') {
      if (replies.length === numRepliesHidden || replies.length === 0) {
        return (
          <div className="empty-container">
            <p className="empty-message">
              No messages to display. Be the first by posting a message below.
            </p>
          </div>
        )
      }
      return (
        <List data={replies} height={625} itemKey="id" onScroll={chatListScrollHandler}>
          {(reply) => (
            <ChatReply
              note={replyNoteMap[reply.id]}
              parentNote={
                reply.replyto === forumNote?.id
                  ? null
                  : replyNoteMap[replyNoteMap[reply.id].replyto]
              }
              signature={signature}
              displayOptions={displayOptionsMap[reply.id]}
              setChatReplyNote={setChatReplyNote}
              isSelected={reply.id === chatReplyNote?.id}
              updateNote={updateNote}
              scrollToNote={scrollToChatNote}
            />
          )}
        </List>
      )
    }

    return replies.map((reply) => (
      <ForumReply
        key={reply.id}
        note={replyNoteMap[reply.id]}
        replies={reply.replies}
        replyDepth={1}
        parentNote={
          replyNoteMap[reply.id].replyto === forumNote?.id
            ? forumNote
            : replyNoteMap[reply.replyto]
        }
        deleteOrRestoreNote={deleteOrRestoreNote}
        updateNote={updateNote}
        isDirectReplyToForum={true}
      />
    ))
  }

  // Handle url hash changes
  useEffect(() => {
    if (!parentNote) return

    const handleRouteChange = (hashChangeEvent) => {
      const [_, tabId] = (window.location.hash || '').split('#')
      if (!forumViews) return

      // The hash can be a link shared by another user or have the id of a view that was split into
      // one tab per invitation after a second chat became readable, so move it to its conversation
      let tab = findForumView(forumViews, tabId)

      // Without a tab the user can open in the hash, the page opens a default tab
      if (!tab || !canOpenTab(tab, parentNote.replyInvitations)) {
        // The link to an anchor in a reply keeps the tab the user is on
        if (appliedTabIdRef.current) return
        // A url with its own filters shows the replies without a tab
        if (query?.filter || query?.search || query?.sort || query?.nesting) return
        // The default tab depends on the replies and the invitations, which are loaded together
        if (!replyNoteMap) return

        // A link to a reply opens the first tab that shows it, any other link the first tab
        const openTabs = forumViews.filter((view) =>
          canOpenTab(view, parentNote.replyInvitations)
        )
        const selectedNote = replyNoteMap[selectedNoteId]
        tab =
          (selectedNote &&
            openTabs.find((view) =>
              checkFiltersMatch(selectedNote, parseFilterQuery(view.filter, view.keywords))
            )) ??
          openTabs[0]
        if (!tab) return
      }

      if (!hashChangeEvent && tab.id === appliedTabIdRef.current) return
      // The applied view continues in its new tab, keeping the filters the user selected
      const isSameConversation = tab.id !== tabId && appliedTabIdRef.current === tabId
      appliedTabIdRef.current = tab.id
      if (tab.id !== tabId) {
        window.history.replaceState(window.history.state, '', `#${tab.id}`)
      }

      const tabFilters = {
        invitations: null,
        excludedInvitations: null,
        signatures: null,
        readers: null,
        excludedReaders: null,
        keywords: null,
        ...parseFilterQuery(tab.filter, tab.keywords),
      }
      setDefaultFilters(tabFilters)
      setSelectedFilters(
        isSameConversation
          ? (prevFilters) => ({
              ...tabFilters,
              keywords: prevFilters.keywords,
              signatures: prevFilters.signatures,
            })
          : tabFilters
      )
      // The note to reply to belongs to the conversation of the tab where it was selected
      if (!isSameConversation) {
        setChatReplyNote(null)
      }
      setTabMessage(tab.message ?? null)
      setLayout(tab.layout || 'default')
      if (tab.layout === 'chat' && !isSameConversation) {
        attachedToBottom.current = true
      }
      setNesting(tab.nesting || 2)
      setSort(tab.sort || 'date-desc')
      setEnableLiveUpdate(Boolean(tab.live))
      setExpandedInvitations(tab.expandedInvitations)

      $('.forum-note [data-toggle="tooltip"]').tooltip({ html: true })
    }

    handleRouteChange()

    window.onhashchange = handleRouteChange

    return () => {
      window.onhashchange = null
    }
  }, [parentNote, forumViewIds])

  // Load forum replies
  useEffect(() => {
    if (isRefreshing) return

    // Initialize latest mdate to be 1 second before the current time
    setLatestMdate(Date.now() - 1000)

    loadNotesAndInvitations()
    getNotificationState().then((state) => {
      // Can be 'granted', 'denied', or 'prompt'
      setNotificationPermissions(state)
    })
  }, [isRefreshing])

  // Update forum nesting level
  useEffect(() => {
    if (!replyNoteMap || !parentMap) return

    const leastRecentComp = (a, b) => replyNoteMap[a].cdate - replyNoteMap[b].cdate
    const mostRecentComp = (a, b) => replyNoteMap[b].cdate - replyNoteMap[a].cdate
    const selectedSortFn = sort === 'date-desc' ? mostRecentComp : leastRecentComp

    const getAllReplies = (noteId) => {
      if (!parentMap[noteId]) return []

      return parentMap[noteId].reduce(
        (replies, childId) => replies.concat(childId, getAllReplies(childId)),
        []
      )
    }

    let orderedNotes = []
    if (nesting === 1) {
      // Linear view
      orderedNotes = Object.keys(replyNoteMap)
        .sort(selectedSortFn)
        .map((noteId) => ({
          id: noteId,
          replies: [],
        }))
    } else if (nesting === 2) {
      // Threaded view
      orderedNotes = (parentMap[id] ?? []).sort(selectedSortFn).map((noteId) => ({
        id: noteId,
        replies: getAllReplies(noteId)
          .sort(leastRecentComp)
          .map((noteId2) => ({
            id: noteId2,
            replies: [],
          })),
      }))
    } else if (nesting === 3) {
      // Partially Nested view
      orderedNotes = (parentMap[id] ?? []).sort(selectedSortFn).map((noteId) => ({
        id: noteId,
        replies: (parentMap[noteId] ?? []).sort(selectedSortFn).map((noteId2) => ({
          id: noteId2,
          replies: getAllReplies(noteId2)
            .sort(leastRecentComp)
            .map((noteId3) => ({
              id: noteId3,
              replies: [],
            })),
        })),
      }))
    }
    setOrderedReplies(orderedNotes)
  }, [replyNoteMap, parentMap, nesting, sort])

  // Update reply visibility
  useEffect(() => {
    if (!replyNoteMap || !displayOptionsMap || !orderedReplies?.length) {
      delayedScroll(layout, scrolled)
      return
    }

    const newDisplayOptions = {}

    // Special case for chat layout: make sure all participants in the chat can read all the notes
    let chatReaders = null
    if (expandedInvitations?.length > 0) {
      const primaryInv = parentNote.replyInvitations.find((inv) =>
        checkGroupMatch(expandedInvitations[0], inv.id)
      )
      chatReaders = primaryInv ? primaryInv.edit.note.readers : null
    }

    Object.values(replyNoteMap).forEach((note) => {
      const isVisible =
        checkFiltersMatch(note, selectedFilters) &&
        (!chatReaders ||
          note.readers.includes('everyone') ||
          chatReaders.every((r) => note.readers.includes(r)))
      const currentOptions = displayOptionsMap[note.id]

      newDisplayOptions[note.id] = {
        ...currentOptions,
        hidden: !isVisible,
        collapsed: defaultCollapseLevel === 0,
        contentExpanded: defaultCollapseLevel === 2,
      }
    })

    // Adjust visibilty of parent notes based on visibility of children and calculate where to cut
    // of the list of replies, based on how many total notes are visible.
    let cutoff = 0
    let numVisible = 0
    while (numVisible < maxLength && cutoff < orderedReplies.length) {
      const note = orderedReplies[cutoff]
      let numChildrenVisible = 0
      for (let i = 0; i < note.replies.length; i += 1) {
        const childNote = note.replies[i]
        if (!newDisplayOptions[childNote.id].hidden) {
          numChildrenVisible += 1
        }
        for (let j = 0; j < childNote.replies.length; j += 1) {
          const grandchildNote = childNote.replies[j]
          if (!newDisplayOptions[grandchildNote.id].hidden) {
            numChildrenVisible += 1
          }
        }
      }
      if (newDisplayOptions[note.id].hidden && numChildrenVisible > 0) {
        newDisplayOptions[note.id].hidden = false
        newDisplayOptions[note.id].collapsed = true
      }
      if (!newDisplayOptions[note.id].hidden) {
        numVisible += 1 + numChildrenVisible
      }
      cutoff += 1
    }
    setDisplayOptionsMap(newDisplayOptions)
    cutoffIndex.current = cutoff
    numRepliesVisible.current = numVisible

    typesetMathJax()
    $(
      '.forum-note [data-toggle="tooltip"], .invitation-buttons [data-toggle="tooltip"]'
    ).tooltip({ html: true })
    delayedScroll(layout, scrolled)
  }, [replyNoteMap, orderedReplies, selectedFilters, expandedInvitations, maxLength])

  useEffect(() => {
    if (!displayOptionsMap) return

    const newDisplayOptions = {}
    Object.keys(displayOptionsMap).forEach((noteId) => {
      newDisplayOptions[noteId] = {
        ...displayOptionsMap[noteId],
        collapsed: defaultCollapseLevel === 0,
        contentExpanded: defaultCollapseLevel === 2,
      }
    })
    setDisplayOptionsMap(newDisplayOptions)
  }, [defaultCollapseLevel])

  // Update filters
  useEffect(() => {
    if (!query) return

    if (query.filter || query.search) {
      const startFilters = parseFilterQuery(query.filter, query.search)
      setSelectedFilters({ ...selectedFilters, ...startFilters })
      setMaxLength(250)
    }

    if (query.sort) {
      setSort(query.sort)
    }

    const nestingLevel = Number.parseInt(query.nesting, 10)
    if (nestingLevel) {
      setNesting(nestingLevel)
    }
  }, [query])

  // load real-time updates
  const loadUpdates = () =>
    Promise.all([loadNewReplies(), loadNewTags()])
      .then(([newReplies, newTags]) => {
        // If any of the new notes include signatures that are not in the signaturesMap, load them
        // and update the signaturesMap. Assumes only 1 signature per note
        const newSigIds = new Set()
        newReplies.forEach((note) => {
          const sigId = note.signatures[0]
          if (!signaturesMapRef.current[sigId]) {
            newSigIds.add(sigId)
          }
        })
        return loadNewSignatureGroups(newSigIds).then((newGroups) => {
          newGroups.forEach((group) => {
            if (!group) return
            signaturesMapRef.current[group.id] = group
          })
          return [newReplies, newTags]
        })
      })
      .then(([newReplies, newTags]) => {
        const groupedTags = groupBy(newTags, 'note')

        let newMessageAuthor = ''
        let newMessage = ''
        let newMessageId = ''
        let additionalReplyCount = 0
        newReplies.forEach((note) => {
          const invId = note.invitations[0]
          const sigId = note.signatures[0]
          note.details.invitation = invitationMapRef.current[invId]?.[0]
          note.details.presentation = invitationMapRef.current[invId]?.[1]
          note.details.signatures = signaturesMapRef.current[sigId]
            ? [signaturesMapRef.current[sigId]]
            : []
          note.details.tags = groupedTags[note.id]

          const isNewNote = updateNote(note)

          // Mark new tags that have already been added to notes
          if (groupedTags[note.id]) {
            groupedTags[note.id] = null
          }

          // Track details of new notes for chat notifications
          if (
            isNewNote &&
            expandedInvitations?.some((pattern) => checkGroupMatch(pattern, invId)) &&
            !note.ddate
          ) {
            if (!newMessageAuthor) {
              newMessageAuthor = prettyId(sigId, true)
              newMessage = truncate(note.content.message?.value || note.content.title?.value, {
                length: 60,
              })
              newMessageId = note.id
            } else {
              additionalReplyCount += 1
            }
            if (!attachedToBottom.current) {
              const tabKey = expandedInvitations[0]
              setNewMessageCounts((prevCounts) => ({
                ...prevCounts,
                [tabKey]: (prevCounts[tabKey] ?? 0) + 1,
              }))
            }
          }
        })

        // Update notes that have new reactions
        const notesToUpdate = {}
        Object.keys(groupedTags).forEach((noteId) => {
          if (!groupedTags[noteId]) return

          let newReactions = replyNoteMap[noteId].reactions
          groupedTags[noteId].forEach((tag) => {
            newReactions = addTagToReactionsList(newReactions, tag)
          })
          notesToUpdate[noteId] = {
            ...replyNoteMap[noteId],
            reactions: newReactions,
          }
        })
        if (!isEmpty(notesToUpdate)) {
          setReplyNoteMap((prevNoteMap) => ({
            ...prevNoteMap,
            ...notesToUpdate,
          }))
        }

        // Set latestMdate to the tmdate of the latest note or tag
        if (newReplies.length > 0 || newTags.length > 0) {
          const latestNote = newReplies[newReplies.length - 1]
          const latestTag = newTags[newTags.length - 1]
          setLatestMdate(Math.max(latestNote?.tmdate || 0, latestTag?.tmdate || 0))
        }

        // Show browser notification
        if (notificationPermissions === 'granted' && showNotifications && newMessageAuthor) {
          const notificationTitle = `New Message in ${
            parentNote.content.title?.value || parentNote.generatedTitle
          }`
          const notif = new Notification(notificationTitle, {
            body:
              additionalReplyCount > 0
                ? `${newMessageAuthor} and ${additionalReplyCount} others posted new messages.`
                : `${newMessageAuthor} posted: ${newMessage}`,
            icon: '/images/openreview_logo_256.png',
            data: {
              noteId: newMessageId,
            },
          })
          notif.onclick = (event) => {
            event.preventDefault()
            window.focus() // Show the browser tab if it's hidden
            setTimeout(() => {
              scrollToElement('.filters-container')
              scrollToChatNote(event.target.data.noteId)
            }, 200)
          }
        }
      })

  useEffect(() => {
    if (!events) return
    loadUpdates()
  }, [events?.uniqueId])

  const showChatInvitations =
    layout === 'chat' &&
    !parentNote.ddate &&
    (expandedInvitations || parentNote.replyInvitations?.length > 0)

  return (
    <div className="forum-container">
      <ForumNote
        note={parentNote}
        updateNote={updateParentNote}
        deleteOrRestoreNote={deleteOrRestoreNote}
        officialInstitutions={officialInstitutions}
      />

      {repliesLoaded && (
        <div className="filters-container mt-4">
          {forumViews && (
            <FilterTabs
              forumId={id}
              forumViews={forumViews}
              replyInvitations={parentNote.replyInvitations}
              newMessageCounts={newMessageCounts}
            />
          )}

          {filterOptions &&
            numRepliesHidden < Object.keys(replyNoteMap).length &&
            layout === 'default' && (
              <FilterForm
                forumId={id}
                selectedFilters={selectedFilters}
                setSelectedFilters={(newFilters) => {
                  setSelectedFilters(newFilters)
                  setMaxLength(250)
                }}
                filterOptions={filterOptions}
                sort={sort}
                setSort={setSort}
                nesting={nesting}
                setNesting={setNesting}
                defaultCollapseLevel={defaultCollapseLevel}
                setDefaultCollapseLevel={setDefaultCollapseLevel}
                numReplies={replyNoteCount.current}
                numRepliesHidden={numRepliesHidden}
              />
            )}
          {filterOptions && layout === 'chat' && (
            <ChatFilterForm
              forumId={id}
              defaultFilters={defaultFilters}
              selectedFilters={selectedFilters}
              setSelectedFilters={(newFilters) => {
                setSelectedFilters(newFilters)
                attachedToBottom.current = true
              }}
              filterOptions={filterOptions}
              replyNotes={Object.values(replyNoteMap)}
              numReplies={replyNoteCount.current}
              numRepliesHidden={numRepliesHidden}
            />
          )}

          {tabMessage && (
            <div id="tab-message" className="alert alert-warning">
              <MarkdownContent content={tabMessage} />
            </div>
          )}
        </div>
      )}

      {parentNote.replyInvitations?.length > 0 &&
        !parentNote.ddate &&
        layout === 'default' && (
          <div className="invitations-container">
            <div className="invitation-buttons top-level-invitations">
              <span className="hint">Add:</span>
              {parentNote.replyInvitations.map((invitation) => {
                if (
                  selectedFilters.excludedInvitations &&
                  checkExReadersMatch(selectedFilters.excludedInvitations, [invitation.id])
                )
                  return null
                const expired = invitation.expdate < Date.now()

                return (
                  <button
                    key={invitation.id}
                    type="button"
                    className={`btn btn-xs ${
                      activeInvitation?.id === invitation.id ? 'active' : ''
                    } ${expired ? 'expired' : ''}`}
                    data-id={invitation.id}
                    onClick={() => setActiveInvitation(activeInvitation ? null : invitation)}
                    data-toggle="tooltip"
                    data-placement="top"
                    title={
                      expired
                        ? `${prettyInvitationId(invitation.id)} expired ${dayjs(invitation.expdate).fromNow()}`
                        : ''
                    }
                  >
                    {prettyInvitationId(invitation.id)}
                  </button>
                )
              })}
            </div>
            {activeInvitation && (
              <NoteEditor
                note={
                  selectedNoteId && selectedInvitationId && stringToObject(prefilledValues)
                }
                replyToNote={parentNote}
                invitation={activeInvitation}
                className="note-editor-reply depth-even"
                closeNoteEditor={() => {
                  setActiveInvitation(null)
                }}
                onNoteCreated={(note) => {
                  updateNote(note)
                  setActiveInvitation(null)
                  scrollToElement('#forum-replies')
                }}
                isDirectReplyToForum={true}
              />
            )}
          </div>
        )}

      <div className={`forum-replies-container layout-${layout}`}>
        <div id="forum-replies">
          <ForumReplyContext.Provider
            value={{
              forumId: id,
              replyNoteMap,
              displayOptionsMap,
              layout,
              nesting,
              excludedInvitations: selectedFilters.excludedInvitations,
              setCollapsed,
              setContentExpanded,
              setHidden,
            }}
          >
            {repliesLoaded ? renderReplies() : <LoadingSpinner inline />}
          </ForumReplyContext.Provider>

          {repliesLoaded &&
            cutoffIndex.current < orderedReplies.length &&
            layout !== 'chat' && (
              <div className="text-center">
                <button
                  type="button"
                  className="btn btn-xs btn-default"
                  onClick={() => {
                    const newMaxLength = maxLength + 50
                    if (newMaxLength < numRepliesVisible.current) {
                      setMaxLength(numRepliesVisible.current + 50)
                    } else {
                      setMaxLength(newMaxLength)
                    }
                  }}
                >
                  View More Replies &rarr;
                </button>
              </div>
            )}
        </div>
      </div>

      {showChatInvitations && (
        <div className="chat-invitations-container">
          {expandedInvitations ? (
            expandedInvitations.map((invitationId) => {
              const invitation = parentNote.replyInvitations?.find((inv) =>
                checkGroupMatch(invitationId, inv.id)
              )
              if (!invitation) {
                return (
                  <ChatReadOnlyNotice
                    key={invitationId}
                    invitationId={invitationId}
                    readers={getLatestReplyReaders(
                      Object.values(replyNoteMap ?? {}),
                      invitationId
                    )}
                  />
                )
              }

              // Keyed by the invitation it posts to, which stays the same when the view is split
              // into one tab per invitation, so the composer keeps an unsent message
              return (
                <ChatEditorForm
                  key={invitation.id}
                  forumId={id}
                  invitation={invitation}
                  replyToNote={chatReplyNote}
                  setReplyToNote={setChatReplyNote}
                  showNotifications={showNotifications}
                  setShowNotifications={setShowNotifications}
                  signature={signature}
                  setSignature={setSignature}
                  scrollToNote={scrollToChatNote}
                  onSubmit={updateNote}
                />
              )
            })
          ) : (
            <>
              <div className="invitation-buttons">
                <span className="hint">Add:</span>
                {parentNote.replyInvitations.map((invitation) => (
                  <button
                    key={invitation.id}
                    type="button"
                    className={`btn btn-xs ${
                      activeInvitation?.id === invitation.id ? 'active' : ''
                    }`}
                    data-id={invitation.id}
                    onClick={() => setActiveInvitation(activeInvitation ? null : invitation)}
                  >
                    {prettyInvitationId(invitation.id)}
                  </button>
                ))}
              </div>

              <NoteEditor
                replyToNote={parentNote}
                invitation={activeInvitation}
                closeNoteEditor={() => {
                  setActiveInvitation(null)
                }}
                onNoteCreated={(note) => {
                  updateNote(note)
                  setActiveInvitation(null)
                  scrollToElement('#forum-replies')
                }}
                isDirectReplyToForum={true}
              />
            </>
          )}
        </div>
      )}

      {confirmDeleteModalData && (
        <ConfirmDeleteModal
          note={confirmDeleteModalData.note}
          invitation={confirmDeleteModalData.invitation}
          updateNote={confirmDeleteModalData.updateNote}
          onClose={() => {
            $('#confirm-delete-modal').modal('hide')
            setConfirmDeleteModalData(null)
          }}
        />
      )}
    </div>
  )
}
