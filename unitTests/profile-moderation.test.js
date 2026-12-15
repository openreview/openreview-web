import api from '../lib/api-client'
import { rejectProfile } from '../lib/profile-moderation'

jest.mock('../lib/api-client', () => ({ post: jest.fn() }))

describe('rejectProfile', () => {
  beforeEach(() => {
    api.post.mockReset()
    api.post.mockImplementation(async (url, body) =>
      url === '/profile-documents/upload-link'
        ? { url: `https://openreview.net/upload/${body.type}` }
        : {}
    )
  })

  test('fills the upload link placeholders and sends the labels', async () => {
    await rejectProfile(
      '~Test_User1',
      'ID: {{documentVerificationLink}}\nConsent: {{underageConsentLink}}\nID again: {{documentVerificationLink}}',
      ['Documentation / ID requests']
    )

    expect(api.post).toHaveBeenCalledWith('/profile-documents/upload-link', {
      profileId: '~Test_User1',
      type: 'identity',
    })
    expect(api.post).toHaveBeenCalledWith('/profile-documents/upload-link', {
      profileId: '~Test_User1',
      type: 'parentalConsent',
    })
    expect(api.post).toHaveBeenLastCalledWith('/profile/moderate', {
      id: '~Test_User1',
      decision: 'reject',
      reason:
        'ID: https://openreview.net/upload/identity\nConsent: https://openreview.net/upload/parentalConsent\nID again: https://openreview.net/upload/identity',
      labels: ['Documentation / ID requests'],
    })
  })

  test.each([
    [
      'a misspelled placeholder',
      'Upload here: {{documentVerficationLink}}',
      '{{documentVerficationLink}}',
    ],
    [
      'a placeholder with spaces',
      'Upload here: {{ documentVerificationLink }}',
      '{{ documentVerificationLink }}',
    ],
    [
      'a placeholder nothing fills',
      'Hi {{firstName}}, upload here: {{documentVerificationLink}}',
      '{{firstName}}',
    ],
  ])('refuses %s without calling the API', async (_, message, placeholder) => {
    await expect(
      rejectProfile('~Test_User1', message, ['Documentation / ID requests'])
    ).rejects.toThrow(placeholder)
    expect(api.post).not.toHaveBeenCalled()
  })

  test('sends a message without placeholders as is and omits empty labels', async () => {
    await rejectProfile('~Test_User1', 'Please complete your profile.', [])

    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('/profile/moderate', {
      id: '~Test_User1',
      decision: 'reject',
      reason: 'Please complete your profile.',
    })
  })
})
