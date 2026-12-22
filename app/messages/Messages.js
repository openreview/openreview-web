'use client'

import { useEffect, useState } from 'react'
import ErrorAlert from '../../components/ErrorAlert'
import LoadingSpinner from '../../components/LoadingSpinner'
import MessagesTable from '../../components/MessagesTable'
import PaginationLinks from '../../components/PaginationLinks'
import api from '../../lib/api-client'

const pageSize = 25
const chunkSize = 1000

export default function Messages({ query, statusOptionValues }) {
  const [currentPage, setCurrentPage] = useState(1)
  const [allMessages, setAllMessages] = useState(null)
  const [hasMoreMessages, setHasMoreMessages] = useState(false)
  const [error, setError] = useState(null)

  const count = allMessages?.length
  const messages = allMessages?.length
    ? allMessages.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : []
  const lastMessageId = allMessages?.[allMessages.length - 1]?.id
  const shouldLoadMore =
    hasMoreMessages && currentPage >= Math.ceil(allMessages.length / pageSize) - 5

  const loadMessages = async (after) => {
    let validStatus
    if (Array.isArray(query.status)) {
      validStatus = query.status?.filter((status) => statusOptionValues.includes(status))
    } else if (statusOptionValues.includes(query.status)) {
      validStatus = query.status
    }

    try {
      const apiRes = await api.get('/messages', {
        ...query,
        status: validStatus,
        after,
      })
      if (after) {
        setAllMessages((existingMessages) =>
          existingMessages?.[existingMessages.length - 1]?.id === after
            ? existingMessages.concat(apiRes.messages || [])
            : existingMessages
        )
      } else {
        setAllMessages(apiRes.messages || [])
      }
      setHasMoreMessages(apiRes.messages?.length === chunkSize)
      setError(null)
    } catch (apiError) {
      setError(apiError)
      setAllMessages([])
      setHasMoreMessages(false)
    }
  }

  useEffect(() => {
    if (shouldLoadMore) loadMessages(lastMessageId)
  }, [shouldLoadMore, lastMessageId])

  useEffect(() => {
    if (!query) return
    loadMessages()
    setCurrentPage(1)
  }, [query])

  if (!allMessages) return <LoadingSpinner />

  return (
    <>
      {error && <ErrorAlert error={error} />}
      <MessagesTable messages={messages} />
      <PaginationLinks
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        itemsPerPage={pageSize}
        totalCount={count}
      />
    </>
  )
}
