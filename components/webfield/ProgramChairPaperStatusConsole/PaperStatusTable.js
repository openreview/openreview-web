/* globals $: false */
import { useContext, useEffect } from 'react'
import { prettyField } from '../../../lib/utils'
import Table from '../../Table'
import WebFieldContext from '../../WebFieldContext'
import { ProgramChairConsolePaperAreaChairProgress } from '../NoteMetaReviewStatus'
import { AcPcConsoleNoteReviewStatus, LatestReplies } from '../NoteReviewStatus'
import NoteSummary from '../NoteSummary'
import SelectAllCheckBox from '../SelectAllCheckbox'

const PaperRow = ({
  rowData,
  selectedNoteIds,
  setSelectedNoteIds,
  getManualAssignmentUrl,
}) => {
  const {
    reviewerName = 'Reviewers',
    areaChairName = 'Area_Chairs',
    areaChairsId,
    venueId,
    officialReviewName,
    shortPhrase,
    submissionName,
    metaReviewRecommendationName = 'recommendation',
    additionalMetaReviewFields = [],
    preferredEmailInvitationId,
    displayReplyInvitations,
  } = useContext(WebFieldContext)
  const { note, decision, venue } = rowData
  const referrerUrl = encodeURIComponent(
    `[Program Chair Console](/group?id=${venueId}/Program_Chairs#${submissionName.toLowerCase()}-status)`
  )

  return (
    <tr>
      <td>
        <input
          type="checkbox"
          checked={selectedNoteIds.includes(note.id)}
          onChange={(e) => {
            if (e.target.checked) {
              setSelectedNoteIds((noteIds) => [...noteIds, note.id])
              return
            }
            setSelectedNoteIds((noteIds) => noteIds.filter((p) => p !== note.id))
          }}
        />
      </td>
      <td>
        <strong className="note-number">{note.number}</strong>
      </td>
      <td>
        <NoteSummary
          note={note}
          referrerUrl={referrerUrl}
          showReaders={true}
          isV2Note={true}
          preferredEmailInvitationId={preferredEmailInvitationId}
        />
      </td>
      <td>
        <AcPcConsoleNoteReviewStatus
          rowData={rowData}
          venueId={venueId}
          officialReviewName={officialReviewName}
          referrerUrl={referrerUrl}
          shortPhrase={shortPhrase}
          submissionName={submissionName}
          reviewerAssignmentUrl={getManualAssignmentUrl(reviewerName)}
          customStageReviewReplies={Object.values(
            rowData.customStageReviewReplies ?? {}
          ).flat()}
        />
      </td>
      {areaChairsId && (
        <td>
          <ProgramChairConsolePaperAreaChairProgress
            rowData={rowData}
            referrerUrl={referrerUrl}
            areaChairAssignmentUrl={getManualAssignmentUrl(areaChairName)}
            metaReviewRecommendationName={metaReviewRecommendationName}
            additionalMetaReviewFields={additionalMetaReviewFields}
            preferredEmailInvitationId={preferredEmailInvitationId}
          />
        </td>
      )}
      {displayReplyInvitations?.length > 0 && (
        <td>
          <LatestReplies rowData={rowData} referrerUrl={referrerUrl} />
        </td>
      )}
      <td className="console-decision">
        <h4 className="title">{decision}</h4>
        {venue && <span>{venue}</span>}
      </td>
    </tr>
  )
}

const PaperStatusTable = ({ rows, selectedNoteIds, setSelectedNoteIds, invitations }) => {
  const {
    venueId,
    areaChairsId,
    assignmentUrls,
    officialReviewName,
    submissionName,
    displayReplyInvitations,
  } = useContext(WebFieldContext)

  const getManualAssignmentUrl = (role) => {
    if (!assignmentUrls) return null
    const assignmentInvitationId = `${venueId}/${role}/-/Assignment`
    const isAssignmentConfigDeployed = invitations.some(
      (p) => p.id === assignmentInvitationId && (!p.expdate || p.expdate > Date.now())
    )
    const isMatchingSetup = invitations.some((p) => p.id === assignmentInvitationId)

    if (
      (assignmentUrls[role]?.automaticAssignment === false && isMatchingSetup) ||
      (assignmentUrls[role]?.automaticAssignment === true && isAssignmentConfigDeployed)
    )
      return assignmentUrls[role]?.manualAssignmentUrl
    return null
  }

  useEffect(() => {
    $('[data-toggle="tooltip"]').tooltip('enable')
  }, [rows])

  return (
    <Table
      className="console-table table-striped pc-console-paper-status"
      headings={[
        {
          id: 'select-all',
          content: (
            <SelectAllCheckBox
              selectedIds={selectedNoteIds}
              setSelectedIds={setSelectedNoteIds}
              allIds={rows.map((row) => row.note.id)}
            />
          ),
          width: '35px',
        },
        { id: 'number', content: '#', width: '55px' },
        {
          id: 'summary',
          content: `${submissionName} Summary`,
          width: displayReplyInvitations?.length ? '20%' : '30%',
        },
        {
          id: 'reviewProgress',
          content: `${prettyField(officialReviewName)} Progress`,
          width: displayReplyInvitations?.length ? '15%' : '30%',
        },
        ...(areaChairsId ? [{ id: 'status', content: 'Status' }] : []),
        ...(displayReplyInvitations?.length
          ? [{ id: 'latestReplies', content: 'Latest Replies', width: '45%' }]
          : []),
        { id: 'decision', content: 'Decision' },
      ]}
    >
      {rows.map((row) => (
        <PaperRow
          key={row.note.id}
          rowData={row}
          selectedNoteIds={selectedNoteIds}
          setSelectedNoteIds={setSelectedNoteIds}
          getManualAssignmentUrl={getManualAssignmentUrl}
        />
      ))}
    </Table>
  )
}

export default PaperStatusTable
