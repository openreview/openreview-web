import api from './api-client'

// Placeholders interpolateRejectionMessage fills with a per-profile upload link, mapped to
// the document type of the link. {{issuedByCurrentInstitution}} is filled earlier, by
// getRejectionReasons.
const uploadLinkPlaceholders = {
  '{{documentVerificationLink}}': 'identity',
  '{{underageConsentLink}}': 'parentalConsent',
}

async function interpolateRejectionMessage(rejectionMessage, profileId) {
  // Rejection messages come from the Profile_State label descriptions, which support can
  // edit. A placeholder nothing fills (e.g. a typo like {{documentVerficationLink}}) would
  // be emailed as-is, so refuse before minting any link or moderating the profile.
  const unknownPlaceholders = [
    ...new Set(rejectionMessage.match(/\{\{[^{}]*\}\}/g) ?? []),
  ].filter((placeholder) => !Object.hasOwn(uploadLinkPlaceholders, placeholder))
  if (unknownPlaceholders.length) {
    throw new Error(
      `The rejection message has placeholders that can't be filled: ${unknownPlaceholders.join(', ')}. Fix them in the message or in the label description of the Profile_State invitation.`
    )
  }

  let message = rejectionMessage
  for (const [placeholder, type] of Object.entries(uploadLinkPlaceholders)) {
    if (message.includes(placeholder)) {
      const { url } = await api.post('/profile-documents/upload-link', { profileId, type })
      message = message.replaceAll(placeholder, url)
    }
  }
  return message
}

export async function acceptProfile(profileId) {
  return api.post('/profile/moderate', { id: profileId, decision: 'accept' })
}

export async function rejectProfile(profileId, rejectionMessage, labels) {
  const reason = await interpolateRejectionMessage(rejectionMessage ?? '', profileId)
  return api.post('/profile/moderate', {
    id: profileId,
    decision: 'reject',
    reason,
    ...(labels?.length ? { labels } : {}),
  })
}

export async function deleteIdentityDocuments(profileId) {
  return api.delete(`/profile-documents/identity/profiles/${profileId}`)
}

export async function deleteProfileTag(tag) {
  return api.post('/tags', {
    id: tag.id,
    ddate: Date.now(),
    profile: tag.profile,
    label: tag.label,
    readers: tag.readers,
    signature: tag.signature,
    invitation: tag.invitation,
  })
}
