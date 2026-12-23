import { Col, Pagination, Row, Select } from 'antd'
import { motion } from 'framer-motion'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import api from '../lib/api-client'
import { prettyId } from '../lib/utils'
import Edit from './Edit/Edit'
import LoadingSpinner from './LoadingSpinner'

import styles from '../styles/components/EditHistory.module.scss'

function EmptyMessage({ id }) {
  return <p className="empty-message">No revision history available for {prettyId(id)}.</p>
}

export default function EditHistoryWithAfter({ group, invitation, setError }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get('editId')
  const sortOrder = searchParams.get('sort') === 'asc' ? 'asc' : 'desc'

  const [allEdits, setAllEdits] = useState(null)
  const [hasMoreEdits, setHasMoreEdits] = useState(false)
  const [editLookupComplete, setEditLookupComplete] = useState(!editId)
  const [page, setPage] = useState(1)

  const pageSize = 25
  const chunkSize = 1000

  const edits = allEdits?.slice((page - 1) * pageSize, page * pageSize)
  const lastEditId = allEdits?.[allEdits.length - 1]?.id
  const shouldLoadMore = hasMoreEdits && page >= Math.ceil(allEdits.length / pageSize) - 5

  const loadEdits = async (after) => {
    const groupOrInvitation = group ? 'group' : 'invitation'
    const queryParam = `${groupOrInvitation}.id`
    try {
      const apiRes = await api.get(`/${groupOrInvitation}s/edits`, {
        [queryParam]: group?.id ?? invitation?.id,
        sort: `tcdate:${sortOrder}`,
        details: 'writable,presentation',
        limit: chunkSize,
        after,
        trash: true,
      })
      const newEdits = (apiRes.edits ?? []).map((edit) => ({
        ...edit,
        invitations: [edit.invitation.id],
      }))
      if (after) {
        setAllEdits((existingEdits) =>
          existingEdits?.[existingEdits.length - 1]?.id === after
            ? existingEdits.concat(newEdits)
            : existingEdits
        )
      } else {
        setAllEdits(newEdits)
      }
      setHasMoreEdits(newEdits.length === chunkSize)
    } catch (apiError) {
      setError(apiError.message)
    }
  }

  useEffect(() => {
    loadEdits()
    setPage(1)
  }, [group, invitation])

  useEffect(() => {
    if (shouldLoadMore) loadEdits(lastEditId)
  }, [shouldLoadMore, lastEditId])

  useEffect(() => {
    if (editLookupComplete || !allEdits) return
    const editIndex = allEdits.findIndex((p) => p.id === editId)
    if (editIndex >= 0) {
      setPage(Math.floor(editIndex / pageSize) + 1)
      setEditLookupComplete(true)
    } else if (hasMoreEdits) {
      loadEdits(allEdits[allEdits.length - 1].id)
    } else {
      setEditLookupComplete(true)
    }
  }, [allEdits])

  const renderEdits = () => {
    if (!edits) return <LoadingSpinner inline />
    if (edits.length === 0) return <EmptyMessage id={group?.id ?? invitation?.id} />

    return edits.map((edit) => {
      if (edit.id === editId && editLookupComplete)
        return (
          <motion.div
            key={edit.id}
            animate={{
              rotate: [0, -1, 1, -1, 1, 0],
            }}
            transition={{ duration: 0.25, ease: 'linear' }}
            onAnimationStart={() => {
              $(`#${editId}`)[0].scrollIntoView()
            }}
          >
            <Edit
              key={edit.id}
              edit={edit}
              type={group ? 'group' : 'invitation'}
              className={edit.ddate ? 'edit-trashed' : ''}
              showContents
              showLog
            />
          </motion.div>
        )
      return (
        <Edit
          key={edit.id}
          edit={edit}
          type={group ? 'group' : 'invitation'}
          className={edit.ddate ? 'edit-trashed' : ''}
          showContents
        />
      )
    })
  }

  if (!group && !invitation) return null

  if ((group && !group.invitations) || (invitation && invitation.apiVersion === 1)) {
    return (
      <div>
        <EmptyMessage id={group?.id ?? invitation?.id} />
      </div>
    )
  }

  if (!editLookupComplete) return <LoadingSpinner />

  return (
    <Row>
      <Col xs={24} md={18} className={styles.container}>
        {allEdits?.length !== 0 && (
          <Select
            value={sortOrder}
            onChange={(value) => {
              const url = new URL(window.location.href)
              url.searchParams.delete('editId')
              if (value === 'asc') {
                url.searchParams.set('sort', 'asc')
              } else {
                url.searchParams.delete('sort')
              }
              router.push(`${url.pathname}${url.search}`)
            }}
            options={[
              { label: 'Sort: Newest First', value: 'desc' },
              { label: 'Sort: Oldest First', value: 'asc' },
            ]}
            aria-label="Sort edits"
            style={{ marginBottom: '1rem' }}
          />
        )}
        {renderEdits()}
      </Col>

      <Col xs={24}>
        <Pagination
          align="center"
          current={page}
          pageSize={pageSize}
          total={allEdits?.length ?? 0}
          onChange={(newPage) => {
            setPage(newPage)
            window.scrollTo(0, 0)
            if (!editId) return
            const url = new URL(window.location.href)
            url.searchParams.delete('editId')
            window.history.replaceState(null, '', url)
          }}
          showSizeChanger={false}
          hideOnSinglePage
        />
      </Col>
    </Row>
  )
}
