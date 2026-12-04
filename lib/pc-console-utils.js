import camelCase from 'lodash/camelCase'
import { formatProfileContent } from './edge-utils'
import {
  getIndentifierFromGroup,
  getNumberFromGroup,
  getProfileName,
  isValidEmail,
  parseNumberField,
  prettyField,
  prettyId,
} from './utils'

export const classifyPaperGroups = (groups, noteNumbers, config) => {
  const {
    submissionName,
    anonReviewerName,
    anonAreaChairName,
    reviewerName = 'Reviewers',
    areaChairName = 'Area_Chairs',
    seniorAreaChairName = 'Senior_Area_Chairs',
    secondaryAreaChairName,
    secondaryAnonAreaChairName,
  } = config
  const reviewerGroups = []
  const anonReviewerGroups = {}
  const areaChairGroups = []
  const anonAreaChairGroups = {}
  const anonAreaChairIdMap = new Map()
  const secondaryAreaChairGroups = []
  const secondaryAnonAreaChairGroups = {}
  const seniorAreaChairGroups = []
  const allGroupMembers = new Set()

  const activeNoteNumbers = new Set(noteNumbers)

  for (let index = 0; index < groups.length; index += 1) {
    const p = groups[index]
    const number = getNumberFromGroup(p.id, submissionName)
    if (!number || !activeNoteNumbers.has(number)) continue

    if (p.id.endsWith(`/${reviewerName}`)) {
      reviewerGroups.push({
        noteNumber: number,
        ...p,
      })
      for (let reviewerIndex = 0; reviewerIndex < p.members.length; reviewerIndex += 1) {
        const member = p.members[reviewerIndex]
        if (anonReviewerGroups[number] === undefined) anonReviewerGroups[number] = {}
        if (
          anonReviewerGroups[number][member] === undefined &&
          member.includes(anonReviewerName)
        ) {
          anonReviewerGroups[number][member] = member
        }
      }
      continue
    }
    if (p.id.includes(`/${anonReviewerName}`)) {
      if (anonReviewerGroups[number] === undefined) anonReviewerGroups[number] = {}
      if (p.members.length) anonReviewerGroups[number][p.id] = p.members[0]
      for (
        let anonReviewerIndex = 0;
        anonReviewerIndex < p.members.length;
        anonReviewerIndex += 1
      ) {
        const member = p.members[anonReviewerIndex]
        allGroupMembers.add(member)
      }
      continue
    }
    if (p.id.endsWith(`/${areaChairName}`)) {
      areaChairGroups.push({
        noteNumber: getNumberFromGroup(p.id, submissionName),
        ...p,
      })
      for (let acMemberIndex = 0; acMemberIndex < p.members.length; acMemberIndex += 1) {
        const member = p.members[acMemberIndex]
        if (anonAreaChairGroups[number] === undefined) anonAreaChairGroups[number] = {}
        if (
          anonAreaChairGroups[number][member] === undefined &&
          member.includes(`/${anonAreaChairName}`)
        ) {
          anonAreaChairGroups[number][member] = member
        }
      }
      continue
    }
    if (p.id.includes(`/${anonAreaChairName}`)) {
      if (anonAreaChairGroups[number] === undefined) anonAreaChairGroups[number] = {}
      if (p.members.length) {
        anonAreaChairGroups[number][p.id] = p.members[0]
        anonAreaChairIdMap.set(p.id, p.members[0])
      }
      for (let anonACIndex = 0; anonACIndex < p.members.length; anonACIndex += 1) {
        const member = p.members[anonACIndex]
        allGroupMembers.add(member)
      }
      continue
    }
    if (p.id.endsWith(seniorAreaChairName)) {
      seniorAreaChairGroups.push({
        noteNumber: getNumberFromGroup(p.id, submissionName),
        ...p,
      })
      for (let sacIndex = 0; sacIndex < p.members.length; sacIndex += 1) {
        const member = p.members[sacIndex]
        allGroupMembers.add(member)
      }
      continue
    }
    if (secondaryAreaChairName && p.id.endsWith(`/${secondaryAreaChairName}`)) {
      secondaryAreaChairGroups.push({
        noteNumber: getNumberFromGroup(p.id, submissionName),
        ...p,
      })
      for (
        let secondaryACIndex = 0;
        secondaryACIndex < p.members.length;
        secondaryACIndex += 1
      ) {
        const member = p.members[secondaryACIndex]
        if (secondaryAnonAreaChairGroups[number] === undefined)
          secondaryAnonAreaChairGroups[number] = {}
        if (
          secondaryAnonAreaChairGroups[number][member] === undefined &&
          member.includes(`/${secondaryAnonAreaChairName}`)
        ) {
          secondaryAnonAreaChairGroups[number][member] = member
        }
      }
      continue
    }
    if (secondaryAreaChairName && p.id.includes(`/${secondaryAnonAreaChairName}`)) {
      if (secondaryAnonAreaChairGroups[number] === undefined)
        secondaryAnonAreaChairGroups[number] = {}
      if (p.members.length) secondaryAnonAreaChairGroups[number][p.id] = p.members[0]
      for (
        let secondaryAnonACIndex = 0;
        secondaryAnonACIndex < p.members.length;
        secondaryAnonACIndex += 1
      ) {
        const member = p.members[secondaryAnonACIndex]
        allGroupMembers.add(member)
      }
    }
  }

  const paperGroups = {
    anonReviewerGroups,
    reviewerGroups: reviewerGroups.map((reviewerGroup) => {
      const paperAnonReviewerGroups = anonReviewerGroups[reviewerGroup.noteNumber] || {}
      return {
        ...reviewerGroup,
        members: reviewerGroup.members.flatMap((member) => {
          let deanonymizedGroup = paperAnonReviewerGroups[member]
          let anonymizedGroup = member
          if (!deanonymizedGroup) {
            deanonymizedGroup = member
            anonymizedGroup = Object.keys(paperAnonReviewerGroups).find(
              (key) => paperAnonReviewerGroups[key] === member
            )
          }
          if (!anonymizedGroup) return []
          return {
            reviewerProfileId: deanonymizedGroup,
            anonymizedGroup,
            anonymousId: getIndentifierFromGroup(anonymizedGroup, anonReviewerName),
          }
        }),
      }
    }),
    anonAreaChairGroups,
    areaChairGroups: areaChairGroups.map((areaChairGroup) => {
      const paperAnonAreaChairGroups = anonAreaChairGroups[areaChairGroup.noteNumber]
      return {
        ...areaChairGroup,
        members: areaChairGroup.members.flatMap((member) => {
          let deanonymizedGroup = paperAnonAreaChairGroups?.[member]
          let anonymizedGroup = member
          if (!deanonymizedGroup) {
            deanonymizedGroup = member
            anonymizedGroup = Object.keys(paperAnonAreaChairGroups).find(
              (key) => paperAnonAreaChairGroups[key] === member
            )
          }
          if (!(isValidEmail(deanonymizedGroup) || deanonymizedGroup?.startsWith('~')))
            return []
          return {
            areaChairProfileId: deanonymizedGroup,
            anonymizedGroup,
            anonymousId: anonymizedGroup
              ? getIndentifierFromGroup(anonymizedGroup, anonAreaChairName)
              : null,
          }
        }),
        secondaries: areaChairGroup.members.flatMap((member) => {
          if (!secondaryAreaChairName || !member.endsWith(`/${secondaryAreaChairName}`))
            return []

          const acGroupNoteNumber = areaChairGroup.noteNumber
          const secondaryAreaChairGroup = secondaryAreaChairGroups.find(
            (p) => p.noteNumber === acGroupNoteNumber
          )
          if (!secondaryAreaChairGroup) return []

          return secondaryAreaChairGroup.members.map((secondaryMember) => ({
            areaChairProfileId:
              secondaryAnonAreaChairGroups[acGroupNoteNumber]?.[secondaryMember] ??
              secondaryMember,
            anonymizedGroup: secondaryMember,
            anonymousId: getIndentifierFromGroup(secondaryMember, secondaryAnonAreaChairName),
          }))
        }),
      }
    }),
    seniorAreaChairGroups,
  }

  return { paperGroups, anonAreaChairIdMap, allGroupMembers }
}

export const buildProfilesMap = (profiles = []) => {
  const allProfilesMap = new Map()
  profiles.forEach((profile) => {
    const reducedProfile = {
      id: profile.id,
      preferredName: getProfileName(profile),
      title: formatProfileContent(profile.content).title,
      usernames: profile.content.names.flatMap((p) => p.username ?? []),
    }

    const usernames = profile.content.names.flatMap((p) => p.username ?? [])
    usernames.concat(profile.email ?? []).forEach((key) => {
      allProfilesMap.set(key, reducedProfile)
    })
  })
  return allProfilesMap
}

export const groupRepliesByPaper = (notes, anonReviewerGroups, allProfilesMap, config) => {
  const {
    venueId,
    submissionName,
    officialReviewName,
    anonReviewerName,
    anonAreaChairName,
    officialMetaReviewName = 'Meta_Review',
    decisionName = 'Decision',
    customStageInvitations,
    displayReplyInvitations,
    metaReviewAgreementConfig,
  } = config
  const officialReviewsByPaperNumberMap = new Map()
  const metaReviewsByPaperNumberMap = new Map()
  const decisionByPaperNumberMap = new Map()
  const customStageReviewsByPaperNumberMap = new Map()
  const metaReviewAgreementsByPaperNumberMap = new Map()
  const displayReplyInvitationsByPaperNumberMap = new Map()
  notes.forEach((note) => {
    const replies = note.details.replies ?? []
    const officialReviews = []
    const metaReviews = []
    let decision
    const customStageReviews = []
    const metaReviewAgreements = []
    const latestDisplayReplies = []

    const officialReviewInvitationId = `${venueId}/${submissionName}${note.number}/-/${officialReviewName}`
    const officialMetaReviewInvitationId = `${venueId}/${submissionName}${note.number}/-/${officialMetaReviewName}`
    const decisionInvitationId = `${venueId}/${submissionName}${note.number}/-/${decisionName}`
    const customStageInvitationIds = customStageInvitations
      ? customStageInvitations.map((p) => `/-/${p.name}`)
      : []
    const displayInvitationIds = displayReplyInvitations
      ? displayReplyInvitations.map((p) => p.id.replaceAll('{number}', note.number))
      : []

    replies.forEach((reply) => {
      if (reply.invitations.includes(officialReviewInvitationId)) {
        let anonymousGroupId
        if (reply.signatures[0].startsWith('~')) {
          const idToAnonIdMap = Object.keys(anonReviewerGroups[note.number] ?? {}).reduce(
            (prev, curr) => ({ ...prev, [anonReviewerGroups[note.number][curr]]: curr }),
            {}
          )

          Object.entries(idToAnonIdMap).forEach(([anonReviewerId, anonReviewerGroupId]) => {
            const profile = allProfilesMap.get(anonReviewerId)
            if (!profile) return
            profile.usernames.concat(profile.email ?? []).forEach((key) => {
              idToAnonIdMap[key] = anonReviewerGroupId
            })
          })
          anonymousGroupId = idToAnonIdMap?.[reply.signatures[0]] ?? ''
        } else {
          anonymousGroupId = reply.signatures[0]
        }

        officialReviews.push({
          content: reply.content,
          id: reply.id,
          signatures: reply.signatures,
          forum: reply.forum,
          anonId: getIndentifierFromGroup(anonymousGroupId, anonReviewerName),
        })
      }
      if (reply.invitations.includes(officialMetaReviewInvitationId)) {
        metaReviews.push({
          id: reply.id,
          forum: reply.forum,
          content: reply.content,
          signatures: reply.signatures,
          anonId: getIndentifierFromGroup(reply.signatures[0], anonAreaChairName),
        })
      }
      if (reply.invitations.includes(decisionInvitationId)) {
        decision = reply
      }
      if (
        metaReviewAgreementConfig &&
        reply.invitations.some((p) => p.includes(`/-/${metaReviewAgreementConfig.name}`))
      ) {
        metaReviewAgreements.push(reply)
      }
      if (reply.invitations.some((p) => customStageInvitationIds.some((q) => p.includes(q)))) {
        customStageReviews.push(reply)
      }

      const displayInvitationId = displayInvitationIds.find((p) =>
        reply.invitations.includes(p)
      )
      if (!displayInvitationId) return
      const displayInvitation = displayReplyInvitations.find(
        (p) => p.id === displayInvitationId
      )
      const replyOfDisplayInvitationIndex = latestDisplayReplies.findIndex(
        (p) => p.invitationId === displayInvitationId
      )
      if (replyOfDisplayInvitationIndex === -1) {
        // new
        latestDisplayReplies.push({
          id: reply?.id,
          date: reply?.mdate,
          invitationId: displayInvitationId,
          values: displayInvitation.fields.map((field) => {
            const value = reply?.content?.[field]?.value?.toString()
            return {
              field,
              value,
            }
          }),
          signature: reply?.signatures?.[0],
        })
      } else {
        // get latest
        const existingReplyOfDisplayInvitation =
          latestDisplayReplies[replyOfDisplayInvitationIndex]
        if (existingReplyOfDisplayInvitation.mdate < reply.mdate) {
          latestDisplayReplies[replyOfDisplayInvitationIndex] = {
            id: reply?.id,
            date: reply?.mdate,
            invitationId: displayInvitationId,
            values: displayInvitation.fields.map((field) => {
              const value = reply?.content?.[field]?.value?.toString()
              return {
                field,
                value,
              }
            }),
            signature: reply?.signatures?.[0],
          }
        }
      }
    })

    if (officialReviews.length) {
      officialReviewsByPaperNumberMap.set(note.number, officialReviews)
    }
    if (metaReviews.length) {
      metaReviewsByPaperNumberMap.set(note.number, metaReviews)
    }
    if (decision) {
      decisionByPaperNumberMap.set(note.number, decision)
    }
    if (customStageReviews.length) {
      customStageReviewsByPaperNumberMap.set(note.number, customStageReviews)
    }
    if (metaReviewAgreements.length) {
      metaReviewAgreementsByPaperNumberMap.set(note.number, metaReviewAgreements)
    }
    if (latestDisplayReplies.length) {
      displayReplyInvitationsByPaperNumberMap.set(note.number, latestDisplayReplies)
    }
    note.replyCount = replies.length
    if (typeof note.content?.authors?.value === 'object' && !note.content?.authorids) {
      // eslint-disable-next-line no-param-reassign
      note.authorSearchValue = note.content.authors.value.map((p) => ({
        ...p,
        type: 'authorObj',
      }))
    }
  })

  return {
    officialReviewsByPaperNumberMap,
    metaReviewsByPaperNumberMap,
    decisionByPaperNumberMap,
    customStageReviewsByPaperNumberMap,
    metaReviewAgreementsByPaperNumberMap,
    displayReplyInvitationsByPaperNumberMap,
  }
}

export const buildPaperStatusRows = (consoleData, config) => {
  const {
    programChairsId,
    reviewRatingName,
    reviewConfidenceName,
    customStageInvitations,
    metaReviewAgreementConfig,
    metaReviewRecommendationName = 'recommendation',
    additionalMetaReviewFields = [],
  } = config
  const {
    notes,
    paperGroups,
    allProfilesMap,
    officialReviewsByPaperNumberMap,
    metaReviewsByPaperNumberMap,
    decisionByPaperNumberMap,
    customStageReviewsByPaperNumberMap,
    metaReviewAgreementsByPaperNumberMap,
    displayReplyInvitationsByPaperNumberMap,
    ithenticateEdges = [],
  } = consoleData
  const noteNumberReviewMetaReviewMap = new Map()
  const noteNumberReviewerGroupMembersMap = new Map()
  const noteNumberACGroupMembersSecondariesMap = new Map()
  const noteNumberSeniorAcGroupMembersMap = new Map()

  paperGroups.reviewerGroups?.forEach((p) => {
    noteNumberReviewerGroupMembersMap.set(p.noteNumber, p.members)
  })
  paperGroups.areaChairGroups?.forEach((p) => {
    noteNumberACGroupMembersSecondariesMap.set(p.noteNumber, {
      members: p.members ?? [],
      secondaries: p.secondaries ?? [],
    })
  })

  paperGroups.seniorAreaChairGroups?.forEach((p) => {
    noteNumberSeniorAcGroupMembersMap.set(p.noteNumber, p.members)
  })

  notes.forEach((note) => {
    const assignedReviewers = noteNumberReviewerGroupMembersMap.get(note.number) ?? []
    const assignedACs = noteNumberACGroupMembersSecondariesMap.get(note.number) ?? {
      members: [],
      secondaries: [],
    }

    const assignedReviewerProfiles = assignedReviewers.map((reviewer) => ({
      id: reviewer.reviewerProfileId,
      profile: allProfilesMap.get(reviewer.reviewerProfileId),
    }))

    const assignedAreaChairs = assignedACs.members

    const assignedAreaChairProfiles = assignedAreaChairs.map((areaChair) => ({
      id: areaChair.areaChairProfileId,
      profile: allProfilesMap.get(areaChair.areaChairProfileId),
    }))

    const secondaryAreaChairs = assignedACs.secondaries

    const secondaryAreaChairProfiles = secondaryAreaChairs.map((areaChair) => ({
      id: areaChair.areaChairProfileId,
      profile: allProfilesMap.get(areaChair.areaChairProfileId),
    }))

    const assignedSeniorAreaChairs = noteNumberSeniorAcGroupMembersMap.get(note.number) ?? []

    const assignedSeniorAreaChairProfiles = assignedSeniorAreaChairs.map(
      (seniorAreaChairProfileId) => ({
        id: seniorAreaChairProfileId,
        profile: allProfilesMap.get(seniorAreaChairProfileId),
      })
    )

    const officialReviews =
      officialReviewsByPaperNumberMap?.get(note.number)?.map((q) => {
        const reviewValue = q.content.review?.value
        return {
          anonymousId: q.anonId,
          confidence: parseNumberField(q.content[reviewConfidenceName]?.value),
          ...Object.fromEntries(
            (Array.isArray(reviewRatingName) ? reviewRatingName : [reviewRatingName]).map(
              (ratingName) => {
                const displayRatingName =
                  typeof ratingName === 'object' ? Object.keys(ratingName)[0] : ratingName
                const ratingValue =
                  typeof ratingName === 'object'
                    ? Object.values(ratingName)[0]
                        .map((r) => q.content[r]?.value)
                        .find((s) => s !== undefined)
                    : q.content[ratingName]?.value
                return [[displayRatingName], parseNumberField(ratingValue)]
              }
            )
          ),
          reviewLength: reviewValue?.length,
          forum: q.forum,
          id: q.id,
        }
      }) ?? []
    const ratings = Object.fromEntries(
      (Array.isArray(reviewRatingName) ? reviewRatingName : [reviewRatingName]).map(
        (ratingName) => {
          const ratingDisplayName =
            typeof ratingName === 'object' ? Object.keys(ratingName)[0] : ratingName
          const ratingValues = officialReviews.map((p) => p[ratingDisplayName])

          const validRatingValues = ratingValues.filter((p) => p !== null)
          const ratingAvg = validRatingValues.length
            ? (
                validRatingValues.reduce((sum, curr) => sum + curr, 0) /
                validRatingValues.length
              ).toFixed(2)
            : 'N/A'
          const ratingMin = validRatingValues.length ? Math.min(...validRatingValues) : 'N/A'
          const ratingMax = validRatingValues.length ? Math.max(...validRatingValues) : 'N/A'
          return [ratingDisplayName, { ratingAvg, ratingMin, ratingMax }]
        }
      )
    )

    const confidences = officialReviews.map((p) => p.confidence)
    const validConfidences = confidences.filter((p) => p !== null)
    const confidenceAvg = validConfidences.length
      ? (
          validConfidences.reduce((sum, curr) => sum + curr, 0) / validConfidences.length
        ).toFixed(2)
      : 'N/A'
    const confidenceMin = validConfidences.length ? Math.min(...validConfidences) : 'N/A'
    const confidenceMax = validConfidences.length ? Math.max(...validConfidences) : 'N/A'

    const customStageReviews = customStageReviewsByPaperNumberMap?.get(note.number) ?? []

    // custom stage replies to an official review are rendered under the review they
    // reply to in the review progress column
    const customStageReviewReplies = customStageInvitations?.reduce((prev, curr) => {
      const invitationSuffix = `/-/${curr.name}`
      const customStageExtraDisplayFields = curr.extraDisplayFields ?? []
      const reviewReplies = customStageReviews
        .filter(
          (p) =>
            p.invitations.some((q) => q.includes(invitationSuffix)) &&
            officialReviews.some((r) => r.id === p.replyto)
        )
        .map((customStageReview) => {
          const customStageValue = customStageReview.content?.[curr.displayField]?.value
          return {
            searchValue: customStageValue,
            name: prettyId(curr.name),
            value: customStageValue,
            displayField: prettyField(curr.displayField),
            extraDisplayFields: customStageExtraDisplayFields.map((field) => ({
              field: prettyField(field),
              value: customStageReview.content?.[field]?.value,
            })),
            ...customStageReview,
          }
        })
      if (!reviewReplies.length) return prev
      return { ...prev, [camelCase(curr.name)]: reviewReplies }
    }, {})
    const metaReviewAgreements = metaReviewAgreementsByPaperNumberMap?.get(note.number) ?? []
    const metaReviews = (metaReviewsByPaperNumberMap?.get(note.number) ?? []).map(
      (metaReview) => {
        const metaReviewAgreement = metaReviewAgreementConfig
          ? metaReviewAgreements.find(
              (p) => p.replyto === metaReview.id || p.forum === metaReview.forum
            )
          : null
        const metaReviewAgreementValue =
          metaReviewAgreement?.content?.[metaReviewAgreementConfig?.displayField]?.value
        return {
          [metaReviewRecommendationName]:
            metaReview?.content[metaReviewRecommendationName]?.value,
          ...additionalMetaReviewFields?.reduce((prev, curr) => {
            const additionalMetaReviewFieldValue = metaReview?.content[curr]?.value
            return {
              ...prev,
              [curr]: {
                value: additionalMetaReviewFieldValue,
                searchValue: additionalMetaReviewFieldValue ?? 'N/A',
              },
            }
          }, {}),
          ...metaReview,
          metaReviewAgreement: metaReviewAgreement
            ? {
                searchValue: metaReviewAgreementValue,
                name: prettyId(metaReviewAgreementConfig.name),
                value: metaReviewAgreementValue,
                id: metaReviewAgreement.id,
                forum: metaReviewAgreement.forum,
              }
            : { searchValue: 'N/A' },
        }
      }
    )

    let decision = 'No Decision'
    const decisionNote = decisionByPaperNumberMap.get(note.number)
    if (decisionNote?.content?.decision) decision = decisionNote.content.decision?.value

    noteNumberReviewMetaReviewMap.set(note.number, {
      note,
      reviewers: assignedReviewers?.map((reviewer) => {
        const profile = assignedReviewerProfiles.find(
          (p) => p.id === reviewer.reviewerProfileId
        )?.profile
        return {
          ...reviewer,
          type: 'profile',
          profile,
          hasReview: officialReviews.some((p) => p.anonymousId === reviewer.anonymousId),
          noteNumber: note.number,
          preferredId: reviewer.reviewerProfileId,
          preferredName: profile ? profile.preferredName : reviewer.reviewerProfileId,
        }
      }),
      authors: note.content?.authorids?.value
        ? note.content.authorids.value.map((authorId, index) => ({
            preferredId: authorId,
            preferredName: note.content.authors?.value?.[index],
            noteNumber: note.number,
            anonymizedGroup: authorId,
          }))
        : note.content?.authors?.value?.map((author) => ({
            preferredId: author.username,
            preferredName: author.fullname,
            noteNumber: note.number,
            anonymizedGroup: author.username,
          })),
      reviewerProfiles: assignedReviewerProfiles,
      officialReviews,
      customStageReviewReplies,
      reviewProgressData: {
        reviewers: assignedReviewerProfiles,
        numReviewersAssigned: assignedReviewers.length,
        numReviewsDone: officialReviews.length,
        ratings,
        confidenceAvg,
        confidenceMax,
        confidenceMin,
        replyCount: note.replyCount,
      },
      metaReviewData: {
        numAreaChairsAssigned: assignedAreaChairs.length,
        areaChairs: assignedAreaChairs.map((areaChair) => {
          const profile = assignedAreaChairProfiles.find(
            (p) => p.id === areaChair.areaChairProfileId
          )?.profile
          return {
            ...areaChair,
            noteNumber: note.number,
            preferredId: profile ? profile.id : areaChair.areaChairProfileId,
            preferredName: profile ? profile.preferredName : areaChair.areaChairProfileId,
            title: profile?.title,
          }
        }),
        secondaryAreaChairs: secondaryAreaChairs.map((areaChair) => {
          const profile = secondaryAreaChairProfiles.find(
            (p) => p.id === areaChair.areaChairProfileId
          )?.profile
          return {
            ...areaChair,
            noteNumber: note.number,
            preferredId: profile ? profile.id : areaChair.areaChairProfileId,
            preferredName: profile ? profile.preferredName : areaChair.areaChairProfileId,
            title: profile?.title,
          }
        }),
        seniorAreaChairs: assignedSeniorAreaChairs.map((seniorAreaChairProfileId) => {
          const profile = assignedSeniorAreaChairProfiles.find(
            (p) => p.id === seniorAreaChairProfileId
          )?.profile
          return {
            type: 'profile',
            preferredId: seniorAreaChairProfileId,
            preferredName: profile ? profile.preferredName : seniorAreaChairProfileId,
            title: profile?.title,
            noteNumber: note.number,
            anonymizedGroup: seniorAreaChairProfileId,
          }
        }),
        numMetaReviewsDone: metaReviews.length,
        metaReviews,
        metaReviewsSearchValue: metaReviews?.length
          ? metaReviews.map((p) => p[metaReviewRecommendationName]).join(' ')
          : 'N/A',
        metaReviewAgreementSearchValue: metaReviews
          .map((p) => p.metaReviewAgreement.searchValue)
          .join(' '),
        customStageReviews: customStageInvitations?.reduce((prev, curr) => {
          // replies to an official review are rendered in the review progress column
          const customStageReview = customStageReviews.find(
            (p) =>
              p.invitations.some((q) => q.includes(`/-/${curr.name}`)) &&
              !officialReviews.some((r) => r.id === p.replyto)
          )
          if (!customStageReview) {
            const reviewReplySearchValues = (
              customStageReviewReplies[camelCase(curr.name)] ?? []
            )
              .map((p) => p.searchValue)
              .filter((p) => p !== undefined && p !== null)
            return {
              ...prev,
              [camelCase(curr.name)]: {
                searchValue: reviewReplySearchValues.length ? reviewReplySearchValues : 'N/A',
              },
            }
          }
          const customStageValue = customStageReview?.content?.[curr.displayField]?.value
          const customStageExtraDisplayFields = curr.extraDisplayFields ?? []
          return {
            ...prev,
            [camelCase(curr.name)]: {
              searchValue: customStageValue,
              name: prettyId(curr.name),
              role: curr.role,
              value: customStageValue,
              displayField: prettyField(curr.displayField),
              extraDisplayFields: customStageExtraDisplayFields.map((field) => ({
                field: prettyField(field),
                value: customStageReview?.content?.[field]?.value,
              })),
              ...customStageReview,
            },
          }
        }, {}),
        ...additionalMetaReviewFields?.reduce((prev, curr) => {
          const additionalMetaReviewValues = metaReviews.map((p) => p[curr]?.searchValue)
          return {
            ...prev,
            [`${curr}SearchValue`]: additionalMetaReviewValues.join(' '),
          }
        }, {}),
      },
      displayReplies: displayReplyInvitationsByPaperNumberMap.get(note.number) ?? [],
      decision,
      venue: note?.content?.venue?.value,
      messageSignature: programChairsId,
      ithenticateEdge: ithenticateEdges.find((p) => p.head === note.id),
    })
  })

  return noteNumberReviewMetaReviewMap
}
