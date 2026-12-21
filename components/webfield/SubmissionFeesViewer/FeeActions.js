import { Descriptions, Flex, Input, InputNumber, Modal, Typography } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import api from '../../../lib/api-client'
import { formatDateTime, prettyId } from '../../../lib/utils'
import DatetimePicker from '../../DatetimePicker'
import LoadingIcon from '../../LoadingIcon'
import ProfileLink from '../ProfileLink'
import { DateTime, PaymentStatus, dateTimeOption, formatAmount } from './common'

const { Text } = Typography

const supportGroupId = `${process.env.SUPER_USER}/Support`

export const feeActions = [
  {
    key: 'waive',
    label: 'Waive Fee',
    isAvailable: (fee) =>
      !fee.isPaymentInvitationDeleted && !['paid', 'waived'].includes(fee.status),
  },
  {
    key: 'refund',
    label: 'Refund',
    isAvailable: (fee) => fee.status === 'paid' && Boolean(fee.payment.transactionId),
  },
  {
    key: 'changeAmount',
    label: 'Change Amount',
    isAvailable: (fee) =>
      !fee.isPaymentInvitationDeleted &&
      !fee.qualifiesForCountryWaiver &&
      fee.status === 'notExist',
  },
  {
    key: 'changeExpirationDate',
    label: 'Extend Due/Exp Date',
    isAvailable: (fee) =>
      !fee.isPaymentInvitationDeleted &&
      !fee.qualifiesForCountryWaiver &&
      ['notExist', 'pending'].includes(fee.status),
  },
]

export const FeeActionModal = ({
  action,
  fee,
  metaInvitationId,
  profileId,
  onClose,
  onDone,
}) => {
  const [comment, setComment] = useState('')
  const [newAmount, setNewAmount] = useState(null)
  const [newDate, setNewDate] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const newAmountInCents = newAmount === null ? null : Math.round(newAmount * 100)
  const hasExpirationDate = Boolean(fee.expdate)
  const earliestNewDate = Math.max(Date.now(), hasExpirationDate ? fee.expdate : fee.duedate)
  const summaryItems = [
    {
      key: 'submission',
      label: 'Submission',
      children: (
        <a href={`/forum?id=${fee.noteId}`} target="_blank" rel="noopener noreferrer">
          {fee.number}: {fee.title}
        </a>
      ),
    },
    { key: 'status', label: 'Status', children: <PaymentStatus status={fee.status} /> },
    { key: 'amount', label: 'Amount', children: formatAmount(fee.amount) },
  ]

  let title
  let okText
  let fields = null
  let canSubmit = comment.trim().length > 0
  switch (action) {
    case 'waive':
      title = `Waive the Fee of Submission ${fee.number}`
      okText = 'Waive Fee'
      break
    case 'refund':
      title = `Refund the Fee of Submission ${fee.number}`
      okText = `Refund ${formatAmount(fee.amount)}`
      summaryItems.push({
        key: 'payer',
        label: 'Paid by',
        children: <ProfileLink id={fee.payer} name={prettyId(fee.payer)} />,
      })
      fields = (
        <Text>
          The amount goes back to the card it was paid with. The status changes to Refunded
          when Stripe confirms the refund.
        </Text>
      )
      break
    case 'changeAmount':
      title = `Change the Fee of Submission ${fee.number}`
      okText =
        newAmountInCents === null
          ? 'Change Amount'
          : `Change Amount to ${formatAmount(newAmountInCents)}`
      canSubmit = canSubmit && newAmountInCents !== null
      fields = (
        <Flex vertical gap={4}>
          <Text strong>New amount</Text>
          <InputNumber
            prefix="$"
            min={0}
            precision={2}
            value={newAmount}
            onChange={setNewAmount}
            style={{ width: 200 }}
          />
          <Text type="secondary">Payments started after this change use the new amount.</Text>
        </Flex>
      )
      break
    case 'changeExpirationDate':
      title = `Extend the ${hasExpirationDate ? 'Due/Exp Date' : 'Due Date'} of Submission ${fee.number}`
      okText = 'Extend Date'
      canSubmit = canSubmit && newDate > earliestNewDate
      summaryItems.push({
        key: 'duedate',
        label: 'Due date',
        children: <DateTime date={fee.duedate} />,
      })
      if (hasExpirationDate) {
        summaryItems.push({
          key: 'expdate',
          label: 'Expiration date',
          children: <DateTime date={fee.expdate} />,
        })
      }
      fields = (
        <Flex vertical gap={4}>
          <Text strong>{hasExpirationDate ? 'New due/exp date' : 'New due date'}</Text>
          <DatetimePicker
            onChange={setNewDate}
            disabledDate={(current) => current.isBefore(dayjs(earliestNewDate), 'day')}
            autoFocus={false}
          />
        </Flex>
      )
      break
    default:
      return null
  }

  const save = async () => {
    setIsSaving(true)
    const commentValue = comment.trim()
    try {
      switch (action) {
        case 'waive':
          await api.post('/payments/edits', {
            invitation: fee.invitationId,
            payment: {
              note: fee.noteId,
              amount: fee.invitationAmount,
              status: 'waived',
              signature: supportGroupId,
              content: { comment: { value: commentValue } },
            },
          })
          promptMessage(`The fee of submission ${fee.number} is waived.`)
          break
        case 'refund':
          await api.post('/transactions/refund', {
            paymentId: fee.payment.id,
            comment: commentValue,
          })
          promptMessage(
            `The refund of submission ${fee.number} is requested. The status changes to Refunded when Stripe confirms it.`
          )
          break
        case 'changeAmount': {
          const { invitations } = await api.get('/invitations', {
            id: fee.invitationId,
            expired: true,
          })
          const { edit } = invitations[0]
          await api.post('/invitations/edits', {
            invitations: metaInvitationId,
            signatures: [profileId],
            readers: [profileId],
            writers: [profileId],
            content: { comment: { value: commentValue } },
            invitation: {
              id: fee.invitationId,
              edit: { ...edit, payment: { ...edit.payment, amount: newAmountInCents } },
            },
          })
          promptMessage(
            `The fee of submission ${fee.number} is changed to ${formatAmount(newAmountInCents)}.`
          )
          break
        }
        case 'changeExpirationDate':
          await api.post('/invitations/edits', {
            invitations: metaInvitationId,
            signatures: [profileId],
            readers: [profileId],
            writers: [profileId],
            content: { comment: { value: commentValue } },
            invitation: hasExpirationDate
              ? { id: fee.invitationId, duedate: newDate, expdate: newDate }
              : { id: fee.invitationId, duedate: newDate },
          })
          promptMessage(
            hasExpirationDate
              ? `The due and expiration dates of submission ${fee.number} are extended to ${formatDateTime(newDate, dateTimeOption)}.`
              : `The due date of submission ${fee.number} is extended to ${formatDateTime(newDate, dateTimeOption)}.`
          )
          break
        default:
          break
      }
      onDone()
    } catch (apiError) {
      promptError(apiError.message)
      setIsSaving(false)
    }
  }

  return (
    <Modal
      title={title}
      open={true}
      okText={okText}
      okButtonProps={{
        disabled: !canSubmit,
        danger: action === 'refund',
        iconPlacement: 'end',
        loading: isSaving ? { icon: <LoadingIcon /> } : false,
      }}
      onOk={save}
      onCancel={onClose}
      width={{ xs: '90%', md: 600 }}
      centered
      mousePosition={{ x: 0, y: 0 }}
      zIndex={1032}
    >
      <Flex vertical gap="middle">
        <Descriptions bordered size="small" column={1} items={summaryItems} />
        {fields}
        <Flex vertical gap={4}>
          <Text strong>Comment</Text>
          <Input.TextArea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            autoSize={{ minRows: 3 }}
            maxLength={5000}
          />
        </Flex>
      </Flex>
    </Modal>
  )
}
