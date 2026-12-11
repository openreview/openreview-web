import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EditHistoryWithAfter from '../components/EditHistoryWithAfter'
import api from '../lib/api-client'
import '@testing-library/jest-dom'

let searchParams
let scrollIntoView
let pushMock

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(searchParams),
  useRouter: () => ({ push: pushMock }),
}))
jest.mock('../components/LoadingSpinner', () => () => <span>loading spinner</span>)
jest.mock('../components/Edit/Edit', () => ({ edit }) => <span>{edit.id}</span>)

// ids are edit{start}, edit{start + 1}, ...
const getEdits = (count, start = 1) =>
  Array.from({ length: count }, (_, i) => ({
    id: `edit${start + i}`,
    invitation: { id: 'someInvitationId' },
  }))

beforeEach(() => {
  searchParams = {}
  scrollIntoView = jest.fn()
  pushMock = jest.fn()
  api.get = jest.fn(() => Promise.resolve())
  global.$ = jest.fn(() => [{ scrollIntoView }])
  window.scrollTo = jest.fn()
  window.history.replaceState(null, '', '/invitation/revisions?id=someInvitationId')
})

describe('EditHistory', () => {
  test('render empty message when there is no revision edits', async () => {
    api.get = jest.fn(() => Promise.resolve({ edits: [] }))

    render(<EditHistoryWithAfter group={undefined} invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(
        screen.getByText('No revision history available for someInvitationId.')
      ).toBeInTheDocument()
    })
  })

  test('render edits and sort dropdown when there are <25 results', async () => {
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(24) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    expect(screen.getByText('loading spinner')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText(/^edit\d+$/).length).toEqual(24)
    })
    expect(screen.queryByText('loading spinner')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Sort edits' })).toBeInTheDocument()
    expect(screen.getByText('Sort: Newest First')).toBeInTheDocument()
    expect(screen.queryByTitle('Next Page')).not.toBeInTheDocument()

    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('/invitations/edits', {
      'invitation.id': 'someInvitationId',
      sort: 'tcdate:desc',
      details: 'writable,presentation',
      limit: 1000,
      after: undefined,
      trash: true,
    })
  })

  test('render edits, sort dropdown and pagination when there are >25 results', async () => {
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(30) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(screen.getAllByText(/^edit\d+$/).length).toEqual(25)
    })
    expect(screen.getByText('edit1')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Sort edits' })).toBeInTheDocument()
    expect(screen.getByTitle('2')).toBeInTheDocument()
    expect(screen.queryByTitle('3')).not.toBeInTheDocument()

    await userEvent.click(screen.getByTitle('2'))

    expect(screen.getAllByText(/^edit\d+$/).length).toEqual(5)
    expect(screen.getByText('edit26')).toBeInTheDocument()
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
    expect(api.get).toHaveBeenCalledTimes(1) // pagination is client side
  })

  test('call api to fetch more edits when user is close to end of loaded pages', async () => {
    api.get = jest
      .fn()
      .mockResolvedValueOnce({ edits: getEdits(1000) })
      .mockResolvedValueOnce({ edits: getEdits(500, 1001) })

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(screen.getByTitle('40')).toBeInTheDocument()
    })

    // go to page 34
    for (let i = 0; i < 6; i += 1) {
      await userEvent.click(screen.getByTitle('Next 5 Pages'))
    }
    for (let i = 0; i < 3; i += 1) {
      await userEvent.click(screen.getByTitle('Next Page'))
    }
    expect(screen.getByText('edit850')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledTimes(1)

    // page 35 is 5 pages from the last loaded page
    await userEvent.click(screen.getByTitle('Next Page'))
    expect(api.get).toHaveBeenCalledTimes(2)
    expect(api.get).toHaveBeenLastCalledWith(
      '/invitations/edits',
      expect.objectContaining({ after: 'edit1000' })
    )
    await waitFor(() => {
      expect(screen.getByTitle('60')).toBeInTheDocument()
    })
    expect(screen.getByText('edit851')).toBeInTheDocument() // user stays on page 35

    // last chunk is not full so there is nothing more to load
    await userEvent.click(screen.getByTitle('60'))
    expect(screen.getByText('edit1500')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledTimes(2)
  })

  test('read sort param from url', async () => {
    searchParams = { sort: 'asc' }
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(2) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(screen.getByText('Sort: Oldest First')).toBeInTheDocument()
    })
    expect(screen.queryByText('Sort: Newest First')).not.toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith(
      '/invitations/edits',
      expect.objectContaining({ sort: 'tcdate:asc' })
    )
  })

  test('change order when sort dropdown is changed', async () => {
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(2) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await userEvent.click(await screen.findByRole('combobox', { name: 'Sort edits' }))
    await userEvent.click(screen.getByTitle('Sort: Oldest First'))

    expect(pushMock).toHaveBeenCalledWith('/invitation/revisions?id=someInvitationId&sort=asc')
  })

  test('clear editId when sort dropdown is changed', async () => {
    searchParams = { editId: 'edit1', sort: 'asc' }
    window.history.replaceState(
      null,
      '',
      '/invitation/revisions?id=someInvitationId&editId=edit1&sort=asc'
    )
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(2) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await userEvent.click(await screen.findByRole('combobox', { name: 'Sort edits' }))
    await userEvent.click(screen.getByTitle('Sort: Newest First'))

    // sort is removed too because newest first is the default
    expect(pushMock).toHaveBeenCalledWith('/invitation/revisions?id=someInvitationId')
  })

  test('read editId from url', async () => {
    searchParams = { editId: 'edit28' }
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(30) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    // edit28 is in page 2
    await waitFor(() => {
      expect(screen.getByText('edit28')).toBeInTheDocument()
    })
    expect(screen.getAllByText(/^edit\d+$/).length).toEqual(5)
    expect(screen.getByTitle('2')).toHaveClass('ant-pagination-item-active')
    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalled()
    })
    expect(global.$).toHaveBeenCalledWith('#edit28')
  })

  test('load more edits until the edit in url is found', async () => {
    searchParams = { editId: 'edit2010' }
    api.get = jest
      .fn()
      .mockResolvedValueOnce({ edits: getEdits(1000) })
      .mockResolvedValueOnce({ edits: getEdits(1000, 1001) })
      .mockResolvedValueOnce({ edits: getEdits(500, 2001) })

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(screen.getByText('edit2010')).toBeInTheDocument()
    })
    expect(screen.getByTitle('81')).toHaveClass('ant-pagination-item-active')
    expect(api.get).toHaveBeenCalledTimes(3)
    expect(api.get).toHaveBeenNthCalledWith(
      2,
      '/invitations/edits',
      expect.objectContaining({ after: 'edit1000' })
    )
    expect(api.get).toHaveBeenNthCalledWith(
      3,
      '/invitations/edits',
      expect.objectContaining({ after: 'edit2000' })
    )
  })

  test('show first page when the edit in url does not exist', async () => {
    searchParams = { editId: 'nonExistentEdit' }
    api.get = jest
      .fn()
      .mockResolvedValueOnce({ edits: getEdits(1000) })
      .mockResolvedValueOnce({ edits: getEdits(10, 1001) })

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(screen.getByText('edit1')).toBeInTheDocument()
    })
    expect(screen.queryByText('loading spinner')).not.toBeInTheDocument()
    expect(screen.getByTitle('1')).toHaveClass('ant-pagination-item-active')
    expect(api.get).toHaveBeenCalledTimes(2)
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  test('clear editId when user navigate to other pages', async () => {
    searchParams = { editId: 'edit28', sort: 'asc' }
    window.history.replaceState(
      null,
      '',
      '/invitation/revisions?id=someInvitationId&editId=edit28&sort=asc'
    )
    api.get = jest.fn(() => Promise.resolve({ edits: getEdits(30) }))

    render(<EditHistoryWithAfter invitation={{ id: 'someInvitationId' }} />)

    await waitFor(() => {
      expect(screen.getByText('edit28')).toBeInTheDocument()
    })
    expect(window.location.search).toEqual('?id=someInvitationId&editId=edit28&sort=asc')

    await userEvent.click(screen.getByTitle('1'))

    expect(screen.getByText('edit1')).toBeInTheDocument()
    expect(window.location.search).toEqual('?id=someInvitationId&sort=asc')
    expect(api.get).toHaveBeenCalledTimes(1)
  })
})
