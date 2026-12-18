import { CalendarOutlined, CopyOutlined, LockOutlined } from '@ant-design/icons'
import {
  Badge,
  Button,
  Col,
  Collapse,
  Descriptions,
  Flex,
  Input,
  Modal,
  Row,
  Select,
  Statistic,
  Table,
  Tag,
  Timeline,
  Tooltip,
  Typography,
} from 'antd'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { countBy, groupBy, keyBy, orderBy, sortBy, sumBy, uniqBy, upperFirst } from 'lodash'
import { useContext, useEffect, useState } from 'react'
import useUser from '../../hooks/useUser'
import api from '../../lib/api-client'
import { getNoteContentValues } from '../../lib/forum-utils'
import {
  formatDateTime,
  getExistingPaymentsStatus,
  getNumberFromGroup,
  inflect,
  prettyId,
} from '../../lib/utils'
import ErrorAlert from '../ErrorAlert'
import LoadingSpinner from '../LoadingSpinner'
import WebFieldContext from '../WebFieldContext'
import BasicHeader from './BasicHeader'
import ProfileLink from './ProfileLink'

dayjs.extend(relativeTime)

const { Text } = Typography

const paymentStatuses = [
  { value: 'paid', label: 'Paid', color: '#1d7f5f' },
  { value: 'waived', label: 'Waived', color: '#6f9fe8' },
  { value: 'pending', label: 'In progress', color: '#df9414' },
  { value: 'disputed', label: 'Disputed', color: '#b5342a' },
  { value: 'refunded', label: 'Refunded', color: '#9a6fc4' },
  { value: 'notExist', label: 'Unpaid', color: '#c6c6c6' },
]

const dateTimeOption = {
  minute: 'numeric',
  second: undefined,
  locale: 'en-GB',
}

const formatAmount = (amount) =>
  (amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

const formatTotalAmount = (items) => {
  if (!items.length) return formatAmount(0)
  const itemsByAmountMap = groupBy(items, 'amount')
  const amounts = Object.values(itemsByAmountMap).map(
    (p) => `${p.length} × ${formatAmount(p[0].amount)}`
  )
  return `${amounts.join(' + ')} = ${formatAmount(sumBy(items, 'amount'))}`
}

const DateTime = ({ date }) => (
  <>
    {formatDateTime(date, dateTimeOption)} ({dayjs(date).fromNow()})
  </>
)

const PaymentStatus = ({ status }) => {
  const { label, color } = paymentStatuses.find((p) => p.value === status)
  return <Badge color={color} text={label} />
}

const LabelWithTooltip = ({ label, tooltip }) => (
  <Tooltip title={tooltip} styles={{ root: { maxWidth: 360 } }}>
    <span style={{ textDecoration: 'underline dotted', cursor: 'help' }}>{label}</span>
  </Tooltip>
)

const AmountStatistic = ({ title, amount, calculation }) => (
  <Statistic
    title={<LabelWithTooltip label={title} tooltip={calculation} />}
    value={formatAmount(amount)}
  />
)

const ActiveCount = ({ label, countByStatus }) => (
  <div>
    <LabelWithTooltip
      label={label}
      tooltip={['active', 'not open yet', 'expired', 'withdrawn', 'desk rejected', 'deleted']
        .filter((p) => countByStatus[p])
        .map((p) => `${countByStatus[p]} ${p}`)
        .join(', ')}
    />
    <div>
      <Text strong style={{ fontSize: '1.25rem' }}>
        {countByStatus.active ?? 0}
      </Text>
    </div>
  </div>
)

const IncomeOverview = ({ fees }) => {
  const paidPayments = fees.flatMap((p) => p.payments).filter((p) => p.status === 'paid')
  const pendingFees = fees.filter((p) => p.status === 'pending')
  const unpaidFees = fees.filter((p) => p.status === 'notExist')

  const transactions = uniqBy(
    fees.flatMap((p) => p.transactions),
    'id'
  )
  const transactionsWithFee = transactions.filter((p) => p.processorFee !== null)
  const transactionsWithUnknownFee = transactions.filter(
    (p) => p.status === 'completed' && p.processorFee === null
  )

  const collectedAmount = sumBy(paidPayments, 'amount')
  const processorFeeAmount = sumBy(transactionsWithFee, 'processorFee')
  const collectedAfterFeesAmount = collectedAmount - processorFeeAmount
  const pendingAmount = sumBy(pendingFees, 'amount')
  const unpaidAmount = sumBy(unpaidFees, 'amount')
  const outstandingAmount = pendingAmount + unpaidAmount
  const projectedAmount = collectedAmount + outstandingAmount

  return (
    <Flex wrap gap="large">
      <AmountStatistic
        title="Collected"
        amount={collectedAmount}
        calculation={`Paid: ${formatTotalAmount(paidPayments)}`}
      />
      <AmountStatistic
        title="Processor Fees"
        amount={processorFeeAmount}
        calculation={
          <>
            <div>
              Charged by the processor on{' '}
              {inflect(transactionsWithFee.length, 'transaction', 'transactions', true)},
              including refunded ones
            </div>
            {transactionsWithUnknownFee.length > 0 && (
              <div>
                Not known yet for{' '}
                {inflect(
                  transactionsWithUnknownFee.length,
                  'transaction',
                  'transactions',
                  true
                )}
              </div>
            )}
          </>
        }
      />
      <AmountStatistic
        title="Collected After Fees"
        amount={collectedAfterFeesAmount}
        calculation={`${formatAmount(collectedAmount)} - ${formatAmount(processorFeeAmount)} = ${formatAmount(collectedAfterFeesAmount)}`}
      />
      <AmountStatistic
        title="Outstanding"
        amount={outstandingAmount}
        calculation={
          <>
            <div>In progress: {formatTotalAmount(pendingFees)}</div>
            <div>Unpaid: {formatTotalAmount(unpaidFees)}</div>
            <div>
              {formatAmount(pendingAmount)} + {formatAmount(unpaidAmount)} ={' '}
              {formatAmount(outstandingAmount)}
            </div>
          </>
        }
      />
      <AmountStatistic
        title="Projected Total (if all fees are paid, before fees)"
        amount={projectedAmount}
        calculation={`Collected ${formatAmount(collectedAmount)} + Outstanding ${formatAmount(outstandingAmount)} = ${formatAmount(projectedAmount)}`}
      />
    </Flex>
  )
}

const PaymentOverview = ({ fees, submissionCountByStatus, invitationCountByStatus }) => {
  const countByStatus = countBy(fees, 'status')

  return (
    <Flex vertical gap="small">
      <Flex>
        {paymentStatuses
          .filter((p) => countByStatus[p.value])
          .map(({ value, label, color }) => (
            <Tooltip key={value} title={`${label}: ${countByStatus[value]}`}>
              <div
                style={{
                  flexGrow: countByStatus[value],
                  minWidth: 6,
                  height: 16,
                  borderRadius: 0,
                  backgroundColor: color,
                }}
              />
            </Tooltip>
          ))}
      </Flex>
      <Flex wrap justify="space-between" gap="large">
        <Flex wrap gap="large">
          {paymentStatuses.map(({ value, label, color }) => (
            <div key={value}>
              <Badge color={color} text={label} />
              <div>
                <Text strong style={{ fontSize: '1.25rem' }}>
                  {countByStatus[value] ?? 0}
                </Text>{' '}
                <Text type="secondary">
                  {fees.length
                    ? `${(((countByStatus[value] ?? 0) * 100) / fees.length).toFixed(2)}%`
                    : null}
                </Text>
              </div>
            </div>
          ))}
        </Flex>
        <Flex wrap gap="large">
          {submissionCountByStatus && (
            <ActiveCount label="Active Submissions" countByStatus={submissionCountByStatus} />
          )}
          <ActiveCount
            label="Active Payment Invitations"
            countByStatus={invitationCountByStatus}
          />
        </Flex>
      </Flex>
    </Flex>
  )
}

const DetailsSection = ({ title, items }) => (
  <div>
    <h4>{title}</h4>
    <Descriptions
      bordered
      size="small"
      column={1}
      styles={{ content: { wordBreak: 'break-word' } }}
      items={items.filter((p) => p.children !== null)}
    />
  </div>
)

const ReferenceId = ({ id }) => (
  <Text
    copyable={{ icon: [<CopyOutlined key="copy" />, <CopyOutlined key="copied" />] }}
    style={{ wordBreak: 'break-all' }}
  >
    {id}
  </Text>
)

const TransactionDetails = ({ transaction, paymentEdits }) => {
  const { refunds, disputes, payments, sessionId, paymentIntentId, chargeId } = transaction
  const paymentsByIdMap = keyBy(payments, 'id')
  const transactionEdits = paymentEdits.filter((p) => paymentsByIdMap[p.payment.id])
  const historyItems = transactionEdits.map(({ id, tcdate, payment }) => ({
    key: id,
    label: payment.status === 'pending' ? 'Started' : upperFirst(payment.status),
    color: paymentStatuses.find((p) => p.value === payment.status)?.color ?? '#c6c6c6',
    date: tcdate,
  }))
  const isPending = transactionEdits.at(-1)?.payment.status === 'pending'
  if (isPending && transaction.expiresAt) {
    historyItems.push({
      key: 'expiration',
      label: 'Expires if not paid',
      color: '#c6c6c6',
      date: transaction.expiresAt,
    })
  }

  return (
    <Flex vertical gap="small">
      <Text strong style={{ fontSize: '1.5rem' }}>
        {formatAmount(transaction.amountGross)}
      </Text>

      {historyItems.length > 0 && (
        <div>
          <h4>History</h4>
          <Timeline
            styles={{ item: { minHeight: 0, paddingBottom: 4 } }}
            items={historyItems.map(({ key, label, color, date }) => ({
              key,
              color,
              content: (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 16,
                    paddingBottom: 4,
                    borderBottom: '1px solid #ddd',
                  }}
                >
                  {label}
                  <Tooltip title={dayjs(date).fromNow()}>
                    <Text type="secondary" style={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(date, { ...dateTimeOption, second: '2-digit' })}
                    </Text>
                  </Tooltip>
                </div>
              ),
            }))}
          />
        </div>
      )}

      <div>
        <h4>Submissions</h4>
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={payments}
          columns={[
            { title: '#', dataIndex: 'number' },
            {
              title: 'Submission',
              dataIndex: 'title',
              render: (title, payment) => (
                <a
                  href={`/forum?id=${payment.note}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {title}
                </a>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              render: (status) =>
                status === 'expired' ? 'Expired' : <PaymentStatus status={status} />,
            },
            { title: 'Amount', dataIndex: 'amount', align: 'right', render: formatAmount },
          ]}
        />
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <DetailsSection
            title="Amounts"
            items={[
              { label: 'Total', children: formatAmount(transaction.amountGross) },
              {
                label: 'Processor fee',
                children:
                  transaction.processorFee === null
                    ? null
                    : formatAmount(transaction.processorFee),
              },
              {
                label: 'Net',
                children:
                  transaction.amountNet === null ? null : formatAmount(transaction.amountNet),
              },
              {
                label: 'Refunded',
                children:
                  transaction.amountRefunded > 0
                    ? formatAmount(transaction.amountRefunded)
                    : null,
              },
            ]}
          />
        </Col>
        <Col xs={24} md={12}>
          <DetailsSection
            title="Payer"
            items={[
              {
                label: 'Started by',
                children: (
                  <ProfileLink id={transaction.payer} name={prettyId(transaction.payer)} />
                ),
              },
              { label: 'Payment email', children: transaction.payerEmail },
            ]}
          />
        </Col>
      </Row>

      {refunds.length + disputes.length > 0 && (
        <div>
          <h4>Refunds and Disputes</h4>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
            dataSource={[
              ...refunds.map((p) => ({
                ...p,
                type: 'Refund',
                id: p.refundId,
                number: paymentsByIdMap[p.reference]?.number,
              })),
              ...disputes.map((p) => ({
                ...p,
                type: 'Dispute',
                id: p.disputeId,
                number: payments.map((q) => q.number).join(', '),
              })),
            ]}
            columns={[
              { title: 'Type', dataIndex: 'type' },
              { title: '#', dataIndex: 'number' },
              {
                title: 'Status',
                dataIndex: 'status',
                render: (status) => upperFirst(status).replaceAll('_', ' '),
              },
              { title: 'Amount', dataIndex: 'amount', align: 'right', render: formatAmount },
              {
                title: 'ID',
                dataIndex: 'id',
                render: (id) => <ReferenceId id={id} />,
              },
            ]}
          />
        </div>
      )}

      <DetailsSection
        title="Reference"
        items={[
          {
            label: (
              <LabelWithTooltip
                label="Transaction ID"
                tooltip="OpenReview's record of this payment and the submissions it covers"
              />
            ),
            children: <ReferenceId id={transaction.id} />,
          },
          {
            label: (
              <LabelWithTooltip
                label="Payment intent ID"
                tooltip="Stripe's record of this payment, including its charges and refunds. Use it to find the payment in Stripe."
              />
            ),
            children: paymentIntentId ? <ReferenceId id={paymentIntentId} /> : null,
          },
          {
            label: (
              <LabelWithTooltip
                label="Charge ID"
                tooltip="The charge made to the payer's card. Trying again after a declined card creates a new charge, this is the latest one."
              />
            ),
            children: chargeId ? <ReferenceId id={chargeId} /> : null,
          },
          {
            label: (
              <LabelWithTooltip
                label="Session ID"
                tooltip="The Stripe payment page opened for this payment. It is the only Stripe ID of a payment which is not completed."
              />
            ),
            children: sessionId ? <ReferenceId id={sessionId} /> : null,
          },
        ]}
      />
    </Flex>
  )
}

// #region config docs
/** SubmissionFeesViewer config doc
 *
 * @typedef {Object} SubmissionFeesViewerConfig
 *
 * @property {Object} header optional
 */

/**
 * @name SubmissionFeesViewerConfig.header
 * @description Title and instructions (markdown) of the page. The fees are the ones created by the invitation the component is added to.
 * @type {Object}
 * @default { title: 'Submission Fees' }
 * @example
 * {
 *  "title": "Submission Fees",
 *  "instructions": "some **instructions**"
 * }
 */
// #endregion

const SubmissionFeesViewer = () => {
  const { header, entity: invitation, domainContent } = useContext(WebFieldContext)
  const { isRefreshing } = useUser()
  const [fees, setFees] = useState(null)
  const [canReadTransactions, setCanReadTransactions] = useState(false)
  const [invitationCountByStatus, setInvitationCountByStatus] = useState({})
  const [submissionCountByStatus, setSubmissionCountByStatus] = useState(null)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filters, setFilters] = useState({ term: '', status: 'All' })
  const [pageNumber, setPageNumber] = useState(1)
  const [feeToView, setFeeToView] = useState(null)

  const venueId = invitation.domain

  const loadFees = async () => {
    const {
      submission_id: submissionId,
      submission_name: submissionName,
      withdrawn_venue_id: withdrawnVenueId,
      desk_rejected_venue_id: deskRejectedVenueId,
    } = getNoteContentValues(domainContent)

    try {
      const getInvitationsP = api.getAll('/invitations', {
        invitation: invitation.id,
        type: 'payment',
        expired: true,
        trash: true,
        select: 'id,cdate,ddate,expdate,content.amount,edit.payment.note',
      })

      const getPaymentsP = api.getAll(
        '/payments',
        { parentInvitations: invitation.id },
        { resultsKey: 'payments' }
      )
      const getNotesP = api.getAll('/notes', {
        invitation: submissionId,
        domain: venueId,
        select: 'id,content.title,content.venueid',
      })
      // only support can read transactions
      const getTransactionsP = api
        .getAll('/transactions', { domain: venueId }, { resultsKey: 'transactions' })
        .catch((apiError) => {
          if (apiError.name === 'ForbiddenError') return null
          throw apiError
        })

      const [invitations, payments, notes, transactions] = await Promise.all([
        getInvitationsP,
        getPaymentsP,
        getNotesP,
        getTransactionsP,
      ])

      const notesByIdMap = keyBy(notes, 'id')
      const submissions = invitations.map(({ id, ddate, content, edit }) => {
        const noteId = edit.payment.note
        const note = notesByIdMap[noteId]
        const noteVenueId = note?.content.venueid?.value
        const number = getNumberFromGroup(id, submissionName)
        return {
          noteId,
          number,
          title: note?.content.title?.value ?? `Submission ${number}`,
          feeAmount: content.amount.value,
          isPaymentInvitationDeleted: Boolean(ddate),
          isWithdrawn: noteVenueId === withdrawnVenueId,
          isDeskRejected: noteVenueId === deskRejectedVenueId,
        }
      })

      const submissionsByNoteIdMap = keyBy(submissions, 'noteId')
      const paymentsWithTitle = payments.map((p) => {
        const { number, title } = submissionsByNoteIdMap[p.note] ?? {}
        return { ...p, number, title }
      })

      const paymentsByTransactionIdMap = groupBy(paymentsWithTitle, 'transactionId')
      const transactionsByIdMap = keyBy(
        (transactions ?? []).map((transaction) => ({
          ...transaction,
          payments: sortBy(paymentsByTransactionIdMap[transaction.id], 'number'),
        })),
        'id'
      )

      const paymentsByNoteIdMap = groupBy(paymentsWithTitle, 'note')
      const submissionFees = submissions.map((submission) => {
        const notePayments = paymentsByNoteIdMap[submission.noteId] ?? []
        const noteTransactions = notePayments
          .map((p) => transactionsByIdMap[p.transactionId])
          .filter(Boolean)
        const { status, payment } = getExistingPaymentsStatus(notePayments)
        return {
          ...submission,
          status,
          payments: notePayments,
          payer: status === 'waived' ? null : payment?.signature,
          amount: status === 'waived' ? null : (payment?.amount ?? submission.feeAmount),
          payment,
          transactions: orderBy(noteTransactions, ['cdate'], ['desc']),
        }
      })
      const loadedFees = submissionFees.filter((fee) => {
        const canBePaid =
          !fee.isPaymentInvitationDeleted && !fee.isWithdrawn && !fee.isDeskRejected
        return fee.status !== 'notExist' || canBePaid
      })

      const now = Date.now()
      setInvitationCountByStatus(
        countBy(invitations, ({ cdate, ddate, expdate }) => {
          if (ddate) return 'deleted'
          if (cdate > now) return 'not open yet'
          if (expdate <= now) return 'expired'
          return 'active'
        })
      )

      if (notes.length) {
        setSubmissionCountByStatus(
          countBy(notes, (note) => {
            if (note.content.venueid.value === withdrawnVenueId) return 'withdrawn'
            if (note.content.venueid.value === deskRejectedVenueId) return 'desk rejected'
            return 'active'
          })
        )
      }
      setCanReadTransactions(transactions !== null)
      setFees(sortBy(loadedFees, 'number'))
    } catch (apiError) {
      setError(apiError)
    }
  }

  const viewDetails = async (fee) => {
    try {
      const results = await Promise.all(
        fee.payments.map((p) => api.get('/payments/edits', { 'payment.id': p.id }))
      )
      const paymentEdits = results.flatMap((p) => p.edits).filter((p) => p.payment.status)
      setFeeToView({ ...fee, paymentEdits: sortBy(paymentEdits, 'tcdate') })
    } catch (apiError) {
      promptError(apiError.message)
    }
  }

  const filterFees = (newFilters) => {
    setPageNumber(1)
    setFilters({ ...filters, ...newFilters })
  }

  useEffect(() => {
    if (isRefreshing) return
    loadFees()
  }, [isRefreshing])

  if (error) return <ErrorAlert error={error} />
  if (!fees) return <LoadingSpinner />

  const { duedate, expdate } = invitation.edit.invitation
  const hasTransactions = fees.some((p) => p.transactions.length)
  const term = filters.term.trim().toLowerCase()
  const feesToShow = fees.filter((fee) => {
    if (filters.status !== 'All' && fee.status !== filters.status) return false
    if (!term) return true

    const exactMatchFields = [
      String(fee.number),
      fee.payer,
      ...fee.transactions.flatMap((p) => [p.id, p.sessionId, p.paymentIntentId]),
    ]
    const partialMatchFields = [
      fee.title,
      prettyId(fee.payer),
      ...fee.transactions.map((p) => p.payerEmail),
    ]
    return (
      exactMatchFields.some((p) => p?.toLowerCase() === term) ||
      partialMatchFields.some((p) => p?.toLowerCase().includes(term))
    )
  })

  return (
    <>
      <BasicHeader
        title={header?.title ?? 'Submission Fees'}
        instructions={header?.instructions}
      />
      <Flex vertical gap="large">
        {duedate && (
          <Flex wrap gap="large">
            <Text>
              <CalendarOutlined /> Due Date: {formatDateTime(duedate, dateTimeOption)}{' '}
              <Text type="secondary">({dayjs(duedate).fromNow()})</Text>
            </Text>

            <Text>
              <LockOutlined /> Exp Date: {formatDateTime(expdate, dateTimeOption)}{' '}
              <Text type="secondary">({dayjs(expdate).fromNow()})</Text>
            </Text>
          </Flex>
        )}
        {canReadTransactions && <IncomeOverview fees={fees} />}
        <PaymentOverview
          fees={fees}
          submissionCountByStatus={submissionCountByStatus}
          invitationCountByStatus={invitationCountByStatus}
        />
        <Flex align="center" gap="middle" wrap>
          <Input
            style={{ flex: '5 1 200px' }}
            placeholder={`Search by submission number, title, payer${hasTransactions ? ', payer email and transaction ID' : ''}`}
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value)
              if (!e.target.value) filterFees({ term: '' })
            }}
            onPressEnter={() => filterFees({ term: searchTerm })}
            allowClear
          />
          <Select
            style={{ flex: '2 1 150px' }}
            options={[
              { value: 'All', label: 'All' },
              ...paymentStatuses.map(({ value, label }) => ({ value, label })),
            ]}
            value={filters.status}
            onChange={(status) => filterFees({ term: searchTerm, status })}
          />
          <Button type="primary" onClick={() => filterFees({ term: searchTerm })}>
            Search
          </Button>
        </Flex>
        <Table
          rowKey="noteId"
          size="middle"
          scroll={{ x: 900 }}
          dataSource={feesToShow}
          locale={{
            emptyText: fees.length
              ? 'No payments matching your search criteria.'
              : 'No payments to display',
          }}
          onRow={(_, index) => ({ style: index % 2 === 0 ? { background: '#f9f9f9' } : {} })}
          pagination={{
            placement: ['bottomCenter'],
            size: 'middle',
            current: pageNumber,
            pageSize: 25,
            onChange: setPageNumber,
            showSizeChanger: false,
            showTotal: (total, [start, end]) => `Showing ${start}-${end} of ${total}`,
            hideOnSinglePage: true,
          }}
          columns={[
            { title: '#', dataIndex: 'number' },
            {
              title: 'Submission',
              dataIndex: 'title',
              render: (title, fee) => (
                <Flex align="center" wrap gap="small">
                  <a href={`/forum?id=${fee.noteId}`}>{title}</a>
                  {fee.isWithdrawn && <Tag>Withdrawn</Tag>}
                  {fee.isDeskRejected && <Tag>Desk rejected</Tag>}
                </Flex>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              render: (status) => <PaymentStatus status={status} />,
            },
            {
              title: 'Payer',
              dataIndex: 'payer',
              render: (payer) => payer && <ProfileLink id={payer} name={prettyId(payer)} />,
            },
            {
              title: 'Amount',
              dataIndex: 'amount',
              align: 'right',
              render: (amount) => (amount === null ? null : formatAmount(amount)),
            },
            {
              title: 'Last Updated',
              dataIndex: 'payment',
              render: (payment, fee) => {
                if (!payment) return null
                const { status, cdate, mdate, transactionId } = payment
                const transaction = fee.transactions.find((p) => p.id === transactionId)

                return (
                  <Tooltip
                    styles={{ root: { maxWidth: 'none' } }}
                    title={
                      <>
                        <div>
                          Created: <DateTime date={cdate} />
                        </div>
                        <div>
                          Last updated: <DateTime date={mdate} />
                        </div>
                        {status === 'pending' && transaction?.expiresAt && (
                          <div>
                            Expires if not paid: <DateTime date={transaction.expiresAt} />
                          </div>
                        )}
                      </>
                    }
                  >
                    <span>{dayjs(mdate).format('MMMM D, YYYY')}</span>
                  </Tooltip>
                )
              },
            },
            {
              key: 'details',
              hidden: !hasTransactions,
              render: (_, fee) =>
                fee.transactions.length > 0 && (
                  <Button type="link" size="small" onClick={() => viewDetails(fee)}>
                    View Details
                  </Button>
                ),
            },
          ]}
        />
      </Flex>
      {feeToView && (
        <Modal
          title={`Payment Details for Submission ${feeToView.number}`}
          open={true}
          onCancel={() => setFeeToView(null)}
          footer={null}
          width={{ xs: '90%', md: 800 }}
          centered
          mousePosition={{ x: 0, y: 0 }}
          zIndex={1032}
        >
          <TransactionDetails
            transaction={feeToView.transactions[0]}
            paymentEdits={feeToView.paymentEdits}
          />
          {feeToView.transactions.length > 1 && (
            <>
              <h4>Earlier Payment Attempts</h4>
              <Collapse
                ghost
                size="small"
                items={feeToView.transactions.slice(1).map((transaction) => ({
                  key: transaction.id,
                  label: `${upperFirst(transaction.status)}, started ${formatDateTime(transaction.cdate, dateTimeOption)}`,
                  children: (
                    <TransactionDetails
                      transaction={transaction}
                      paymentEdits={feeToView.paymentEdits}
                    />
                  ),
                }))}
              />
            </>
          )}
        </Modal>
      )}
    </>
  )
}

export default SubmissionFeesViewer
