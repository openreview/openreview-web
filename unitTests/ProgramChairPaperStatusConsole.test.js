import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProgramChairPaperStatusConsole from '../components/webfield/ProgramChairPaperStatusConsole'
import api from '../lib/api-client'
import { renderWithWebFieldContext } from './util'
import '@testing-library/jest-dom'

let useUserReturnValue
let reviewStatusProps
let areaChairProgressProps

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))
jest.mock('../hooks/useUser', () => () => useUserReturnValue)
jest.mock('next/navigation', () => ({
  useSearchParams: () => ({ get: () => null }),
}))
jest.mock('../components/webfield/BasicHeader', () => ({ title }) => <h1>{title}</h1>)
jest.mock('../components/webfield/NoteSummary', () => ({ note }) => (
  <span>{note.content.title.value}</span>
))
jest.mock('../components/webfield/NoteReviewStatus', () => ({
  AcPcConsoleNoteReviewStatus: (props) => {
    reviewStatusProps(props)
    return <span>review status</span>
  },
  LatestReplies: () => <span>latest replies</span>,
}))
jest.mock('../components/webfield/NoteMetaReviewStatus', () => ({
  ProgramChairConsolePaperAreaChairProgress: (props) => {
    areaChairProgressProps(props)
    return <span>area chair progress</span>
  },
}))

global.promptError = jest.fn()
global.DOMPurify = { sanitize: jest.fn((p) => p) }
global.marked = jest.fn((p) => p)
global.$ = jest.fn(() => ({
  on: jest.fn(),
  off: jest.fn(),
  modal: jest.fn(),
  tooltip: jest.fn(),
}))

const venueId = 'ICLR.cc/2027/Conference'

const webfieldConfig = {
  header: { title: 'Program Chairs Console', instructions: 'some instructions' },
  venueId,
  submissionId: `${venueId}/-/Submission`,
  submissionName: 'Submission',
  submissionVenueId: `${venueId}/Submission`,
  programChairsId: `${venueId}/Program_Chairs`,
  reviewersId: `${venueId}/Reviewers`,
  areaChairsId: `${venueId}/Area_Chairs`,
  seniorAreaChairsId: `${venueId}/Senior_Area_Chairs`,
  reviewerName: 'Reviewers',
  anonReviewerName: 'Reviewer_',
  areaChairName: 'Area_Chairs',
  anonAreaChairName: 'Area_Chair_',
  seniorAreaChairName: 'Senior_Area_Chairs',
  officialReviewName: 'Official_Review',
  officialMetaReviewName: 'Meta_Review',
  reviewRatingName: 'rating',
  reviewConfidenceName: 'confidence',
  shortPhrase: 'ICLR 2027',
  enableQuerySearch: true,
  domainContent: { rejected_venue_id: { value: `${venueId}/Rejected_Submission` } },
  withdrawnVenueId: `${venueId}/Withdrawn_Submission`,
  deskRejectedVenueId: `${venueId}/Desk_Rejected_Submission`,
  bidName: 'Bid',
  recommendationName: 'Recommendation',
  pageSize: 2,
}

const submissionCounts = {
  [`${venueId}/Submission,${venueId},${venueId}/Rejected_Submission`]: 5,
  [`${venueId}/Withdrawn_Submission`]: 2,
  [`${venueId}/Desk_Rejected_Submission`]: 1,
}

const groupMembers = {
  [`${venueId}/Reviewers`]: ['~Ana_Lopez1', '~Bo_Chen1'],
  [`${venueId}/Reviewers/Invited`]: ['~Ana_Lopez1', '~Bo_Chen1', '~Eva_Fox1', '~Gus_Hart1'],
  [`${venueId}/Area_Chairs`]: ['~Carla_Diaz1'],
  [`${venueId}/Area_Chairs/Invited`]: ['~Carla_Diaz1', '~Ida_Jones1'],
  [`${venueId}/Senior_Area_Chairs`]: ['~Dan_Evans1'],
  [`${venueId}/Senior_Area_Chairs/Invited`]: ['~Dan_Evans1'],
}

const buildNote = (number) => ({
  id: `note${number}`,
  number,
  forum: `note${number}`,
  invitations: [`${venueId}/-/Submission`],
  readers: [venueId],
  content: { title: { value: `Paper ${number}` } },
  details: {
    replies:
      number === 1
        ? [
            {
              id: 'review1',
              forum: 'note1',
              replyto: 'note1',
              invitations: [`${venueId}/Submission1/-/Official_Review`],
              signatures: [`${venueId}/Submission1/Reviewer_abcd`],
              content: { rating: { value: 6 }, confidence: { value: 4 } },
            },
          ]
        : [],
  },
})

const buildGroups = (number) => [
  { id: `${venueId}/Submission${number}/Reviewers`, members: ['~Ana_Lopez1', '~Bo_Chen1'] },
  { id: `${venueId}/Submission${number}/Reviewer_abcd`, members: ['~Ana_Lopez1'] },
  { id: `${venueId}/Submission${number}/Reviewer_efgh`, members: ['~Bo_Chen1'] },
  { id: `${venueId}/Submission${number}/Area_Chairs`, members: ['~Carla_Diaz1'] },
  { id: `${venueId}/Submission${number}/Area_Chair_wxyz`, members: ['~Carla_Diaz1'] },
  { id: `${venueId}/Submission${number}/Senior_Area_Chairs`, members: ['~Dan_Evans1'] },
]

const buildProfile = (id, fullname) => ({
  id,
  content: {
    names: [{ fullname, username: id, preferred: true }],
    emailsConfirmed: ['someone@example.com'],
  },
})

const notesCalls = () =>
  api.get.mock.calls.filter(([path, params]) => path === '/notes' && params.details)

beforeEach(() => {
  useUserReturnValue = { user: { profile: { id: '~Program_Chair1' } }, accessToken: 'token' }
  reviewStatusProps = jest.fn()
  areaChairProgressProps = jest.fn()
  api.get = jest.fn((path, params) => {
    switch (path) {
      case '/notes': {
        if (params.select === 'id') {
          return Promise.resolve({
            notes: [],
            count: submissionCounts[params['content.venueid']],
          })
        }
        const numbers = params.number ? params.number.split(',').map(Number) : [1, 2]
        return Promise.resolve({ notes: numbers.map(buildNote), count: 5 })
      }
      case '/groups':
        return Promise.resolve({
          groups: buildGroups(Number(params.parent.split('Submission').pop())),
        })
      case '/notes/search':
        return Promise.resolve({
          notes: params.term === 'graph' ? [{ number: 3 }] : [],
          searchUnavailable: params.term === 'outage',
        })
      default:
        return Promise.resolve({})
    }
  })
  api.getAll = jest.fn((path, params) => {
    if (path === '/invitations' && params.prefix === `${venueId}/Reviewers/-/.*`) {
      return Promise.resolve([
        { id: `${venueId}/Reviewers/-/Bid` },
        { id: `${venueId}/Reviewers/-/Recommendation`, minReplies: 1 },
      ])
    }
    if (path === '/edges' && params.invitation === `${venueId}/Reviewers/-/Bid`) {
      return Promise.resolve([{ id: { tail: '~Ana_Lopez1' }, count: 40 }])
    }
    return Promise.resolve([])
  })
  api.getGroupById = jest.fn((id) => Promise.resolve({ id, members: groupMembers[id] ?? [] }))
  api.getAllProfilesByIds = jest.fn(() =>
    Promise.resolve({
      profiles: [
        buildProfile('~Ana_Lopez1', 'Ana Lopez'),
        buildProfile('~Bo_Chen1', 'Bo Chen'),
        buildProfile('~Carla_Diaz1', 'Carla Diaz'),
        buildProfile('~Dan_Evans1', 'Dan Evans'),
      ],
    })
  )
})

describe('ProgramChairPaperStatusConsole', () => {
  test('load one page of active submissions with their replies and committee', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )

    await waitFor(() => {
      expect(screen.getByText('Paper 1')).toBeInTheDocument()
      expect(screen.getByText('Paper 2')).toBeInTheDocument()
    })

    expect(notesCalls()).toEqual([
      [
        '/notes',
        {
          invitation: `${venueId}/-/Submission`,
          'content.venueid': `${venueId}/Submission,${venueId},${venueId}/Rejected_Submission`,
          details: 'replies',
          select: 'id,number,forum,content,details,invitations,readers',
          sort: 'number:asc',
          offset: 0,
          limit: 2,
          count: true,
          domain: venueId,
        },
      ],
    ])
    expect(api.get).toHaveBeenCalledWith('/groups', {
      parent: `${venueId}/Submission1`,
      select: 'id,members',
      domain: venueId,
    })
    expect(api.get).toHaveBeenCalledWith('/groups', {
      parent: `${venueId}/Submission2`,
      select: 'id,members',
      domain: venueId,
    })
    expect(api.getAllProfilesByIds).toHaveBeenCalledWith(
      expect.arrayContaining(['~Ana_Lopez1', '~Bo_Chen1', '~Carla_Diaz1', '~Dan_Evans1'])
    )

    const paperOneRow = reviewStatusProps.mock.calls
      .map(([props]) => props.rowData)
      .find((rowData) => rowData.note.number === 1)
    expect(paperOneRow.reviewProgressData).toEqual(
      expect.objectContaining({
        numReviewersAssigned: 2,
        numReviewsDone: 1,
        ratings: { rating: { ratingAvg: '6.00', ratingMin: 6, ratingMax: 6 } },
        confidenceAvg: '4.00',
        replyCount: 1,
      })
    )
    expect(paperOneRow.reviewers).toEqual([
      expect.objectContaining({
        reviewerProfileId: '~Ana_Lopez1',
        anonymousId: 'abcd',
        preferredName: 'Ana Lopez',
        hasReview: true,
      }),
      expect.objectContaining({
        reviewerProfileId: '~Bo_Chen1',
        anonymousId: 'efgh',
        preferredName: 'Bo Chen',
        hasReview: false,
      }),
    ])
    expect(paperOneRow.messageSignature).toEqual(`${venueId}/Program_Chairs`)

    const paperOneMetaReviewData = areaChairProgressProps.mock.calls
      .map(([props]) => props.rowData)
      .find((rowData) => rowData.note.number === 1).metaReviewData
    expect(paperOneMetaReviewData.areaChairs).toEqual([
      expect.objectContaining({
        areaChairProfileId: '~Carla_Diaz1',
        anonymousId: 'wxyz',
        preferredName: 'Carla Diaz',
      }),
    ])
    expect(paperOneMetaReviewData.seniorAreaChairs).toEqual([
      expect.objectContaining({
        preferredId: '~Dan_Evans1',
        preferredName: 'Dan Evans',
      }),
    ])
  })

  test('load the next page with an offset', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: '2' }))

    await waitFor(() => expect(notesCalls()).toHaveLength(2))
    expect(notesCalls()[1][1]).toEqual(expect.objectContaining({ offset: 2, limit: 2 }))
  })

  test('search by submission numbers without calling the search api', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.type(screen.getByPlaceholderText(/numbers separated by commas/), '4, 5')

    await waitFor(() => expect(screen.getByText('Paper 5')).toBeInTheDocument())
    expect(notesCalls().at(-1)[1]).toEqual(
      expect.objectContaining({ number: '4,5', offset: 0 })
    )
    expect(api.get).not.toHaveBeenCalledWith('/notes/search', expect.anything())
  })

  test('search by term loads the matching submissions', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.type(screen.getByPlaceholderText(/numbers separated by commas/), 'graph')

    await waitFor(() => expect(screen.getByText('Paper 3')).toBeInTheDocument())
    expect(api.get.mock.calls.filter(([path]) => path === '/notes/search')).toEqual([
      [
        '/notes/search',
        expect.objectContaining({
          term: 'graph',
          invitation: `${venueId}/-/Submission`,
          source: 'forum',
        }),
      ],
    ])
    expect(notesCalls().at(-1)[1]).toEqual(expect.objectContaining({ number: '3' }))
  })

  test('show empty message when the search has no matches', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())
    const notesCallCount = notesCalls().length

    await userEvent.type(screen.getByPlaceholderText(/numbers separated by commas/), 'nothing')

    await waitFor(() =>
      expect(screen.getByText('No submissions matching search criteria.')).toBeInTheDocument()
    )
    expect(notesCalls()).toHaveLength(notesCallCount)
  })

  test('show an error instead of an empty result when search is unavailable', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.type(screen.getByPlaceholderText(/numbers separated by commas/), 'outage')

    await waitFor(() =>
      expect(screen.getByText(/Search is temporarily unavailable/)).toBeInTheDocument()
    )
    expect(
      screen.queryByText('No submissions matching search criteria.')
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Paper 1')).not.toBeInTheDocument()
  })

  test('offer to message all authors unless every submission in the listing is selected', async () => {
    const defaultGet = api.get
    let totalCount = 5
    api.get = jest.fn((path, params) => {
      if (path === '/notes') {
        return defaultGet(path, params).then((result) => ({ ...result, count: totalCount }))
      }
      return defaultGet(path, params)
    })
    const { unmount } = renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.click(screen.getAllByRole('checkbox')[0])
    await userEvent.click(screen.getByText('Message', { exact: true }))

    expect(screen.getByText('All Authors of selected Submissions')).toBeInTheDocument()
    expect(
      screen.getByText('All Senior Area Chairs of selected Submissions')
    ).toBeInTheDocument()
    unmount()

    totalCount = 2
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.click(screen.getAllByRole('checkbox')[0])
    await userEvent.click(screen.getByText('Message', { exact: true }))

    expect(screen.getByText('All Reviewers of selected Submissions')).toBeInTheDocument()
    expect(screen.queryByText('All Authors of selected Submissions')).not.toBeInTheDocument()
    expect(
      screen.queryByText('All Senior Area Chairs of selected Submissions')
    ).not.toBeInTheDocument()
  })

  test('show recruitment, submission counts and bidding progress without loading replies', async () => {
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )

    await waitFor(() => expect(screen.getByText('2 / 4')).toBeInTheDocument())
    expect(screen.getByText('Reviewer Recruitment:')).toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    expect(screen.getByText('1 / 1')).toBeInTheDocument()

    expect(screen.getByText('Active Submissions:').nextSibling).toHaveTextContent('5')
    expect(screen.getByText('Withdrawn Submissions:').nextSibling).toHaveTextContent('2')
    expect(screen.getByText('Desk Rejected Submissions:').nextSibling).toHaveTextContent('1')

    expect(screen.getByText('Reviewer Bidding Progress:').parentElement).toHaveTextContent(
      '50.00% (1 / 2)'
    )
    expect(screen.queryByText('Area Chair Bidding Progress:')).not.toBeInTheDocument()
    expect(screen.queryByText('Recommendation Progress:')).not.toBeInTheDocument()

    expect(api.get).toHaveBeenCalledWith('/notes', {
      invitation: `${venueId}/-/Submission`,
      'content.venueid': `${venueId}/Withdrawn_Submission`,
      select: 'id',
      limit: 1,
      count: true,
      domain: venueId,
    })
    expect(api.getAll).toHaveBeenCalledWith(
      '/edges',
      {
        invitation: `${venueId}/Reviewers/-/Bid`,
        groupBy: 'tail',
        select: 'count',
        domain: venueId,
      },
      { resultsKey: 'groupedEdges' }
    )
    const noteRequestsWithDetails = [...api.get.mock.calls, ...api.getAll.mock.calls].filter(
      ([path, params]) => path === '/notes' && params.details
    )
    expect(noteRequestsWithDetails.length).toBeGreaterThan(0)
    noteRequestsWithDetails.forEach(([, params]) => expect(params.limit).toEqual(2))
  })

  test('show the timeline when the venue has a request form', async () => {
    api.getNoteById = jest.fn(() =>
      Promise.resolve({ id: 'requestForm', content: {}, apiVersion: 2 })
    )
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: { ...webfieldConfig, requestFormId: 'requestForm' } }
    )

    await waitFor(() => expect(screen.getByText('Timeline:')).toBeInTheDocument())
    expect(screen.getByText('Reviewers Bidding')).toBeInTheDocument()
    expect(api.getNoteById).toHaveBeenCalledWith(
      'requestForm',
      undefined,
      { select: 'id,content' },
      undefined
    )
  })

  test('offer a retry when the overview fails to load', async () => {
    let failCounts = true
    const defaultGetGroupById = api.getGroupById
    api.getGroupById = jest.fn((id) => {
      if (failCounts) {
        failCounts = false
        return Promise.reject(new Error('Request failed'))
      }
      return defaultGetGroupById(id)
    })
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )

    await waitFor(() =>
      expect(
        screen.getByText('Could not load the overview: Request failed')
      ).toBeInTheDocument()
    )

    await userEvent.click(screen.getByRole('button', { name: 'Try Again' }))

    await waitFor(() => expect(screen.getByText('2 / 4')).toBeInTheDocument())
  })

  test('clear the previous page and offer a retry when a page fails to load', async () => {
    const defaultGet = api.get
    let failPageTwo = true
    api.get = jest.fn((path, params) => {
      if (path === '/notes' && params.offset === 2 && failPageTwo) {
        failPageTwo = false
        return Promise.reject(new Error('Request failed'))
      }
      return defaultGet(path, params)
    })
    renderWithWebFieldContext(
      <ProgramChairPaperStatusConsole appContext={{ setBannerContent: jest.fn() }} />,
      { value: webfieldConfig }
    )
    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: '2' }))

    await waitFor(() =>
      expect(
        screen.getByText('Could not load submissions: Request failed')
      ).toBeInTheDocument()
    )
    expect(screen.queryByText('Paper 1')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Try Again' }))

    await waitFor(() => expect(screen.getByText('Paper 1')).toBeInTheDocument())
    expect(notesCalls().at(-1)[1]).toEqual(expect.objectContaining({ offset: 2 }))
  })
})
