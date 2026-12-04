/* globals promptError: false */
import { useContext, useEffect, useState } from 'react'
import useUser from '../../../hooks/useUser'
import api from '../../../lib/api-client'
import LoadingSpinner from '../../LoadingSpinner'
import WebFieldContext from '../../WebFieldContext'
import {
  BiddingStatsRow,
  DescriptionTimelineOtherConfigRow,
  RecruitmentStatsRow,
  StatContainer,
} from '../ProgramChairConsole/Overview'

const countSubmissions = async ({ submissionId, venueIds, venueId }) => {
  if (!venueIds.length) return 0
  const { count = 0 } = await api.get('/notes', {
    invitation: submissionId,
    'content.venueid': venueIds.join(','),
    select: 'id',
    limit: 1,
    count: true,
    domain: venueId,
  })
  return count
}

const loadRequestForm = (requestFormId) => {
  if (!requestFormId) return Promise.resolve(null)
  return api
    .getNoteById(requestFormId, undefined, { select: 'id,content' }, undefined)
    .catch((error) => {
      if (error.name === 'ForbiddenError') {
        promptError(
          'You do not have access to the venue configuration, please refer to the [documentation](https://docs.openreview.net/getting-started/frequently-asked-questions/how-do-i-add-a-program-chair-to-my-venue).'
        )
        return null
      }
      throw error
    })
}

const loadOverviewData = async ({
  venueId,
  reviewersId,
  areaChairsId,
  seniorAreaChairsId,
  submissionId,
  submissionVenueId,
  withdrawnVenueId,
  deskRejectedVenueId,
  domainContent = {},
  bidName,
  customStageInvitations,
  requestFormId,
}) => {
  const roleIds = [reviewersId, areaChairsId, seniorAreaChairsId]
  const existingRoleIds = roleIds.filter(Boolean)

  const invitationsP = Promise.all([
    ...[venueId, ...existingRoleIds].map((prefix) =>
      api.getAll('/invitations', {
        prefix: `${prefix}/-/.*`,
        expired: true,
        type: 'all',
        domain: venueId,
      })
    ),
    customStageInvitations?.length
      ? api.getAll('/invitations', {
          ids: customStageInvitations.map((p) => `${venueId}/-/${p.name}`),
          type: 'note',
          domain: venueId,
        })
      : [],
  ]).then((results) => results.flat())

  const registrationFormsP = Promise.all(
    existingRoleIds.map((roleId) =>
      api
        .getAll('/notes', {
          invitation: `${roleId}/-/.*`,
          signature: venueId,
          select: 'id,invitation,invitations,content.title',
          domain: venueId,
        })
        .then((notes) =>
          notes.filter((note) => note.invitations.some((p) => p.endsWith('_Form')))
        )
    )
  ).then((results) => results.flat())

  const getMembers = (groupId) =>
    groupId
      ? api
          .getGroupById(groupId, undefined, { select: 'members' })
          .then((group) => group?.members ?? [])
      : Promise.resolve([])

  const bidCountsP = Promise.all(
    roleIds.map((roleId) =>
      roleId && bidName
        ? api.getAll(
            '/edges',
            {
              invitation: `${roleId}/-/${bidName}`,
              groupBy: 'tail',
              select: 'count',
              domain: venueId,
            },
            { resultsKey: 'groupedEdges' }
          )
        : []
    )
  )

  const submissionCountsP = Promise.all(
    [
      [submissionVenueId, venueId, domainContent.rejected_venue_id?.value],
      [withdrawnVenueId],
      [deskRejectedVenueId],
    ].map((venueIds) =>
      countSubmissions({ submissionId, venueIds: venueIds.filter(Boolean), venueId })
    )
  )

  const [
    invitations,
    requestForm,
    registrationForms,
    committeeMembers,
    invitedMembers,
    bidCounts,
    submissionCounts,
  ] = await Promise.all([
    invitationsP,
    loadRequestForm(requestFormId),
    registrationFormsP,
    Promise.all(roleIds.map(getMembers)),
    Promise.all(roleIds.map((roleId) => getMembers(roleId && `${roleId}/Invited`))),
    bidCountsP,
    submissionCountsP,
  ])

  return {
    consoleData: {
      invitations,
      reviewers: committeeMembers[0],
      areaChairs: committeeMembers[1],
      seniorAreaChairs: committeeMembers[2],
      reviewersInvitedCount: invitedMembers[0].length,
      areaChairsInvitedCount: invitedMembers[1].length,
      seniorAreaChairsInvitedCount: invitedMembers[2].length,
      bidCounts: {
        reviewers: bidCounts[0],
        areaChairs: bidCounts[1],
        seniorAreaChairs: bidCounts[2],
      },
    },
    timelineData: { invitations, requestForm, registrationForms },
    submissionCounts: {
      active: submissionCounts[0],
      withdrawn: submissionCounts[1],
      deskRejected: submissionCounts[2],
    },
  }
}

const SubmissionCountsRow = ({ submissionCounts }) => (
  <>
    <div className="row">
      {[
        ['Active Submissions', submissionCounts?.active],
        ['Withdrawn Submissions', submissionCounts?.withdrawn],
        ['Desk Rejected Submissions', submissionCounts?.deskRejected],
      ].map(([title, value]) => (
        <StatContainer
          key={title}
          title={title}
          value={submissionCounts ? value : <LoadingSpinner inline={true} text={null} />}
        />
      ))}
    </div>
    <hr className="spacer" />
  </>
)

const Overview = () => {
  const webfieldConfig = useContext(WebFieldContext)
  const { reviewersId, areaChairsId, seniorAreaChairsId, bidName, recommendationName } =
    webfieldConfig
  const { user, isRefreshing } = useUser()
  const [overviewData, setOverviewData] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (isRefreshing || !user) return undefined
    let ignore = false
    setLoadError(null)
    loadOverviewData(webfieldConfig)
      .then((data) => {
        if (!ignore) setOverviewData(data)
      })
      .catch((error) => {
        if (!ignore) setLoadError(error.message)
      })
    return () => {
      ignore = true
    }
  }, [user, isRefreshing, reloadCount])

  if (loadError) {
    return (
      <div className="empty-message">
        <p>Could not load the overview: {loadError}</p>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setReloadCount((count) => count + 1)}
        >
          Try Again
        </button>
      </div>
    )
  }

  const consoleData = overviewData?.consoleData ?? {}
  const invitations = consoleData.invitations ?? []
  const isBidEnabled = (groupId) =>
    Boolean(bidName && groupId && invitations.some((p) => p.id === `${groupId}/-/${bidName}`))
  const reviewersBidEnabled = isBidEnabled(reviewersId)
  const areaChairsBidEnabled = isBidEnabled(areaChairsId)
  const seniorAreaChairsBidEnabled = isBidEnabled(seniorAreaChairsId)

  return (
    <>
      <RecruitmentStatsRow pcConsoleData={consoleData} />
      <SubmissionCountsRow submissionCounts={overviewData?.submissionCounts} />
      <BiddingStatsRow
        reviewersBidEnabled={reviewersBidEnabled}
        areaChairsBidEnabled={areaChairsBidEnabled}
        seniorAreaChairsBidEnabled={seniorAreaChairsBidEnabled}
        recommendationEnabled={false}
        pcConsoleData={consoleData}
      />
      {overviewData && (
        <DescriptionTimelineOtherConfigRow
          reviewersBidEnabled={reviewersBidEnabled}
          areaChairsBidEnabled={areaChairsBidEnabled}
          seniorAreaChairsBidEnabled={seniorAreaChairsBidEnabled}
          timelineData={overviewData.timelineData}
          recommendationEnabled={invitations.some(
            (p) => p.id === `${reviewersId}/-/${recommendationName}`
          )}
        />
      )}
    </>
  )
}

export default Overview
