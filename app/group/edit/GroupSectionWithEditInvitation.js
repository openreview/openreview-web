import { CaretDownFilled } from '@ant-design/icons'
import { Button, Dropdown, Flex } from 'antd'
import { get } from 'lodash'
import { useState } from 'react'
import Markdown from '../../../components/EditorComponents/Markdown'
import InvitationEditor from '../../../components/group/InvitationEditor'
import { prettyInvitationId } from '../../../lib/utils'

export default function GroupSectionWithEditInvitation({
  group,
  editInvitations,
  reloadGroup,
  children,
}) {
  const [activeGroupInvitation, setActivateGroupInvitation] = useState(null)

  if (activeGroupInvitation)
    return (
      <Flex vertical>
        <div style={{ marginTop: '0.5rem' }}>
          <Markdown text={activeGroupInvitation?.description} />
        </div>
        <div>
          {activeGroupInvitation && (
            <InvitationEditor
              invitation={activeGroupInvitation}
              existingValue={Object.fromEntries(
                Object.keys(activeGroupInvitation.edit?.content ?? {}).map((key) => {
                  const existingFieldValue = get(
                    group,
                    activeGroupInvitation?.edit?.group?.content
                      ? ['content', key, 'value'] // editing group content
                      : [key] // editing other group info
                  )
                  return [key, existingFieldValue]
                })
              )}
              closeInvitationEditor={() => setActivateGroupInvitation(null)}
              onInvitationEditPosted={() => {
                promptMessage('Edit is posted')
                reloadGroup()
              }}
              isGroupInvitation={true}
              group={group}
            />
          )}
        </div>
      </Flex>
    )

  return (
    <Flex justify="space-between" gap="middle" style={{ marginTop: '0.25rem' }}>
      <div style={{ flexGrow: 1, minWidth: 0, maxWidth: '80%' }}>{children}</div>
      <div style={{ marginTop: '0.5rem' }}>
        {editInvitations?.length > 0 && (
          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{
              items: editInvitations.map((invitation) => ({
                key: invitation.id,
                label: prettyInvitationId(invitation.id),
              })),
              onClick: (e) => {
                setActivateGroupInvitation(
                  editInvitations.find((invitation) => invitation.id === e.key)
                )
              },
            }}
          >
            <Button type="primary" icon={<CaretDownFilled />} iconPlacement="end">
              Edit
            </Button>
          </Dropdown>
        )}
      </div>
    </Flex>
  )
}
