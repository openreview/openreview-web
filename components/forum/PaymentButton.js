import { Button, Tag, Tooltip } from 'antd'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { useEffect, useState } from 'react'
import useSocket from '../../hooks/useSocket'
import useUser from '../../hooks/useUser'
import api from '../../lib/api-client'
import { getPaymentStatus, prettyId } from '../../lib/utils'
import LoadingIcon from '../LoadingIcon'

dayjs.extend(relativeTime)

const buttonStyle = {
  height: 'calc(1.125rem + 8px)',
  verticalAlign: 'middle',
  fontSize: '0.75rem',
}

export const paymentTagStyle = {
  ...buttonStyle,
  display: 'inline-flex',
  alignItems: 'center',
  fontWeight: 700,
  backgroundColor: '#fff',
  borderRadius: 3,
  paddingInline: 7,
  marginInlineEnd: 0,
}

const isPaperActive = async (domain, paperVenueId) => {
  const domainGroup = await api.getGroupById(domain)
  return paperVenueId === domainGroup?.content?.submission_venue_id?.value
}

const PaymentButton = ({ forumNote }) => {
  const [isLoading, setIsLoading] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState(null)
  const { user, isRefreshing } = useUser()

  const getCheckoutLink = async () => {
    setIsLoading(true)
    try {
      const { url } = await api.post('/payments/checkout', {
        invitation: paymentStatus.invitationId,
        payment: {
          note: forumNote.id,
        },
        cancelUrl: window.location.href,
      })
      window.location.href = url
    } catch (error) {
      promptError(error.message)
      await loadPaymentInvitation()
      setIsLoading(false)
    }
  }

  const loadPaymentInvitation = async () => {
    try {
      const { invitations } = await api.get('/invitations', {
        replyForum: forumNote.id,
        type: 'payment',
        details: 'repliedPayments',
        expired: true,
      })
      const paymentInvitation = invitations[0]
      const result = await getPaymentStatus(
        paymentInvitation,
        paymentInvitation?.details?.repliedPayments,
        () => isPaperActive(paymentInvitation.domain, forumNote.content?.venueid?.value)
      )
      setPaymentStatus(result)
    } catch {
      /* empty */
    }
  }

  const cancelCheckout = async () => {
    setIsLoading(true)
    try {
      await api.post(`/payments/${paymentStatus.payment.id}/cancel`)
    } catch (error) {
      promptError(error.message)
    }
    await loadPaymentInvitation()
    setIsLoading(false)
  }

  const cancelAndGetNewCheckoutLink = async () => {
    setIsLoading(true)
    try {
      await api.post(`/payments/${paymentStatus.payment.id}/cancel`)
      const { url } = await api.post('/payments/checkout', {
        invitation: paymentStatus.invitationId,
        payment: {
          note: forumNote.id,
        },
        cancelUrl: window.location.href,
      })
      window.location.href = url
    } catch (error) {
      promptError(error.message)
      await loadPaymentInvitation()
      setIsLoading(false)
    }
  }

  useEffect(() => {
    if (isRefreshing || !user) return
    loadPaymentInvitation()
  }, [forumNote.id, isRefreshing])

  const events = useSocket(
    ['inProgressCancelable', 'inProgressNotCancelable'].includes(paymentStatus?.status)
      ? 'payment'
      : undefined,
    ['payment-updated', 'connect'],
    { id: paymentStatus?.payment?.id }
  )

  useEffect(() => {
    if (!events || isLoading) return
    loadPaymentInvitation()
  }, [events?.uniqueId])

  if (!paymentStatus) return null

  switch (paymentStatus.status) {
    case 'payable':
      return (
        <Button
          type="primary"
          size="small"
          style={buttonStyle}
          iconPlacement="end"
          loading={isLoading ? { icon: <LoadingIcon /> } : false}
          onClick={getCheckoutLink}
        >
          Pay Submission Fee (${(paymentStatus.amount / 100).toFixed(2)})
        </Button>
      )
    case 'paid':
      return (
        <Tag color="#3e6775" variant="outlined" style={paymentTagStyle}>
          Submission Fee Paid
        </Tag>
      )
    case 'waived':
      return (
        <Tag color="#3e6775" variant="outlined" style={paymentTagStyle}>
          Submission Fee Waived
        </Tag>
      )
    case 'inProgressCancelable':
      return paymentStatus.payment.signature === user?.profile?.id ? (
        <Button
          type="primary"
          size="small"
          style={buttonStyle}
          iconPlacement="end"
          loading={isLoading ? { icon: <LoadingIcon /> } : false}
          onClick={cancelAndGetNewCheckoutLink}
        >
          Continue Payment
        </Button>
      ) : (
        <Tooltip
          title={`Payment initiated by ${prettyId(paymentStatus.payment.signature)} ${dayjs(paymentStatus.payment.cdate).fromNow()}`}
        >
          <Button
            color="primary"
            variant="outlined"
            size="small"
            style={buttonStyle}
            iconPlacement="end"
            loading={isLoading ? { icon: <LoadingIcon /> } : false}
            onClick={cancelCheckout}
          >
            Cancel Payment
          </Button>
        </Tooltip>
      )
    case 'inProgressNotCancelable':
      return (
        <Tooltip
          title={`Payment initiated by ${prettyId(paymentStatus.payment.signature)} ${dayjs(paymentStatus.payment.cdate).fromNow()}`}
        >
          <Button type="primary" size="small" style={buttonStyle} disabled>
            Payment in Progress
          </Button>
        </Tooltip>
      )
    case 'disputed':
    case 'refunded':
      return (
        <Tooltip title="Contact OpenReview Support about this fee.">
          <Button type="primary" size="small" style={buttonStyle} disabled>
            {paymentStatus.status === 'disputed' ? 'Payment Disputed' : 'Payment Reversed'}
          </Button>
        </Tooltip>
      )
    default:
      return null
  }
}

export default PaymentButton
