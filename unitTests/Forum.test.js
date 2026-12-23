import { render, screen, waitFor } from '@testing-library/react'
import Forum from '../components/forum/Forum'
import api from '../lib/api-client'
import '@testing-library/jest-dom'

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))
jest.mock('next/navigation', () => ({ useRouter: () => ({}) }))
jest.mock('../hooks/useUser', () => () => ({ user: {}, isRefreshing: false }))
jest.mock('../hooks/useSocket', () => () => null)
jest.mock('../components/forum/ForumNote', () => () => <span>forum note</span>)
jest.mock('../components/forum/ForumReply', () => () => <span>forum reply</span>)
jest.mock('../components/forum/FilterForm', () => () => <span>filter form</span>)
jest.mock('../components/forum/ChatReply', () => () => <span>chat reply</span>)
jest.mock('../components/forum/ChatFilterForm', () => () => <span>chat filter form</span>)
jest.mock('../components/forum/ChatEditorForm', () => () => <span>chat editor form</span>)

global.$ = jest.fn(() => ({ tooltip: jest.fn() }))
global.typesetMathJax = jest.fn()
global.CSS = { escape: (value) => value }

const chatId = 'CVPR.cc/2027/Conference/Submission2/-/Chat'
const reviewId = 'CVPR.cc/2027/Conference/Submission2/-/Official_Review'

beforeEach(() => {
  window.history.replaceState(null, '', '/forum?id=paper2Id')
})

describe('Forum', () => {
  test('open the first tab when the url has no tab', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
    expect(window.location.hash).toBe('#discussion')
  })

  test('open the first tab when there is no query, for example arXiv forum', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
  })

  test('open the first tab that shows the note in the url', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`, // also shows the review
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([
        { ...forumNote, details: { invitation: { replyForumViews } } },
        {
          id: 'review1Id',
          forum: 'paper2Id',
          invitations: [reviewId],
          signatures: ['CVPR.cc/2027/Conference/Submission2/Reviewer_orCc'],
          readers: ['CVPR.cc/2027/Conference'],
          details: {},
        },
      ])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} selectedNoteId="review1Id" query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
  })

  test('open the chat tab when the note in the url is a chat message', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`, // hides the chat message
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([
        { ...forumNote, details: { invitation: { replyForumViews } } },
        {
          id: 'chatMessage1Id',
          forum: 'paper2Id',
          invitations: [chatId],
          signatures: ['CVPR.cc/2027/Conference/Submission2/Reviewer_orCc'],
          readers: ['CVPR.cc/2027/Conference'],
          details: {},
        },
      ])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} selectedNoteId="chatMessage1Id" query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Committee Members Chat').closest('li')).toHaveClass('active')
    })
    expect(window.location.hash).toBe('#committee-chat')
  })

  test('open the first tab when the note in the url is a message of an expired chat', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      expdate: Date.now() - 1000,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([
        { ...forumNote, details: { invitation: { replyForumViews } } },
        {
          id: 'chatMessage1Id',
          forum: 'paper2Id',
          invitations: [chatId],
          signatures: ['CVPR.cc/2027/Conference/Submission2/Reviewer_orCc'],
          readers: ['CVPR.cc/2027/Conference'],
          details: {},
        },
      ])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} selectedNoteId="chatMessage1Id" query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
  })

  test('open the tab in the url when an earlier tab also shows the note in the url', async () => {
    window.history.replaceState(null, '', '/forum?id=paper2Id&noteId=review1Id#committee-chat')
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`, // also shows the review
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([
        { ...forumNote, details: { invitation: { replyForumViews } } },
        {
          id: 'review1Id',
          forum: 'paper2Id',
          invitations: [reviewId],
          signatures: ['CVPR.cc/2027/Conference/Submission2/Reviewer_orCc'],
          readers: ['CVPR.cc/2027/Conference'],
          details: {},
        },
      ])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} selectedNoteId="review1Id" query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Committee Members Chat').closest('li')).toHaveClass('active')
    })
  })

  test('open the first tab when the tab in the url does not exist', async () => {
    window.history.replaceState(null, '', '/forum?id=paper2Id#invalid-tab')
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
    expect(window.location.hash).toBe('#discussion')
  })

  test('open the first tab when the tab in the url is an expired chat', async () => {
    window.history.replaceState(null, '', '/forum?id=paper2Id#committee-chat')
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      expdate: Date.now() - 1000,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
    expect(window.location.hash).toBe('#discussion')
  })

  test('open the first tab the user can open when the url has no tab', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        // the user cannot post to the chat
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
    ]
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({ invitations: [] })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion').closest('li')).toHaveClass('active')
    })
    expect(window.location.hash).toBe('#discussion')
  })

  test('keep the open tab when the hash changes to an anchor in a reply', async () => {
    window.history.replaceState(null, '', '/forum?id=paper2Id#committee-chat')
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} query={{}} />)

    await waitFor(() => {
      expect(screen.getByText('Committee Members Chat').closest('li')).toHaveClass('active')
    })

    // for example the link of an equation reference
    const hashChanged = new Promise((resolve) => {
      window.addEventListener('hashchange', resolve, { once: true })
    })
    window.location.hash = 'mjx-eqn-1'
    await hashChanged

    expect(window.location.hash).toBe('#mjx-eqn-1')
    expect(screen.getByText('Discussion').closest('li')).not.toHaveClass('active')
  })

  test('open no tab when the url has a search', async () => {
    const forumNote = {
      id: 'paper2Id',
      forum: 'paper2Id',
      invitations: ['CVPR.cc/2027/Conference/-/Submission'],
      signatures: ['CVPR.cc/2027/Conference/Submission2/Authors'],
      readers: ['CVPR.cc/2027/Conference'],
      details: {},
    }
    const replyForumViews = [
      {
        id: 'discussion',
        label: 'Discussion',
        layout: 'default',
        filter: `-invitations:${chatId}`,
      },
      {
        id: 'committee-chat',
        label: 'Committee Members Chat',
        layout: 'chat',
        filter: `invitations:${chatId},${reviewId}`,
        expandedInvitations: [chatId],
      },
    ]
    const chatInvitation = {
      id: chatId,
      edit: {
        note: {
          replyto: { param: { withForum: 'paper2Id' } },
          readers: ['CVPR.cc/2027/Conference'],
        },
      },
      details: { writable: true },
    }
    api.getAll = jest.fn(() =>
      Promise.resolve([{ ...forumNote, details: { invitation: { replyForumViews } } }])
    )
    api.get = jest.fn((path, param) => {
      switch (path) {
        case '/invitations':
          return Promise.resolve({
            invitations: param.type === 'note' ? [chatInvitation] : [],
          })
        default:
          return null
      }
    })

    render(<Forum forumNote={forumNote} query={{ search: 'method' }} />)

    await waitFor(() => {
      expect(screen.getByText('Discussion')).toBeInTheDocument()
    })
    expect(screen.getByText('Discussion').closest('li')).not.toHaveClass('active')
    expect(window.location.hash).toBe('')
  })
})
