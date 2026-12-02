import { HolderOutlined } from '@ant-design/icons'
import {
  closestCenter,
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
} from '@dnd-kit/sortable'
import { Button, Flex, Input, Select, Table, theme, Typography } from 'antd'
import copy from 'copy-to-clipboard'
import { createContext, Fragment, useContext, useMemo, useState } from 'react'
import { pluralizeString, prettyField, prettyId, urlFromGroupId } from '../../../lib/utils'
import { evaluateOperator } from '../../../lib/webfield-utils'
import ExportFile from '../../ExportFile'
import LoadingSpinner from '../../LoadingSpinner'
import WebFieldContext from '../../WebFieldContext'

const toNumber = (value) => {
  if (typeof value === 'number') return Number.isNaN(value) ? null : value
  if (typeof value !== 'string') return null
  const numberString = value.split(':')[0].trim()
  const number = Number(numberString)
  return numberString === '' || Number.isNaN(number) ? null : number
}

const parseColumnKey = (key) => {
  const [path, suffix] = key.split(':')
  const [source, field] = path.split('.')
  if (source === 'submission') {
    if (suffix === 'number') return { key, kind: 'number', source }
    if (suffix) return { key, kind: 'role', source, role: suffix }
    return { key, kind: 'field', source, field }
  }
  if (field && suffix) return { key, kind: 'summary', source, field, summary: suffix }
  if (field) return { key, kind: 'field', source, field }
  return { key, kind: suffix, source }
}

const ColumnDragContext = createContext({})

const DraggableHeaderCell = ({ columnKey, style, ...props }) => {
  const {
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    isDragging,
    isOver,
    index,
    activeIndex,
  } = useSortable({ id: columnKey })
  const { token } = theme.useToken()
  const dropLineSide = activeIndex > index ? 'borderInlineStart' : 'borderInlineEnd'
  return (
    <ColumnDragContext.Provider value={{ listeners, setActivatorNodeRef }}>
      <th
        {...props}
        ref={setNodeRef}
        style={{
          ...style,
          ...(isDragging && { opacity: 0.4 }),
          ...(isOver && !isDragging && { [dropLineSide]: `2px solid ${token.colorLink}` }),
        }}
      />
    </ColumnDragContext.Provider>
  )
}

export default function CustomTable({ tableConfig, consoleData }) {
  const {
    venueId,
    submissionId,
    submissionName,
    officialReviewName,
    officialMetaReviewName = 'Meta_Review',
    decisionName = 'Decision',
    customStageInvitations,
    metaReviewAgreementConfig,
    reviewerName = 'Reviewers',
    areaChairName = 'Area_Chairs',
    secondaryAreaChairName,
    seniorAreaChairName = 'Senior_Area_Chairs',
    areaChairsId,
    seniorAreaChairsId,
  } = useContext(WebFieldContext)
  const [title, setTitle] = useState(tableConfig?.title ?? '')
  const [oneRowPer, setOneRowPer] = useState(tableConfig?.oneRowPer ?? 'submission')
  const [columnKeys, setColumnKeys] = useState(
    tableConfig?.columns?.map((p) => p?.key ?? p) ?? ['submission:number', 'submission.title']
  )
  const [filters, setFilters] = useState(tableConfig?.filters ?? {})
  const [sort, setSort] = useState(tableConfig?.sort ?? null)
  const [draggedColumnKey, setDraggedColumnKey] = useState(null)
  const sensors = useSensors(useSensor(PointerSensor))

  const lookups = useMemo(() => {
    if (!consoleData?.notes) return null
    const { notes, invitations = [], paperGroups = {}, allProfilesMap } = consoleData

    const getName = (id) =>
      allProfilesMap?.get(id)?.preferredName ?? (id.startsWith('~') ? prettyId(id) : id)

    const getMemberIdsByNumber = (groups, getMemberIds) =>
      new Map(groups?.map((group) => [group.noteNumber, getMemberIds(group)]))
    const roleMemberIds = {
      reviewers: getMemberIdsByNumber(paperGroups.reviewerGroups, (group) =>
        group.members.map((p) => p.reviewerProfileId)
      ),
      ...(areaChairsId && {
        area_chairs: getMemberIdsByNumber(paperGroups.areaChairGroups, (group) =>
          group.members.map((p) => p.areaChairProfileId)
        ),
      }),
      ...(secondaryAreaChairName && {
        secondary_area_chairs: getMemberIdsByNumber(paperGroups.areaChairGroups, (group) =>
          (group.secondaries ?? []).map((p) => p.areaChairProfileId)
        ),
      }),
      ...(seniorAreaChairsId && {
        senior_area_chairs: getMemberIdsByNumber(
          paperGroups.seniorAreaChairGroups,
          (group) => group.members
        ),
      }),
    }

    const invitationsById = new Map(invitations.map((p) => [p.id, p]))
    const invitationsByName = new Map()
    invitations.forEach((p) => {
      const name = p.id.split('/-/').pop()
      if (!invitationsByName.has(name) || p.id === `${venueId}/-/${name}`) {
        invitationsByName.set(name, p)
      }
    })

    const getFields = (invitationId, formNotes) => {
      const fields = new Map()
      const invitationIds = new Set([
        invitationId,
        ...formNotes.flatMap((note) => note.invitations ?? []),
      ])
      invitationIds.forEach((id) => {
        const invitation =
          invitationsById.get(id) ?? invitationsByName.get(id.split('/-/').pop())
        const form =
          invitation?.edit?.invitation?.edit?.note?.content ?? invitation?.edit?.note?.content
        Object.entries(form ?? {}).forEach(([field, description]) => {
          const param = description?.value?.param
          if (!param || fields.has(field)) return
          const isNumber =
            ['integer', 'float'].includes(param.type) ||
            (param.enum?.length > 0 &&
              param.enum.every((p) => toNumber(p?.value ?? p) !== null))
          fields.set(field, { name: field, isNumber })
        })
      })
      formNotes.forEach((note) => {
        Object.keys(note.content ?? {}).forEach((field) => {
          if (!fields.has(field)) fields.set(field, { name: field, isNumber: false })
        })
      })
      return [...fields.values()]
    }

    const workflowStages = [
      {
        name: officialReviewName,
        getReplies: (number) => consoleData.officialReviewsByPaperNumberMap?.get(number) ?? [],
      },
      {
        name: officialMetaReviewName,
        getReplies: (number) => consoleData.metaReviewsByPaperNumberMap?.get(number) ?? [],
      },
      {
        name: decisionName,
        getReplies: (number) => {
          const decision = consoleData.decisionByPaperNumberMap?.get(number)
          return decision ? [decision] : []
        },
      },
      ...(customStageInvitations ?? []).map(({ name }) => ({
        name,
        getReplies: (number) =>
          (consoleData.customStageReviewsByPaperNumberMap?.get(number) ?? []).filter((p) =>
            p.invitations?.some((q) => q.endsWith(`/-/${name}`))
          ),
      })),
      {
        name: metaReviewAgreementConfig?.name,
        getReplies: (number) =>
          consoleData.metaReviewAgreementsByPaperNumberMap?.get(number) ?? [],
      },
    ]
      .filter((stage) => stage.name)
      .map((stage) => ({
        ...stage,
        fields: getFields(
          `${venueId}/-/${stage.name}`,
          notes.flatMap((note) => stage.getReplies(note.number))
        ),
      }))

    const getSignerName = (number, reply) => {
      const signature = reply.signatures?.[0]
      if (!signature) return null
      const signedById =
        paperGroups.anonReviewerGroups?.[number]?.[signature] ??
        paperGroups.anonAreaChairGroups?.[number]?.[signature] ??
        signature
      return signedById.startsWith('~') || signedById.includes('@')
        ? getName(signedById)
        : prettyId(signedById, true)
    }

    return {
      notes,
      getName,
      roleMemberIds,
      submissionFields: getFields(submissionId, notes),
      workflowStages,
      getSignerName,
    }
  }, [consoleData])

  const rows = useMemo(() => {
    if (!lookups) return []
    const workflowStagesByName = new Map(lookups.workflowStages.map((p) => [p.name, p]))
    const getStageReplies = (source, number) =>
      workflowStagesByName.get(source)?.getReplies(number) ?? []

    const getCellValue = ({ kind, source, field, role, summary }, { note, reply }) => {
      if (kind === 'number') return note.number

      let sourceNotes = [note]
      if (source !== 'submission') {
        sourceNotes =
          source === oneRowPer && !['count', 'summary'].includes(kind)
            ? [reply]
            : getStageReplies(source, note.number)
      }
      if (kind === 'count') return sourceNotes.length

      let values
      if (kind === 'role') {
        values = (lookups.roleMemberIds[role]?.get(note.number) ?? []).map(lookups.getName)
      } else if (kind === 'signed_by') {
        values = sourceNotes.map((p) => lookups.getSignerName(note.number, p))
      } else {
        values = sourceNotes.flatMap((p) => p.content?.[field]?.value)
      }
      values = values.flatMap((p) => {
        if (p === undefined || p === null || p === '') return []
        if (typeof p === 'object') return p.fullname ?? JSON.stringify(p)
        return p
      })

      if (kind === 'summary') {
        const numbers = values.map(toNumber).filter((p) => p !== null)
        if (!numbers.length) return null
        switch (summary) {
          case 'avg':
            return (
              Math.round(
                (numbers.reduce((sum, curr) => sum + curr, 0) / numbers.length) * 100
              ) / 100
            )
          case 'min':
            return Math.min(...numbers)
          case 'max':
            return Math.max(...numbers)
          case 'spread':
            return Math.max(...numbers) - Math.min(...numbers)
          default:
            return null
        }
      }
      if (!values.length) return null
      return values.length > 1 ? values : values[0]
    }

    const records =
      oneRowPer === 'submission'
        ? lookups.notes.map((note) => ({ key: note.id, note }))
        : lookups.notes.flatMap((note) =>
            getStageReplies(oneRowPer, note.number).map((reply) => ({
              key: reply.id,
              note,
              reply,
            }))
          )
    const parsedColumns = columnKeys.map(parseColumnKey)
    return records.map((record) => ({
      ...record,
      values: Object.fromEntries(
        parsedColumns.map((column) => [column.key, getCellValue(column, record)])
      ),
    }))
  }, [lookups, oneRowPer, columnKeys])

  if (!lookups) return <LoadingSpinner />

  const configuredLabels = Object.fromEntries(
    (tableConfig?.columns ?? []).flatMap((p) => (p?.label ? [[p.key, p.label]] : []))
  )
  const roleNames = {
    reviewers: reviewerName,
    area_chairs: areaChairName,
    secondary_area_chairs: secondaryAreaChairName ?? 'Secondary_Area_Chairs',
    senior_area_chairs: seniorAreaChairName,
  }

  const describeColumn = (key) => {
    const column = parseColumnKey(key)
    const { kind, source, field, role, summary } = column
    let label
    switch (kind) {
      case 'number':
        label = 'Number'
        break
      case 'role':
        label = prettyField(roleNames[role] ?? role)
        break
      case 'count':
        label = `${prettyField(source)} Count`
        break
      case 'signed_by':
        label = 'Signed By'
        break
      case 'summary':
        label = `${prettyField(field)} ${prettyField(summary)}`
        break
      default:
        label = prettyField(field)
    }
    const fields =
      source === 'submission'
        ? lookups.submissionFields
        : lookups.workflowStages.find((p) => p.name === source)?.fields
    return {
      ...column,
      label:
        configuredLabels[key] ??
        (source === 'submission' || kind === 'count'
          ? label
          : `${prettyField(source)} ${label}`),
      isNumber:
        kind === 'field'
          ? (fields?.find((p) => p.name === field)?.isNumber ?? false)
          : ['number', 'count', 'summary'].includes(kind),
    }
  }

  const comparisonOperators = ['>', '<', '>=', '<=']
  const selectedColumns = columnKeys.map((key) => {
    const column = describeColumn(key)
    const [, operator = '=', target] = (filters[key] ?? '')
      .trim()
      .match(/^(==|!=|>=|<=|>|<|=)?\s*(.*)$/)
    if (!target) return column
    const targetNumber = column.isNumber ? toNumber(target) : null
    return {
      ...column,
      filter: {
        operator,
        target: targetNumber ?? target,
        isInvalid: comparisonOperators.includes(operator) && targetNumber === null,
      },
    }
  })

  const filteredRows = rows.filter((row) =>
    selectedColumns.every(({ key, filter }) => {
      if (!filter || filter.isInvalid) return true
      const { operator, target } = filter
      const value = row.values[key]
      if (value === null) return operator === '!='
      const items = [value].flat().map((p) => {
        if (typeof target === 'number') return toNumber(p)
        return typeof p === 'number' ? String(p) : p
      })
      try {
        if (operator === '!=') {
          return items.every((p) => p === null || evaluateOperator('!=', p, target))
        }
        return items.some((p) => evaluateOperator(operator, p, target))
      } catch {
        return true
      }
    })
  )
  const sortedColumn = selectedColumns.find((p) => p.key === sort?.key)
  if (sortedColumn) {
    filteredRows.sort((rowA, rowB) => {
      const a = rowA.values[sortedColumn.key]
      const b = rowB.values[sortedColumn.key]
      if (a === null || b === null) return Number(a === null) - Number(b === null)
      const result =
        sortedColumn.isNumber && toNumber(a) !== null && toNumber(b) !== null
          ? toNumber(a) - toNumber(b)
          : String(a).localeCompare(String(b), undefined, { numeric: true })
      return sort.order === 'descend' ? -result : result
    })
  }

  const tableTitle = title.trim() || 'Custom Table'

  const formatCellValue = (value, column) => {
    if (value === null) return ''
    if (Array.isArray(value)) return value.join(', ')
    if (column.summary === 'avg') return value.toFixed(2)
    return String(value)
  }

  const renderCell = (column, row) => {
    const value = row.values[column.key]
    if (value === null) return <Typography.Text type="secondary">—</Typography.Text>
    if (column.key === 'submission.title') {
      const forumUrl = `/forum?id=${row.note.forum}`
      return (
        <a
          href={row.reply ? `${forumUrl}&noteId=${row.reply.id}` : forumUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {value}
        </a>
      )
    }
    const text = formatCellValue(value, column)
    const content =
      column.kind === 'role'
        ? lookups.roleMemberIds[column.role].get(row.note.number).map((id, index) => (
            <Fragment key={id}>
              {index > 0 && ', '}
              <a href={urlFromGroupId(id)} target="_blank" rel="noopener noreferrer">
                {lookups.getName(id)}
              </a>
            </Fragment>
          ))
        : text
    if (text.length > 140) {
      return (
        <Typography.Paragraph
          ellipsis={{ rows: 2, expandable: 'collapsible' }}
          style={{ marginBottom: 0, minWidth: 280, whiteSpace: 'pre-line' }}
        >
          {content}
        </Typography.Paragraph>
      )
    }
    return content
  }

  const copyConfig = () => {
    const activeFilters = Object.fromEntries(
      columnKeys.flatMap((key) => (filters[key]?.trim() ? [[key, filters[key].trim()]] : []))
    )
    copy(
      JSON.stringify(
        {
          title: tableTitle,
          oneRowPer,
          columns: columnKeys.map((key) =>
            configuredLabels[key] ? { key, label: configuredLabels[key] } : key
          ),
          ...(Object.keys(activeFilters).length > 0 && { filters: activeFilters }),
          ...(sortedColumn && { sort }),
        },
        null,
        2
      )
    )
    promptMessage(
      'Table config copied. Add it to customTables in the web config of the console to show it as a tab.'
    )
  }

  const optionGroups = [
    {
      source: 'submission',
      label: prettyField(submissionName),
      keys: [
        'submission:number',
        ...lookups.submissionFields.map(({ name }) => `submission.${name}`),
        ...Object.keys(lookups.roleMemberIds).map((p) => `submission:${p}`),
      ],
    },
    ...lookups.workflowStages.map((stage) => ({
      source: stage.name,
      label: prettyField(stage.name),
      keys: [
        `${stage.name}:count`,
        `${stage.name}:signed_by`,
        ...stage.fields.flatMap(({ name: field, isNumber }) => [
          `${stage.name}.${field}`,
          ...(isNumber
            ? ['avg', 'min', 'max', 'spread'].map((p) => `${stage.name}.${field}:${p}`)
            : []),
        ]),
      ],
    })),
  ]

  columnKeys.forEach((key) => {
    if (optionGroups.some((group) => group.keys.includes(key))) return
    const { source } = parseColumnKey(key)
    let group = optionGroups.find((p) => p.source === source)
    if (!group) {
      group = { source, label: prettyField(source), keys: [] }
      optionGroups.push(group)
    }
    group.keys.push(key)
  })

  return (
    <Flex vertical gap="small">
      <Flex gap="small" align="center" wrap>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title of the table"
          style={{ width: 240 }}
        />
        <Select
          value={oneRowPer}
          onChange={setOneRowPer}
          options={[
            { value: 'submission', label: `One row per ${submissionName.toLowerCase()}` },
            ...lookups.workflowStages.map((p) => ({
              value: p.name,
              label: `One row per ${prettyField(p.name).toLowerCase()}`,
            })),
          ]}
          style={{ width: 240 }}
        />
        <ExportFile
          records={filteredRows}
          fileName={`${tableTitle}.csv`}
          exportColumns={selectedColumns.map((column) => ({
            header: column.label,
            getValue: (row) => formatCellValue(row.values[column.key], column),
          }))}
        />
        <Button onClick={copyConfig} type="primary">
          Copy Config
        </Button>
      </Flex>
      <Select
        mode="multiple"
        menuItemSelectedIcon={null}
        placeholder="Select columns to display"
        value={columnKeys}
        onChange={setColumnKeys}
        options={optionGroups.map(({ label, keys }) => ({
          label,
          title: label,
          options: keys.map((key) => ({ value: key, label: describeColumn(key).label })),
        }))}
        showSearch={{ optionFilterProp: 'label' }}
        style={{ width: '100%' }}
      />
      <Typography.Text type="secondary">
        A filter matches text anywhere in a cell, or compares when it starts with an operator:
        ==, !=, &gt;, &lt;, &gt;=, &lt;=
      </Typography.Text>
      {columnKeys.length === 0 ? (
        <Typography.Text type="secondary" italic>
          No column is selected.
        </Typography.Text>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={({ active }) => setDraggedColumnKey(active.id)}
          onDragCancel={() => setDraggedColumnKey(null)}
          onDragEnd={({ active, over }) => {
            setDraggedColumnKey(null)
            if (!over || active.id === over.id) return
            setColumnKeys((keys) =>
              arrayMove(keys, keys.indexOf(active.id), keys.indexOf(over.id))
            )
          }}
        >
          <SortableContext items={columnKeys} strategy={horizontalListSortingStrategy}>
            <Table
              size="small"
              rowKey="key"
              dataSource={filteredRows}
              components={{ header: { cell: DraggableHeaderCell } }}
              locale={{
                emptyText: (
                  <Typography.Text type="secondary" italic>
                    No{' '}
                    {pluralizeString(
                      prettyField(oneRowPer === 'submission' ? submissionName : oneRowPer)
                    ).toLowerCase()}{' '}
                    {rows.length ? 'matching the filters' : 'to display'}.
                  </Typography.Text>
                ),
              }}
              scroll={{ x: true }}
              pagination={{
                defaultPageSize: 25,
                showSizeChanger: true,
                placement: ['bottomCenter'],
                size: 'medium',
              }}
              columns={selectedColumns.map((column) => ({
                key: column.key,
                onHeaderCell: () => ({ columnKey: column.key }),
                title: (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <ColumnDragContext.Consumer>
                        {({ listeners, setActivatorNodeRef }) => (
                          <HolderOutlined
                            ref={setActivatorNodeRef}
                            {...listeners}
                            onClick={(e) => e.stopPropagation()}
                            style={{ cursor: 'grab' }}
                          />
                        )}
                      </ColumnDragContext.Consumer>
                      {column.label}
                    </div>
                    <Input
                      size="small"
                      placeholder="filter"
                      value={filters[column.key] ?? ''}
                      status={column.filter?.isInvalid ? 'error' : undefined}
                      onChange={(e) =>
                        setFilters({ ...filters, [column.key]: e.target.value })
                      }
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      style={{ marginTop: 4, minWidth: 80 }}
                    />
                  </div>
                ),
                render: (_, row) => renderCell(column, row),
                sorter: true,
                sortOrder: sortedColumn?.key === column.key ? sort.order : null,
              }))}
              onChange={(_pagination, _filters, sorter, { action }) => {
                if (action !== 'sort') return
                setSort(sorter.order ? { key: sorter.columnKey, order: sorter.order } : null)
              }}
            />
          </SortableContext>
          <DragOverlay dropAnimation={null}>
            {draggedColumnKey && (
              <div
                style={{
                  display: 'inline-block',
                  padding: '4px 8px',
                  background: 'white',
                }}
              >
                {selectedColumns.find((p) => p.key === draggedColumnKey)?.label}
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}
    </Flex>
  )
}
