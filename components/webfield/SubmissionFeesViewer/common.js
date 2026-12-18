import { Badge } from 'antd'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import { formatDateTime } from '../../../lib/utils'

dayjs.extend(relativeTime)

export const paymentStatuses = [
  { value: 'paid', label: 'Paid', color: '#1d7f5f' },
  { value: 'waived', label: 'Waived', color: '#6f9fe8' },
  { value: 'pending', label: 'In progress', color: '#df9414' },
  { value: 'disputed', label: 'Disputed', color: '#b5342a' },
  { value: 'refunded', label: 'Refunded', color: '#9a6fc4' },
  { value: 'notExist', label: 'Unpaid', color: '#c6c6c6' },
]

export const dateTimeOption = {
  minute: 'numeric',
  second: undefined,
  locale: 'en-GB',
}

export const formatAmount = (amount) =>
  (amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })

export const DateTime = ({ date }) => (
  <>
    {formatDateTime(date, dateTimeOption)} ({dayjs(date).fromNow()})
  </>
)

export const PaymentStatus = ({ status }) => {
  const { label, color } = paymentStatuses.find((p) => p.value === status)
  return <Badge color={color} text={label} />
}
