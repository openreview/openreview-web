'use client'

import { UserOutlined } from '@ant-design/icons'
import { Button, Col, Divider, Flex, Input, Row, Typography } from 'antd'
import { uniqBy } from 'lodash'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import api from '../../../lib/api-client'
import { prettyId } from '../../../lib/utils'

const { Link, Text } = Typography

const isVenueGroup = (groupId) => !groupId.startsWith('~') && !groupId.includes('@')

const PreviousImpersonationList = ({
  previousImpersonations,
  setPreviousImpersonations,
  user,
  impersonateUser,
  setError,
}) => {
  useEffect(() => {
    try {
      const userList = localStorage.getItem(`${user.profile.id}|impersonatedUsers`)
      setPreviousImpersonations(JSON.parse(userList ?? []))
    } catch (_error) {
      setPreviousImpersonations([])
    }
  }, [user])

  if (previousImpersonations?.length <= 0) return null
  return (
    <>
      <Divider />
      <h4>Previous Impersonations</h4>
      <Flex vertical gap="small">
        {previousImpersonations.map((impersonation) => {
          const { groupId, note } =
            typeof impersonation === 'string' ? { groupId: impersonation } : impersonation
          return (
            <div key={groupId}>
              <Link
                href="#"
                role="button"
                onClick={(e) => {
                  e.preventDefault()
                  setError(null)
                  impersonateUser(groupId, note)
                }}
              >
                {isVenueGroup(groupId) ? prettyId(groupId) : groupId}
              </Link>
              {note && <Text>{` - ${note}`}</Text>}
            </div>
          )
        })}
      </Flex>
    </>
  )
}

export default function Impersonate({ user }) {
  const [error, setError] = useState(null)
  const [userId, setUserId] = useState('')
  const [impersonateNote, setImpersonateNote] = useState('')
  const [previousImpersonations, setPreviousImpersonations] = useState([])
  const router = useRouter()

  const impersonateUser = async (groupId, note) => {
    try {
      await api.post('/impersonate', { groupId })
      const trimmedList = uniqBy(
        [
          { groupId, note },
          ...previousImpersonations.map((p) => (typeof p === 'string' ? { groupId: p } : p)),
        ].slice(0, 10),
        'groupId'
      )

      localStorage.setItem(`${user.profile.id}|impersonatedUsers`, JSON.stringify(trimmedList))
      router.replace(
        isVenueGroup(groupId) ? `/group?id=${encodeURIComponent(groupId)}` : '/profile'
      )
      router.refresh()
    } catch (apiError) {
      setError(apiError)
      promptError(apiError.message)
    }
  }

  const handleSubmit = () => {
    setError(null)
    impersonateUser(userId, impersonateNote.trim())
  }

  return (
    <>
      <Row gutter={[8, 8]}>
        <Col xs={24} sm={18}>
          <Flex vertical gap="small">
            <Input
              prefix={<UserOutlined />}
              placeholder="john@example.com, ~Jane_Doe1"
              status={error ? 'error' : undefined}
              value={userId}
              onChange={(e) => setUserId(e.target.value.trim())}
            />
            <Input
              placeholder="user role or purpose of impersonation"
              maxLength={45}
              value={impersonateNote}
              onChange={(e) => setImpersonateNote(e.target.value)}
            />
          </Flex>
        </Col>
        <Col xs={24} sm={6}>
          <Button type="primary" block disabled={userId.length < 3} onClick={handleSubmit}>
            Impersonate
          </Button>
        </Col>
      </Row>
      <PreviousImpersonationList
        previousImpersonations={previousImpersonations}
        setPreviousImpersonations={setPreviousImpersonations}
        user={user}
        impersonateUser={impersonateUser}
        setError={setError}
      />
    </>
  )
}
