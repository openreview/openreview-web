import { buildProfileSearchText } from '../lib/edge-utils'

jest.mock('../lib/api-client')
jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))

describe('buildProfileSearchText', () => {
  test('include the name and domain of the latest institution', () => {
    const profile = {
      id: '~Test_User1',
      content: {
        names: [{ fullname: 'Test User' }],
        history: [
          {
            position: 'PhD Student',
            institution: { name: 'Massachusetts Institute of Technology', domain: 'mit.edu' },
          },
          {
            position: 'Intern',
            institution: { name: 'Some Company', domain: 'company.com' },
          },
        ],
        expertise: [{ keywords: ['machine learning'] }],
      },
    }

    const searchText = buildProfileSearchText(profile)

    expect(searchText).toContain('Massachusetts Institute of Technology')
    expect(searchText).toContain('mit.edu')
    expect(searchText).not.toContain('Some Company')
    expect(searchText).not.toContain('company.com')
  })

  test('do not fail when the profile has no history', () => {
    const profile = { id: '~Test_User1', content: { names: [{ fullname: 'Test User' }] } }

    expect(buildProfileSearchText(profile)).toBe('~Test_User1\nTest User')
  })
})
