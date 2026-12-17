'use client'

import { useRouter } from 'next/navigation'
import { stringify } from 'query-string'
import { useEffect, useState } from 'react'
import EditBanner from '../../../components/EditBanner'
import EditHistoryWithAfter from '../../../components/EditHistoryWithAfter'
import ErrorDisplay from '../../../components/ErrorDisplay'
import LoadingSpinner from '../../../components/LoadingSpinner'
import useUser from '../../../hooks/useUser'
import api from '../../../lib/api-client'
import { invitationModeToggle } from '../../../lib/banner-links'
import { prettyId } from '../../../lib/utils'
import CommonLayout from '../../CommonLayout'

import styles from '../Invitation.module.scss'

export default function InvitationRevisions({ id, query }) {
  const [invitation, setInvitation] = useState(null)
  const [error, setError] = useState(null)
  const { user, isRefreshing } = useUser()
  const router = useRouter()

  const loadInvitation = async () => {
    try {
      const invitationObj = await api.getInvitationById(id)
      if (invitationObj) {
        if (invitationObj.details?.writable) {
          setInvitation(invitationObj)
        } else if (!user) {
          router.replace(
            `/login?redirect=/invitation/revisions?${encodeURIComponent(stringify(query))}`
          )
        } else {
          // User is a reader, not a writer of the invitation, so redirect to edit mode
          router.replace(`/invitation/edit?id=${id}`)
        }
      } else {
        setError('Invitation not found')
      }
    } catch (apiError) {
      if (apiError.name === 'ForbiddenError') {
        if (!user) {
          router.replace(
            `/login?redirect=/invitation/revisions?${encodeURIComponent(stringify(query))}`
          )
        } else {
          setError("You don't have permission to read this invitation")
        }
        return
      }
      setError(apiError.message)
    }
  }

  useEffect(() => {
    if (isRefreshing) return
    loadInvitation()
  }, [id, isRefreshing])

  if (error) return <ErrorDisplay message={error} />
  if (!invitation)
    return (
      <CommonLayout>
        <LoadingSpinner />
      </CommonLayout>
    )

  const editBanner = (
    <EditBanner>{invitationModeToggle('revisions', invitation.id)}</EditBanner>
  )

  return (
    <CommonLayout banner={null} editBanner={editBanner}>
      <div className={styles.group}>
        <div id="header">
          <h1>{prettyId(invitation.id)} Invitation Edit History</h1>
        </div>
        <EditHistoryWithAfter key={query.sort} invitation={invitation} setError={setError} />
      </div>
    </CommonLayout>
  )
}
