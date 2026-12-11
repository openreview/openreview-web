import { Col, Collapse, Flex, Image, Row, Select, Space, Typography } from 'antd'
import { useEffect, useState } from 'react'
import ErrorAlert from '../../../components/ErrorAlert'
import Icon from '../../../components/Icon'
import LoadingSpinner from '../../../components/LoadingSpinner'
import BasicProfileView from '../../../components/profile/BasicProfileView'
import { IdentityDocumentActions } from '../../../components/profile/IdentityDocumentsSection'
import ModerationActions from '../../../components/profile/ModerationActions'
import ProfileAssertionInvitationEditor from '../../../components/profile/ProfileAssertionInvitationEditor'
import ProfileAssertionsSection from '../../../components/profile/ProfileAssertionsSection'
import ProfileViewSection from '../../../components/profile/ProfileViewSection'
import ProfileTag from '../../../components/ProfileTag'
import api from '../../../lib/api-client'
import {
  acceptProfile,
  deleteIdentityDocuments,
  deleteProfileTag,
  rejectProfile,
} from '../../../lib/profile-moderation'
import { formatProfileData } from '../../../lib/profiles'
import { formatDateTime, inflect, prettyInvitationId } from '../../../lib/utils'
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

const DocumentReader = ({ profileDocuments, onDelete }) => {
  if (!profileDocuments) return <LoadingSpinner inline />
  if (!profileDocuments.length) return <p className="empty-message">No documents</p>

  const firstAvailable = profileDocuments.find((document) => !document.ddate)

  return (
    <Image.PreviewGroup>
      <Collapse
        ghost
        size="small"
        defaultActiveKey={firstAvailable ? [firstAvailable.id] : []}
        styles={{ body: { paddingInline: 0 } }}
        items={profileDocuments.map((document) => {
          const isDeleted = Boolean(document.ddate)
          return {
            key: document.id,
            showArrow: !isDeleted,
            collapsible: isDeleted ? 'disabled' : undefined,
            forceRender: !isDeleted,
            label: (
              <Flex align="center" gap="small" wrap>
                <Typography.Text type="secondary" style={{ fontSize: '0.85em' }}>
                  <span style={isDeleted ? { textDecoration: 'line-through' } : undefined}>
                    {[
                      document.filename,
                      document.type,
                      document.tcdate
                        ? formatDateTime(document.tcdate, { second: undefined })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {isDeleted &&
                    ` · deleted ${formatDateTime(document.ddate, { second: undefined })}`}
                </Typography.Text>
                {!isDeleted && (
                  <span role="presentation" onClick={(e) => e.stopPropagation()}>
                    <ActionButton
                      aria-label={`Delete ${document.filename ?? document.id}`}
                      onClick={() => onDelete(document)}
                    >
                      <span style={{ top: '0px' }}>
                        <Icon name="trash" />
                      </span>
                    </ActionButton>
                  </span>
                )}
              </Flex>
            ),
            children: isDeleted ? null : <DocumentViewer document={document} />,
          }
        })}
      />
    </Image.PreviewGroup>
  )
}

const IdentityDocumentReviewPanel = ({
  profileId,
  profileAssertionInvitations,
  profileStateInvitation,
  reloadProfileList,
}) => {
  const [profile, setProfile] = useState(null)
  const [profileAssertions, setProfileAssertions] = useState(null)
  const [profileTags, setProfileTags] = useState(null)
  const [profileDocuments, setProfileDocuments] = useState(null)
  const [selectedInvitationId, setSelectedInvitationId] = useState(null)
  const [isRejected, setIsRejected] = useState(false)
  const [error, setError] = useState(null)

  const selectedInvitation = profileAssertionInvitations.find(
    (p) => p.id === selectedInvitationId
  )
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
      const result = await api.get('/tags', {
        profile: profileId,
      })

      setProfileTags(result.tags ?? [])
    } catch (apiError) {
      setError(apiError)
    }
  }

  const loadIdentityDocuments = async () => {
    try {
      const { profileDocuments: documents } = await api.get('/profile-documents', {
        profileId,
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
    loadIdentityDocuments()
  }, [profileId])

  const identityDocuments = profileDocuments?.filter(
    (document) => document.type !== 'parentalConsent'
  )

  const deleteDocument = async (document) => {
    const documentName = document.filename ?? document.id
    try {
      await api.delete(`/profile-documents/${document.id}`)
      promptMessage(`${documentName} has been deleted`)
      await loadIdentityDocuments()
      reloadProfileList?.()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const deleteTag = async (tag) => {
    try {
      await deleteProfileTag(tag)
      await loadTags()
    } catch (apiError) {
      setError(apiError)
    }
  }

  const handleAccept = async () => {
    try {
      await acceptProfile(profile.id)
      await loadProfile()
      reloadProfileList?.()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const handleReject = async (rejectionMessage, labels) => {
    try {
      await rejectProfile(profile.id, rejectionMessage, labels)
      setIsRejected(true)
      await loadProfile()
      reloadProfileList?.()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const deleteAllIdentityDocuments = async () => {
    const { deletedCount } = await deleteIdentityDocuments(profileId)
    promptMessage(
      `${inflect(deletedCount, 'document has', 'documents have', true)} been deleted`
    )
  }

  const handleDeleteAll = async () => {
    try {
      await deleteAllIdentityDocuments()
      await loadIdentityDocuments()
      reloadProfileList?.()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const handleActivateWithIdCheck = async () => {
    try {
      await acceptProfile(profileId)
      await deleteAllIdentityDocuments()
      await Promise.all([loadProfile(), loadIdentityDocuments()])
      reloadProfileList?.()
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  return (
    <Row gutter={[16, 16]} style={{ padding: '1rem 0' }}>
      <Col xs={24} lg={12}>
        <div style={{ position: 'sticky', top: '1rem' }}>
          <ProfileViewSection title="Identity Documents">
            <Flex vertical gap="large">
              <DocumentReader profileDocuments={identityDocuments} onDelete={deleteDocument} />
              <IdentityDocumentActions
                profileId={profileId}
                identityDocuments={identityDocuments}
                isProfileActivatable={isProfileActivatable}
                onDeleteAll={handleDeleteAll}
                onActivateWithIdCheck={handleActivateWithIdCheck}
              />
            </Flex>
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

          {profile && profileAssertionInvitations.length > 0 && (
            <ProfileViewSection title="Post a Profile Assertion">
              <Flex vertical gap="small">
                <Select
                  allowClear
                  style={{ width: '100%' }}
                  placeholder="Select profile assertion invitation"
                  value={selectedInvitationId}
                  onChange={setSelectedInvitationId}
                  getPopupContainer={(triggerNode) => triggerNode.parentElement}
                  options={profileAssertionInvitations.map((p) => ({
                    label: prettyInvitationId(p.id),
                    value: p.id,
                  }))}
                />
                {selectedInvitation && (
                  <ProfileAssertionInvitationEditor
                    key={selectedInvitation.id}
                    invitation={selectedInvitation}
                    profile={profile}
                    onAssertionPosted={() => {
                      setSelectedInvitationId(null)
                      loadProfileAssertions()
                    }}
                  />
                )}
              </Flex>
            </ProfileViewSection>
          )}

          {isProfileActivatable && !isRejected && profile && (
            <ModerationActions
              key={profileId}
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

export default IdentityDocumentReviewPanel
