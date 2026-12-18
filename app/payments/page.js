'use client'

import { Button, Checkbox, Collapse, Flex, Tag, Typography } from 'antd'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { sortBy } from 'lodash'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import ErrorAlert from '../../components/ErrorAlert'
import { paymentTagStyle } from '../../components/forum/PaymentButton'
import LoadingIcon from '../../components/LoadingIcon'
import LoadingSpinner from '../../components/LoadingSpinner'
import useUser from '../../hooks/useUser'
import api from '../../lib/api-client'
import { getPaymentStatus, prettyId, prettyTasksInvitationId } from '../../lib/utils'

import styles from './Payments.module.scss'

const { Text } = Typography
const maxCheckoutCount = 25
const tagStyle = { ...paymentTagStyle, height: '1.375rem' }

dayjs.extend(relativeTime)

function getNoteStatus(note, domainGroup) {
  const venueId = note.content?.venueid?.value
  const domainContent = domainGroup?.content
  if (venueId === domainContent?.submission_venue_id?.value) return 'active'
  if (venueId === domainContent?.withdrawn_venue_id?.value) return 'withdrawn'
  if (venueId === domainContent?.desk_rejected_venue_id?.value) return 'deskRejected'
  return null
}

function VenueFees({ venue, reloadFees }) {
  const [selectedIds, setSelectedIds] = useState([])
  const [isPaying, setIsPaying] = useState(false)
  const [cancelingId, setCancelingId] = useState(null)

  const pendingFees = sortBy(venue.pending, 'number')
  const settledFees = sortBy(venue.settled, 'number')

  const selectedFees = pendingFees.filter(
    (fee) => fee.status === 'payable' && selectedIds.includes(fee.invitationId)
  )
  const totalAmount = selectedFees.reduce((sum, fee) => sum + fee.amount, 0)

  const getCheckoutLink = async () => {
    setIsPaying(true)
    const cancelUrl = window.location.href
    try {
      if (selectedFees.length === 1) {
        const [fee] = selectedFees
        const { url } = await api.post('/payments/checkout', {
          invitation: fee.invitationId,
          payment: { note: fee.noteId },
          cancelUrl,
        })
        window.location.href = url
        return
      }

      const { url, jobId } = await api.post('/payments/checkout/bulk', {
        payments: selectedFees.map((fee) => ({
          invitation: fee.invitationId,
          payment: { note: fee.noteId },
        })),
        cancelUrl,
      })

      if (url) {
        window.location.href = url
      } else {
        // api returned 202
        const waitForCheckout = async (attempt) => {
          await new Promise((resolve) => {
            setTimeout(resolve, 1000)
          })
          const job = await api.get(`/payments/checkout/${jobId}`)
          if (job.status === 'ok') return job.url
          if (job.status === 'error') {
            throw new Error(job.error?.message ?? 'The payment could not be started')
          }
          if (attempt >= 30) {
            throw new Error(
              'Starting the payment is taking longer than expected, please try again later'
            )
          }
          return waitForCheckout(attempt + 1)
        }
        window.location.href = await waitForCheckout(1)
      }
    } catch (apiError) {
      promptError(apiError.message)
      setIsPaying(false)
      setSelectedIds([])
      reloadFees()
    }
  }

  const cancelCheckout = async (fee) => {
    const paymentId = fee.payment.id
    setCancelingId(paymentId)
    try {
      await api.post(`/payments/${paymentId}/cancel`)
    } catch (apiError) {
      promptError(apiError.message)
    }
    setSelectedIds((ids) => ids.filter((id) => id !== fee.invitationId))
    await reloadFees()
    setCancelingId(null)
  }

  return (
    <Flex vertical gap="middle">
      {pendingFees.length > 0 && (
        <Flex vertical gap="small">
          <Flex justify="space-between" align="center" wrap gap="small">
            <h4>Pending</h4>
            {selectedFees.length > 0 && (
              <Flex align="center" gap="middle">
                <Text strong>Total ${(totalAmount / 100).toFixed(2)}</Text>
                <Button
                  type="primary"
                  iconPlacement="end"
                  loading={isPaying ? { icon: <LoadingIcon /> } : false}
                  onClick={getCheckoutLink}
                >
                  Pay Selected ({selectedFees.length})
                </Button>
              </Flex>
            )}
          </Flex>
          {pendingFees.map((fee) => {
            const timeToDuedate = fee.duedate - Date.now()
            let dueDateClassName = styles.dueDate
            if (timeToDuedate < 0) {
              dueDateClassName = `${styles.dueDate} ${styles.expired}`
            } else if (timeToDuedate < 3 * 24 * 60 * 60 * 1000) {
              dueDateClassName = `${styles.dueDate} ${styles.warning}`
            }
            const isInProgress = ['inProgressCancelable', 'inProgressNotCancelable'].includes(
              fee.status
            )

            return (
              <div key={fee.invitationId} className={styles.row}>
                <Flex align="start" gap="small">
                  <Checkbox
                    className={styles.checkbox}
                    checked={selectedFees.includes(fee)}
                    disabled={fee.status !== 'payable' || isPaying}
                    onChange={(e) => {
                      if (e.target.checked) {
                        if (selectedFees.length >= maxCheckoutCount) {
                          promptError(
                            `You can only pay for ${maxCheckoutCount} submissions at a time`
                          )
                          return
                        }
                        setSelectedIds((ids) => [...ids, fee.invitationId])
                        return
                      }
                      setSelectedIds((ids) => ids.filter((p) => p !== fee.invitationId))
                    }}
                    aria-label={`Select Submission ${fee.number}`}
                  />
                  <div className={styles.content}>
                    <a className={styles.title} href={`/forum?id=${fee.noteId}`}>
                      {fee.title}
                    </a>
                    <Flex className={styles.invitation} align="center" wrap gap="small">
                      <span>{fee.invitationName}</span>
                      {fee.duedate && (
                        <span className={dueDateClassName}>
                          Due:{' '}
                          {new Date(fee.duedate).toLocaleDateString('en-GB', {
                            hour: 'numeric',
                            minute: 'numeric',
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            timeZoneName: 'long',
                          })}
                        </span>
                      )}
                      {fee.status === 'disputed' && (
                        <Tag variant="outlined" style={tagStyle}>
                          Payment disputed
                        </Tag>
                      )}
                      {fee.status === 'refunded' && (
                        <Tag variant="outlined" style={tagStyle}>
                          Payment reversed
                        </Tag>
                      )}
                      {isInProgress && (
                        <Tag variant="outlined" style={tagStyle}>
                          Payment in progress
                        </Tag>
                      )}
                    </Flex>
                    {isInProgress && (
                      <Flex align="center" wrap gap="small">
                        <Text type="secondary">
                          Initiated by {prettyId(fee.payment.signature)}{' '}
                          {dayjs(fee.payment.cdate).fromNow()}
                        </Text>
                        {fee.status === 'inProgressCancelable' && (
                          <Button
                            type="link"
                            size="small"
                            iconPlacement="end"
                            loading={
                              cancelingId === fee.payment.id
                                ? { icon: <LoadingIcon /> }
                                : false
                            }
                            onClick={() => cancelCheckout(fee)}
                          >
                            Cancel Payment
                          </Button>
                        )}
                      </Flex>
                    )}
                  </div>
                </Flex>
                <Text type="secondary" style={{ whiteSpace: 'nowrap' }}>
                  ${(fee.amount / 100).toFixed(2)}
                </Text>
              </div>
            )
          })}
        </Flex>
      )}

      {settledFees.length > 0 && (
        <Flex vertical gap="small">
          <h4>Settled</h4>
          {settledFees.map((fee) => (
            <div key={fee.invitationId} className={`${styles.row} ${styles.settledRow}`}>
              <div className={styles.content}>
                <Flex align="center" wrap gap="small">
                  <a className={styles.title} href={`/forum?id=${fee.noteId}`}>
                    {fee.title}
                  </a>
                  {fee.noteStatus === 'withdrawn' && (
                    <Tag variant="outlined" style={tagStyle}>
                      Withdrawn
                    </Tag>
                  )}
                  {fee.noteStatus === 'deskRejected' && (
                    <Tag variant="outlined" style={tagStyle}>
                      Desk rejected
                    </Tag>
                  )}
                </Flex>
                <Flex className={styles.invitation} align="center" wrap gap="small">
                  <span>{fee.invitationName}</span>
                  <Tag color="#3e6775" variant="outlined" style={tagStyle}>
                    {fee.payment.status === 'paid'
                      ? 'Submission Fee Paid'
                      : 'Submission Fee Waived'}
                  </Tag>
                  <span className={styles.settledDate}>
                    {dayjs(fee.payment.mdate).format('MMMM D, YYYY')}
                    {fee.payment.status === 'paid' && ` by ${prettyId(fee.payment.signature)}`}
                  </span>
                </Flex>
              </div>
              <Text type="secondary" style={{ whiteSpace: 'nowrap' }}>
                {fee.payment.status === 'paid' && `$${(fee.payment.amount / 100).toFixed(2)}`}
              </Text>
            </div>
          ))}
        </Flex>
      )}
    </Flex>
  )
}

export default function Page() {
  const { user, isRefreshing } = useUser()
  const [venues, setVenues] = useState(null)
  const [activeDomain, setActiveDomain] = useState(null)
  const [error, setError] = useState(null)
  const router = useRouter()

  const loadPayments = async () => {
    try {
      const allInvitations = await api.getAll('/invitations', {
        invitee: true,
        type: 'payment',
        details: 'replytoNote,repliedPayments',
        expired: true,
        trash: true,
      })

      const invitationDomainsUserIsPCOf = new Set(
        allInvitations.filter((p) => p.details.writable).map((p) => p.domain)
      )
      const memberGroups = await Promise.all(
        [...invitationDomainsUserIsPCOf].map((domain) =>
          api
            .get('/groups', { member: user.id, domain, select: 'id' })
            .then((result) => result.groups)
        )
      )
      const memberGroupIds = new Set(memberGroups.flat().map((p) => p.id))

      const invitations = allInvitations
      //   .filter(
      //   (p) =>
      //     !p.details.writable ||
      //     p.invitees.some((q) => q.startsWith(`${p.domain}/`) && memberGroupIds.has(q))
      // )

      const domains = new Set(invitations.map((invitation) => invitation.domain))
      const domainGroups = Object.fromEntries(
        await Promise.all(
          [...domains].map(async (domain) => [domain, await api.getGroupById(domain)])
        )
      )

      const fees = await Promise.all(
        invitations.map(async (invitation) => {
          const note = invitation.details.replytoNote
          if (!note) return null

          const noteStatus = getNoteStatus(note, domainGroups[invitation.domain])
          const paymentStatus = await getPaymentStatus(
            invitation,
            invitation.details.repliedPayments,
            () => noteStatus === 'active'
          )
          if (!paymentStatus) return null

          return {
            ...paymentStatus,
            domain: invitation.domain,
            invitationName: prettyTasksInvitationId(invitation.id, invitation.domain),
            noteId: invitation.edit.payment.note,
            number: note.number,
            title: note.content.title.value,
            duedate: invitation.duedate,
            noteStatus,
          }
        })
      )

      const venueMap = new Map()
      fees.forEach((fee) => {
        if (!fee) return
        if (!venueMap.has(fee.domain)) {
          venueMap.set(fee.domain, { domain: fee.domain, pending: [], settled: [] })
        }
        const venue = venueMap.get(fee.domain)
        if (
          ['paid', 'waived', 'paidInvitationDeleted', 'waivedInvitationDeleted'].includes(
            fee.status
          )
        ) {
          venue.settled.push(fee)
        } else {
          venue.pending.push(fee)
        }
      })

      const loadedVenues = [...venueMap.values()].sort(
        (a, b) => Number(b.pending.length > 0) - Number(a.pending.length > 0)
      )
      setVenues(loadedVenues)
      if (!venues) setActiveDomain(loadedVenues.find((venue) => venue.pending.length)?.domain)
    } catch (apiError) {
      setError(apiError)
    }
  }

  useEffect(() => {
    if (isRefreshing) return
    if (!user) {
      router.push('/login?redirect=/payments')
      return
    }
    loadPayments()
  }, [isRefreshing])

  return (
    <>
      <header>
        <h1>Payments</h1>
      </header>
      {error && <ErrorAlert error={error} />}
      {!venues && !error && <LoadingSpinner />}
      {venues && !error && (
        <>
          {venues.length ? (
            <Collapse
              accordion
              ghost
              destroyOnHidden
              activeKey={activeDomain}
              onChange={(keys) => setActiveDomain(keys[0])}
              styles={{ header: { paddingInline: 0 }, body: { paddingInline: 0 } }}
              items={venues.map((venue) => ({
                key: venue.domain,
                label: (
                  <Flex align="baseline" wrap gap="small">
                    <h3 style={{ margin: 0 }}>{prettyId(venue.domain)}</h3>
                    <Text type="secondary">
                      {venue.pending.length
                        ? `${venue.pending.length} pending`
                        : 'All settled'}
                    </Text>
                  </Flex>
                ),
                children: <VenueFees venue={venue} reloadFees={loadPayments} />,
              }))}
            />
          ) : (
            <p className="empty-message">No payments available</p>
          )}
        </>
      )}
    </>
  )
}
