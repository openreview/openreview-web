import { Col, Flex, Row, Space, Typography } from 'antd'
import { useEffect, useState } from 'react'
import ErrorAlert from '../../../components/ErrorAlert'
import Icon from '../../../components/Icon'
import LoadingSpinner from '../../../components/LoadingSpinner'
import BasicProfileView from '../../../components/profile/BasicProfileView'
import ModerationActions from '../../../components/profile/ModerationActions'
import ProfileAssertionInvitationEditor from '../../../components/profile/ProfileAssertionInvitationEditor'
import ProfileAssertionsSection from '../../../components/profile/ProfileAssertionsSection'
import ProfileViewSection from '../../../components/profile/ProfileViewSection'
import ProfileTag from '../../../components/ProfileTag'
import api from '../../../lib/api-client'
import {
  acceptProfile,
  deleteProfileTag,
  rejectProfile,
} from '../../../lib/profile-moderation'
import { formatProfileData } from '../../../lib/profiles'
import { formatDateTime } from '../../../lib/utils'
import ActionButton from './ActionButton'
import DocumentViewer from './DocumentViewer'

const profileContentToShow = [
  'names',
  'dob',
  'emails',
  'links',
  'history',
  'relations',
  'expertise',
]

const ConsentDocuments = ({ profileDocuments, onDelete }) => {
  const activeDocuments = profileDocuments.filter((document) => !document.ddate)
  const deletedDocuments = profileDocuments.filter((document) => document.ddate)

  return (
    <Flex vertical gap="small">
      {activeDocuments.map((document) => (
        <Flex key={document.id} vertical gap="small">
          <Flex align="center" gap="small" wrap>
            <Typography.Text type="secondary" style={{ fontSize: '0.85em' }}>
              {[
                document.filename,
                document.tcdate
                  ? formatDateTime(document.tcdate, { second: undefined })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography.Text>
            <ActionButton
              aria-label={`Delete ${document.filename ?? document.id}`}
              onClick={() => onDelete(document)}
            >
              <span style={{ top: '0px' }}>
                <Icon name="trash" />
              </span>
            </ActionButton>
          </Flex>
          <DocumentViewer document={document} />
        </Flex>
      ))}
      {deletedDocuments.map((document) => (
        <Typography.Text key={document.id} type="secondary" style={{ fontSize: '0.85em' }}>
          <span style={{ textDecoration: 'line-through' }}>
            {document.filename ?? document.id}
          </span>
          {` · deleted ${formatDateTime(document.ddate, { second: undefined })}`}
        </Typography.Text>
      ))}
    </Flex>
  )
}

const ParentalConsentReviewPanel = ({ profileId, invitation, profileStateInvitation }) => {
  const [profile, setProfile] = useState(null)
  const [profileAssertions, setProfileAssertions] = useState(null)
  const [profileTags, setProfileTags] = useState(null)
  const [profileDocuments, setProfileDocuments] = useState(null)
  const [postedAssertionCount, setPostedAssertionCount] = useState(0)
  const [error, setError] = useState(null)

  const isProfileActivatable =
    profile?.state === 'Rejected' || profile?.state === 'Needs Moderation'

  const loadProfile = async () => {
    try {
      const { profiles } = await api.get('/profiles', { id: profileId, withBlocked: true })
      if (!profiles?.length) throw new Error(`Profile ${profileId} not found`)
      setProfile(formatProfileData(profiles[0], { includePastStates: true }))
    } catch (apiError) {
      setError(apiError)
    }
  }

  const loadProfileAssertions = async () => {
    try {
      const { assertions } = await api.get('/profiles/assertions', { 'profile.id': profileId })
      setProfileAssertions(assertions ?? [])
    } catch (apiError) {
      setError(apiError)
    }
  }

  const loadTags = async () => {
    try {
      const { tags } = await api.get('/tags', { profile: profileId })
      setProfileTags(tags ?? [])
    } catch (apiError) {
      setError(apiError)
    }
  }

  const loadConsentDocuments = async () => {
    try {
      const { profileDocuments: documents } = await api.get('/profile-documents', {
        profileId,
        type: 'parentalConsent',
        trash: true,
      })
      setProfileDocuments(documents ?? [])
    } catch (apiError) {
      setError(apiError)
    }
  }

  useEffect(() => {
    setError(null)
    loadProfile()
    loadProfileAssertions()
    loadTags()
    loadConsentDocuments()
  }, [profileId])

  const deleteDocument = async (document) => {
    const documentName = document.filename ?? document.id
    const confirmDelete = window.confirm(
      `${documentName} will be deleted. This action cannot be undone.`
    )
    if (!confirmDelete) return
    try {
      await api.delete(`/profile-documents/${document.id}`)
      promptMessage(`${documentName} has been deleted`)
      await loadConsentDocuments()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const deleteTag = async (tag) => {
    try {
      await deleteProfileTag(tag)
      await loadTags()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const handleAssertionPosted = async () => {
    setPostedAssertionCount((count) => count + 1)
    await Promise.all([loadProfile(), loadProfileAssertions()])
  }

  const handleAccept = async () => {
    try {
      await acceptProfile(profileId)
      window.location.replace('/user/moderation')
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const handleReject = async (rejectionMessage, labels) => {
    try {
      await rejectProfile(profileId, rejectionMessage, labels)
      window.location.replace('/user/moderation')
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  return (
    <Row gutter={[16, 16]} style={{ padding: '1rem 0' }}>
      <Col xs={24} lg={12}>
        <div style={{ position: 'sticky', top: '1rem' }}>
          <ProfileViewSection title="Parental Consent">
            {profileDocuments ? (
              <ConsentDocuments
                profileDocuments={profileDocuments}
                onDelete={deleteDocument}
              />
            ) : (
              <LoadingSpinner inline />
            )}
          </ProfileViewSection>
        </div>
      </Col>

      <Col xs={24} lg={12}>
        <Flex vertical gap="large">
          {error && <ErrorAlert error={error} />}

          {profile ? (
            <BasicProfileView
              profile={profile}
              moderation={true}
              showLinkText={true}
              contentToShow={profileContentToShow}
              profileAssertions={profileAssertions ?? []}
            />
          ) : (
            <LoadingSpinner inline />
          )}

          <ProfileViewSection title="Profile Tags">
            {!profileTags && <LoadingSpinner inline />}
            {profileTags?.length === 0 && <p className="empty-message">No profile tags</p>}
            {profileTags?.length > 0 && (
              <Space wrap={true}>
                {profileTags.map((tag) => (
                  <ProfileTag
                    key={tag.id}
                    tag={tag}
                    onDelete={() => deleteTag(tag)}
                    showProfileId={false}
                  />
                ))}
              </Space>
            )}
          </ProfileViewSection>

          <ProfileViewSection title="Profile Assertions">
            {profileAssertions ? (
              <ProfileAssertionsSection
                profileAssertions={profileAssertions}
                onAssertionUpdated={(updatedAssertion) =>
                  setProfileAssertions((assertions) =>
                    assertions.map((p) =>
                      p.id === updatedAssertion.id ? updatedAssertion : p
                    )
                  )
                }
              />
            ) : (
              <LoadingSpinner inline />
            )}
          </ProfileViewSection>

          {invitation && profile && (
            <ProfileViewSection title="Record Parental Consent">
              <ProfileAssertionInvitationEditor
                key={postedAssertionCount}
                invitation={invitation}
                profile={profile}
                onAssertionPosted={handleAssertionPosted}
              />
            </ProfileViewSection>
          )}

          {isProfileActivatable && (
            <ModerationActions
              profile={profile}
              profileStateInvitation={profileStateInvitation}
              onAccept={handleAccept}
              onReject={handleReject}
            />
          )}
        </Flex>
      </Col>
    </Row>
  )
}

export default ParentalConsentReviewPanel
