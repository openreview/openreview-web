import { Descriptions, Flex, Input, InputNumber, Modal, Typography } from 'antd'
import dayjs from 'dayjs'
import { useState } from 'react'
import api from '../../../lib/api-client'
import { formatDateTime, getExistingPaymentsStatus, prettyId } from '../../../lib/utils'
import DatetimePicker from '../../DatetimePicker'
import LoadingIcon from '../../LoadingIcon'
import ProfileLink from '../ProfileLink'
import { DateTime, PaymentStatus, dateTimeOption, formatAmount } from './common'

const { Text } = Typography

const supportGroupId = `${process.env.SUPER_USER}/Support`

const FeeModal = ({
  fee,
  title,
  okText,
  danger = false,
  extraItems = [],
  canSubmit = true,
  onSave,
  onClose,
  onDone,
  children,
}) => {
  const [comment, setComment] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const commentValue = comment.trim()

  const save = async () => {
    setIsSaving(true)
    try {
      await onSave(commentValue)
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
        disabled: !commentValue || !canSubmit,
        danger,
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
        <Descriptions
          bordered
          size="small"
          column={1}
          items={[
            {
              key: 'submission',
              label: 'Submission',
              children: (
                <a href={`/forum?id=${fee.noteId}`} target="_blank" rel="noopener noreferrer">
                  {fee.number}: {fee.title}
                </a>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              children: <PaymentStatus status={fee.status} />,
            },
            { key: 'amount', label: 'Amount', children: formatAmount(fee.amount) },
            ...extraItems,
          ]}
        />
        {children}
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

const WaiveFeeModal = ({ fee, onClose, onDone }) => {
  const waiveFee = async (comment) => {
    const { payments } = await api.get('/payments', { invitation: fee.invitationId })
    const latestFeeStatus = getExistingPaymentsStatus(payments)
    if (
      latestFeeStatus.status !== fee.status ||
      latestFeeStatus.payment?.id !== fee.payment?.id
    ) {
      throw new Error(
        `The payment status of submission ${fee.number} has been modified since you opened it. Please refresh the page and try again.`
      )
    }
    await api.post('/payments/edits', {
      invitation: fee.invitationId,
      payment: {
        note: fee.noteId,
        amount: fee.invitationAmount,
        status: 'waived',
        signature: supportGroupId,
        content: { comment: { value: comment } },
      },
    })
    promptMessage(`The fee of submission ${fee.number} is waived.`)
  }

  return (
    <FeeModal
      fee={fee}
      title={`Waive the Fee of Submission ${fee.number}`}
      okText="Waive Fee"
      onSave={waiveFee}
      onClose={onClose}
      onDone={onDone}
    />
  )
}

const RefundFeeModal = ({ fee, onClose, onDone }) => {
  const refundFee = async (comment) => {
    await api.post('/transactions/refund', { paymentId: fee.payment.id, comment })
    promptMessage(
      `The refund of submission ${fee.number} is requested. The status changes to Refunded when Stripe confirms it.`
    )
  }

  return (
    <FeeModal
      fee={fee}
      title={`Refund the Fee of Submission ${fee.number}`}
      okText={`Refund ${formatAmount(fee.amount)}`}
      danger
      extraItems={[
        {
          key: 'payer',
          label: 'Paid by',
          children: <ProfileLink id={fee.payer} name={prettyId(fee.payer)} />,
        },
      ]}
      onSave={refundFee}
      onClose={onClose}
      onDone={onDone}
    >
      <Text>
        The amount goes back to the card it was paid with. The status changes to Refunded when
        Stripe confirms the refund.
      </Text>
    </FeeModal>
  )
}

const ChangeFeeAmountModal = ({ fee, metaInvitationId, profileId, onClose, onDone }) => {
  const [newAmount, setNewAmount] = useState(null)
  const newAmountInCents = newAmount === null ? null : Math.round(newAmount * 100)

  const changeAmount = async (comment) => {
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
      content: { comment: { value: comment } },
      invitation: {
        id: fee.invitationId,
        edit: { ...edit, payment: { ...edit.payment, amount: newAmountInCents } },
      },
    })
    promptMessage(
      `The fee of submission ${fee.number} is changed to ${formatAmount(newAmountInCents)}.`
    )
  }

  return (
    <FeeModal
      fee={fee}
      title={`Change the Fee of Submission ${fee.number}`}
      okText={
        newAmountInCents === null
          ? 'Change Amount'
          : `Change Amount to ${formatAmount(newAmountInCents)}`
      }
      canSubmit={newAmountInCents !== null}
      onSave={changeAmount}
      onClose={onClose}
      onDone={onDone}
    >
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
    </FeeModal>
  )
}

const ExtendFeeDateModal = ({ fee, metaInvitationId, profileId, onClose, onDone }) => {
  const [newDate, setNewDate] = useState(null)
  const hasExpirationDate = Boolean(fee.expdate)
  const earliestNewDate = Math.max(Date.now(), hasExpirationDate ? fee.expdate : fee.duedate)

  const extendDate = async (comment) => {
    await api.post('/invitations/edits', {
      invitations: metaInvitationId,
      signatures: [profileId],
      readers: [profileId],
      writers: [profileId],
      content: { comment: { value: comment } },
      invitation: hasExpirationDate
        ? { id: fee.invitationId, duedate: newDate, expdate: newDate }
        : { id: fee.invitationId, duedate: newDate },
    })
    promptMessage(
      hasExpirationDate
        ? `The due and expiration dates of submission ${fee.number} are extended to ${formatDateTime(newDate, dateTimeOption)}.`
        : `The due date of submission ${fee.number} is extended to ${formatDateTime(newDate, dateTimeOption)}.`
    )
  }

  return (
    <FeeModal
      fee={fee}
      title={`Extend the ${hasExpirationDate ? 'Due/Exp Date' : 'Due Date'} of Submission ${fee.number}`}
      okText="Extend Date"
      extraItems={[
        { key: 'duedate', label: 'Due date', children: <DateTime date={fee.duedate} /> },
        ...(hasExpirationDate
          ? [
              {
                key: 'expdate',
                label: 'Expiration date',
                children: <DateTime date={fee.expdate} />,
              },
            ]
          : []),
      ]}
      canSubmit={newDate > earliestNewDate}
      onSave={extendDate}
      onClose={onClose}
      onDone={onDone}
    >
      <Flex vertical gap={4}>
        <Text strong>{hasExpirationDate ? 'New due/exp date' : 'New due date'}</Text>
        <DatetimePicker
          onChange={setNewDate}
          disabledDate={(current) => current.isBefore(dayjs(earliestNewDate), 'day')}
          autoFocus={false}
        />
      </Flex>
    </FeeModal>
  )
}

export const feeActions = [
  {
    key: 'waive',
    label: 'Waive Fee',
    ActionModal: WaiveFeeModal,
    isAvailable: (fee) =>
      !fee.isPaymentInvitationDeleted && !['paid', 'waived', 'pending'].includes(fee.status),
  },
  {
    key: 'refund',
    label: 'Refund',
    ActionModal: RefundFeeModal,
    isAvailable: (fee) => fee.status === 'paid' && Boolean(fee.payment.transactionId),
  },
  {
    key: 'changeAmount',
    label: 'Change Amount',
    ActionModal: ChangeFeeAmountModal,
    isAvailable: (fee) =>
      !fee.isPaymentInvitationDeleted &&
      !fee.qualifiesForCountryWaiver &&
      fee.status === 'notExist',
  },
  {
    key: 'changeExpirationDate',
    label: 'Extend Due/Exp Date',
    ActionModal: ExtendFeeDateModal,
    isAvailable: (fee) =>
      !fee.isPaymentInvitationDeleted &&
      !fee.qualifiesForCountryWaiver &&
      ['notExist', 'pending'].includes(fee.status),
  },
]
