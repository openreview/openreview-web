import api from '../lib/api-client'

describe('getAllWithCursor', () => {
  const query = {
    parentInvitations: 'ICLR.cc/2026/Conference/-/Official_Review',
    select: 'id,forum,content.rating',
    domain: 'ICLR.cc/2026/Conference',
  }
  const buildNotes = (start, count) =>
    Array.from({ length: count }, (_, index) => ({ id: `note${start + index}` }))
  const mockPages = (pages) => {
    const fetchFn = jest.fn()
    pages.forEach((notes) => {
      fetchFn.mockResolvedValueOnce({ ok: true, json: async () => ({ notes }) })
    })
    api.configure({ fetchFn })
    return fetchFn
  }
  const getRequestQuery = (fetchFn, callIndex) =>
    Object.fromEntries(new URL(fetchFn.mock.calls[callIndex][0]).searchParams)

  test('load every page with the after cursor and without sort or count', async () => {
    const fetchFn = mockPages([
      buildNotes(0, 1000),
      buildNotes(1000, 1000),
      buildNotes(2000, 5),
    ])

    const notes = await api.getAllWithCursor('/notes', query)

    expect(notes.length).toEqual(2005)
    expect(notes[2004].id).toEqual('note2004')
    expect(fetchFn).toHaveBeenCalledTimes(3)
    expect(getRequestQuery(fetchFn, 0)).toEqual({ ...query, limit: '1000' })
    expect(getRequestQuery(fetchFn, 1)).toEqual({ ...query, limit: '1000', after: 'note999' })
    expect(getRequestQuery(fetchFn, 2)).toEqual({ ...query, limit: '1000', after: 'note1999' })
  })

  test('make one request when the first page is not full', async () => {
    const fetchFn = mockPages([buildNotes(0, 3)])

    const notes = await api.getAllWithCursor('/notes', query)

    expect(notes.map((note) => note.id)).toEqual(['note0', 'note1', 'note2'])
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })

  test('stop when a full page is followed by an empty page', async () => {
    const fetchFn = mockPages([buildNotes(0, 1000), []])

    const notes = await api.getAllWithCursor('/notes', query)

    expect(notes.length).toEqual(1000)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  test('reject paths without a known results key', async () => {
    await expect(api.getAllWithCursor('/unknown', {})).rejects.toThrow('Unknown API endpoint')
  })
})
