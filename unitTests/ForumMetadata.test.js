import { generateMetadata as generatePaperhashMetadata } from '../app/forum/[...paperhash]/page'
import { generateMetadata as generateForumMetadata } from '../app/forum/page'
import api from '../lib/api-client'

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))
jest.mock('next/headers', () => ({ headers: () => new Map() }))
jest.mock('../app/auth', () => () => ({}))

const getForumNote = (authors) => ({
  id: 'forumId',
  forum: 'forumId',
  version: 2,
  invitations: ['Test.org/2026/Conference/-/Submission'],
  content: {
    title: { value: 'Test Title' },
    authors: { value: authors },
  },
})

const objectAuthors = [
  {
    fullname: 'Author One',
    username: '~Author_One1',
    institutions: [{ domain: 'umass.edu', name: 'UMASS' }],
  },
  { fullname: 'Author Two', username: '~Author_Two1' },
]
const stringAuthors = ['Author One', 'Author Two']

describe('forum page metadata', () => {
  test('show author names in citation_author when authors are objects', async () => {
    api.getNoteById = jest.fn(() => Promise.resolve(getForumNote(objectAuthors)))

    const metadata = await generateForumMetadata({
      searchParams: Promise.resolve({ id: 'forumId' }),
    })

    expect(metadata.other.citation_author).toEqual(['Author One', 'Author Two'])
  })

  test('show author names in citation_author when authors are strings', async () => {
    api.getNoteById = jest.fn(() => Promise.resolve(getForumNote(stringAuthors)))

    const metadata = await generateForumMetadata({
      searchParams: Promise.resolve({ id: 'forumId' }),
    })

    expect(metadata.other.citation_author).toEqual(['Author One', 'Author Two'])
  })
})

describe('paperhash forum page metadata', () => {
  test('show author names in citation_author when authors are objects', async () => {
    api.get = jest.fn(() => Promise.resolve({ notes: [getForumNote(objectAuthors)] }))

    const metadata = await generatePaperhashMetadata({
      params: Promise.resolve({ paperhash: ['one|test_title'] }),
    })

    expect(metadata.other.citation_author).toEqual(['Author One', 'Author Two'])
  })

  test('show author names in citation_author when authors are strings', async () => {
    api.get = jest.fn(() => Promise.resolve({ notes: [getForumNote(stringAuthors)] }))

    const metadata = await generatePaperhashMetadata({
      params: Promise.resolve({ paperhash: ['one|test_title'] }),
    })

    expect(metadata.other.citation_author).toEqual(['Author One', 'Author Two'])
  })
})
