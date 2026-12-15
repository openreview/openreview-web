'use client'

/* globals promptError,promptMessage,$: false */

import { useEffect, useState } from 'react'
import Link from 'next/link'
import api from '../../../lib/api-client'
import {
  formatDateTime,
  isWorkflowVenue,
  prettyContentValue,
  prettyField,
  prettyId,
} from '../../../lib/utils'
import styles from '../../../styles/components/GroupWithInvitation.module.scss'
import Markdown from '../../../components/EditorComponents/Markdown'
import Icon from '../../../components/Icon'
import GroupMembersInfo from '../../../components/group/info/GroupMembersInfo'
import CodeEditor from '../../../components/CodeEditor'
import GroupSignedNotes from '../../../components/group/GroupSignedNotes'
import GroupChildGroups from '../../../components/group/GroupChildGroups'
import GroupRelatedInvitations from '../../../components/group/GroupRelatedInvitations'
import GroupMembers from '../../../components/group/GroupMembers'
import WorkFlowInvitations from '../../../components/group/WorkflowInvitations'
import ConsoleTabs from '../../../components/webfield/ConsoleTabs'
import GroupSectionWithEditInvitation from './GroupSectionWithEditInvitation'
import GroupRestrictGroup from '../../../components/group/GroupRestrictGroup'
import Alert from '../../../components/Alert'

const groupTabsConfig = (group) => {
  const tabs = [
    // journals open this page too, but their steps run per submission and they have no workflow
    ...(group.id === group.domain &&
    group.details.writable &&
    isWorkflowVenue(group.details.domain?.content)
      ? [
          {
            id: 'workflowInvitations',
            label: 'Workflow Step Timeline',
            sections: ['workflowInvitations'],
          },
        ]
      : []),
    ...(group.content && group.details.writable
      ? [
          {
            id: 'groupContent',
            label: 'Content',
            sections: ['groupContent'],
          },
        ]
      : []),
    {
      id: 'groupMembers',
      label: 'Members',
      sections: ['groupMembers'],
    },
    {
      id: 'groupUICode',
      label: 'UI Code',
      sections: ['groupUICode'],
    },
    { id: 'signedNotes', label: 'Signed Notes', sections: ['groupSignedNotes'] },
    { id: 'childGroups', label: 'Child Groups', sections: ['groupChildGroups'] },
    {
      id: 'relatedInvitations',
      label: 'Related Invitations',
      sections: ['groupRelatedInvitations'],
    },
    ...(group.id === group.domain && group.details.writable
      ? [
          {
            id: 'emergencyShutdown',
            label: 'Emergency Shutdown',
            sections: ['groupEmergencyShutdown'],
          },
        ]
      : []),
  ]
  tabs[0].default = true
  return tabs
}

const GroupContent = ({ groupContent, presentation, groupReaders }) => {
  if (!groupContent) return null

  const contentKeys = Object.keys(groupContent)
  const contentOrder =
    presentation?.length > 0
      ? Array.from(new Set(presentation.map((p) => p.name).concat(contentKeys)))
      : contentKeys

  return (
    <div className={styles.groupContents}>
      {contentOrder.map((fieldName, i) => {
        let rawFieldValue = presentation?.[i]?.description

        if (Array.isArray(rawFieldValue)) {
          rawFieldValue = rawFieldValue.filter(Boolean)
          if (rawFieldValue.length === 0) rawFieldValue = null
        }

        if (!rawFieldValue) {
          rawFieldValue = groupContent[fieldName]?.value
        }

        const isDateField = fieldName.endsWith('date')
        let fieldValue
        if (isDateField && !presentation?.[i]?.type) {
          fieldValue = prettyContentValue(rawFieldValue, 'date')
        } else {
          fieldValue = prettyContentValue(rawFieldValue, presentation?.[i]?.type)
        }

        if (!fieldValue) return null

        const enableMarkdown = presentation?.[i]?.markdown
        const customFieldName = presentation?.[i]?.fieldName
        const fieldReaders = Array.isArray(groupContent[fieldName]?.readers)
          ? groupContent[fieldName].readers.sort()
          : null
        const showPrivateIcon =
          fieldReaders && groupReaders && !groupReaders.every((p, j) => p === fieldReaders[j])

        return (
          <div key={fieldName}>
            <strong className={`disable-tex-rendering ${styles.groupContentFieldName}`}>
              {customFieldName ?? prettyField(fieldName)}:
            </strong>
            {showPrivateIcon && (
              <Icon
                name="eye-open"
                extraClasses={styles.privateIcon}
                tooltip={`Privately revealed to ${fieldReaders
                  .map((p) => prettyId(p))
                  .join(', ')}`}
              />
            )}
            <span>{fieldValue}</span>
          </div>
        )
      })}
    </div>
  )
}

const GroupWithInvitation = ({ group, reloadGroup }) => {
  const [editGroupInvitations, setEditGroupInvitations] = useState([])
  const [messageAllMembersInvitation, setMessageAllMembersInvitation] = useState(null)
  const [messageSingleMemberInvitation, setMessageSingleMemberInvitation] = useState(null)
  const [addRemoveMembersInvitaiton, setAddRemoveMembersInvitaiton] = useState(null)
  const [isGroupRestricted, setIsGroupRestricted] = useState(false)

  const renderSection = (sectionName) => {
    let editInvitations = []
    switch (sectionName) {
      case 'workflowInvitations':
        return <WorkFlowInvitations key={sectionName} group={group} />
      case 'groupContent':
        editInvitations = editGroupInvitations.filter((p) => p.edit?.group?.content)
        return (
          <GroupSectionWithEditInvitation
            key={sectionName}
            group={group}
            editInvitations={editInvitations}
            reloadGroup={reloadGroup}
          >
            <GroupContent
              groupContent={group.content}
              presentation={group.details?.presentation}
              groupReaders={group.readers}
            />
          </GroupSectionWithEditInvitation>
        )
      case 'groupMembers':
        return messageAllMembersInvitation ||
          messageSingleMemberInvitation ||
          addRemoveMembersInvitaiton ? (
          <GroupMembers
            key={sectionName}
            group={group}
            messageAllMembersInvitation={messageAllMembersInvitation}
            messageSingleMemberInvitation={messageSingleMemberInvitation}
            addRemoveMembersInvitaiton={addRemoveMembersInvitaiton}
            reloadGroup={reloadGroup}
          />
        ) : (
          <GroupMembersInfo key={sectionName} group={group} />
        )
      case 'groupUICode':
        editInvitations = editGroupInvitations.filter((p) => p.edit?.content?.web)
        return (
          <GroupSectionWithEditInvitation
            key={sectionName}
            group={group}
            editInvitations={editInvitations}
            reloadGroup={reloadGroup}
          >
            <CodeEditor key={sectionName} code={group.web} readOnly />
          </GroupSectionWithEditInvitation>
        )
      case 'groupSignedNotes':
        return <GroupSignedNotes key={sectionName} group={group} />
      case 'groupChildGroups':
        return <GroupChildGroups key={sectionName} groupId={group.id} />
      case 'groupRelatedInvitations':
        return <GroupRelatedInvitations key={sectionName} group={group} />
      case 'groupEmergencyShutdown':
        return (
          <GroupRestrictGroup
            key={sectionName}
            group={group}
            setIsGroupRestricted={setIsGroupRestricted}
          />
        )
      default:
        return null
    }
  }

  const getMessageMemberInvitations = async () => {
    try {
      const messageAllMembersInvitationId = `${group.domain}/-/Message`
      const messageSingleMemberInvitationId = `${group.id}/-/Message`
      const addRemoveMembersInvitationId = `${group.id}/-/Members`

      const result = await Promise.all([
        api.getInvitationById(messageAllMembersInvitationId, null, { invitee: true }),
        api.getInvitationById(messageSingleMemberInvitationId, undefined, {
          invitee: true,
        }),
        api.getInvitationById(addRemoveMembersInvitationId, undefined, { invitee: true }),
      ])
      if (result?.length) {
        setMessageAllMembersInvitation(result[0])
        setMessageSingleMemberInvitation(result[1])
        setAddRemoveMembersInvitaiton(result[2])
      }
    } catch (error) {
      /* empty */
    }
  }

  const getInvitationsByReplyGroup = async () => {
    try {
      const result = await api.get('/invitations', {
        'edit.group.id': group.id,
        details: 'writable',
      })
      const writableInvitations = (result.invitations ?? []).filter(
        (invitation) =>
          invitation.details?.writable &&
          Object.values(invitation.edit?.content ?? {}).some((p) => p.value?.param)
      )
      setEditGroupInvitations(writableInvitations)
    } catch (error) {
      promptError(error.message)
    }
  }

  useEffect(() => {
    if (!group) return
    getMessageMemberInvitations()
    getInvitationsByReplyGroup()
    $('[data-toggle="tooltip"]').tooltip({ html: true })
  }, [group])

  return (
    <div className={styles.groupWithInvitation}>
      <div className={styles.groupDescription}>
        <Markdown text={group.description} />
      </div>
      {isGroupRestricted && <Alert color="danger">This venue is currently shut down.</Alert>}
      <div className={styles.invitationMeta}>
        <span className="date item">
          <Icon name="calendar" />
          <span>
            Created:{' '}
            <span data-toggle="tooltip" data-placement="top" title={group.cdate}>
              {formatDateTime(group.cdate)}
            </span>
            , Last Modified:{' '}
            <span data-toggle="tooltip" data-placement="top" title={group.mdate}>
              {formatDateTime(group.mdate)}
            </span>
          </span>
        </span>
        {group.readers && (
          <span
            className="readers item"
            data-toggle="tooltip"
            data-placement="top"
            title={`Visible to <br/>${group.readers.join(',<br/>')}`}
          >
            <Icon name="eye-open" />
            {group.readers.map((reader) => prettyId(reader, true)).join(', ')}
          </span>
        )}
        <span className="item">
          <Icon name="duplicate" />
          <Link href={`/group/revisions?id=${group.id}`}>Revisions</Link>
        </span>
      </div>

      <ConsoleTabs
        defaultActiveTabId={groupTabsConfig(group)[0].id}
        tabs={groupTabsConfig(group).map((tabConfig) => ({
          ...tabConfig,
          content: tabConfig.sections.map((section) => renderSection(section)),
          visible: true,
        }))}
      />
    </div>
  )
}

export default GroupWithInvitation
