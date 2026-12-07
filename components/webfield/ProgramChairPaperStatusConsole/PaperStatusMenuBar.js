/* globals $: false */
import camelCase from 'lodash/camelCase'
import debounce from 'lodash/debounce'
import { useContext, useMemo, useState } from 'react'
import { pluralizeString, prettyField, prettyId } from '../../../lib/utils'
import Dropdown from '../../Dropdown'
import ExportFile from '../../ExportFile'
import Icon from '../../Icon'
import WebFieldContext from '../../WebFieldContext'
import MessageReviewersModal from '../MessageReviewersModal'

const messageModalId = 'message-reviewers'

const PaperStatusMenuBar = ({
  rows,
  totalCount,
  selectedNoteIds,
  onSearch,
  exportFileName,
}) => {
  const {
    metaReviewRecommendationName,
    shortPhrase,
    areaChairsId,
    seniorAreaChairsId,
    paperStatusExportColumns,
    customStageInvitations = [],
    reviewerName = 'Reviewers',
    seniorAreaChairName,
    officialReviewName,
    officialMetaReviewName = 'Meta_Review',
    areaChairName = 'Area_Chairs',
    secondaryAreaChairName,
    submissionName,
    reviewRatingName,
    messageSubmissionSecondaryAreaChairsInvitationId,
    metaReviewAgreementConfig,
  } = useContext(WebFieldContext)
  const [messageOption, setMessageOption] = useState(null)
  const [immediateSearchTerm, setImmediateSearchTerm] = useState('')
  const delaySearch = useMemo(() => debounce((term) => onSearch(term.trim()), 300), [onSearch])
  const disabledMessageButton = selectedNoteIds.length === 0
  const ratingNames = (
    Array.isArray(reviewRatingName) ? reviewRatingName : [reviewRatingName]
  ).map((p) => (typeof p === 'object' ? Object.keys(p)[0] : p))

  const messageOptions = [
    {
      label: `All ${prettyField(reviewerName)} of selected ${pluralizeString(submissionName)}`,
      value: 'allReviewers',
    },
    {
      label: `${prettyField(reviewerName)} of selected ${pluralizeString(
        submissionName
      )} with submitted ${pluralizeString(prettyField(officialReviewName).toLowerCase())}`,
      value: 'withReviews',
    },
    {
      label: `${prettyField(reviewerName)} of selected ${pluralizeString(
        submissionName
      )} with unsubmitted ${pluralizeString(prettyField(officialReviewName).toLowerCase())}`,
      value: 'missingReviews',
    },
    ...(areaChairsId
      ? [
          {
            label: `All ${pluralizeString(
              prettyField(areaChairName)
            )} of selected ${pluralizeString(submissionName)}`,
            value: 'allAreaChairs',
          },
        ]
      : []),
    ...(secondaryAreaChairName && messageSubmissionSecondaryAreaChairsInvitationId
      ? [
          {
            label: `All ${pluralizeString(
              prettyField(secondaryAreaChairName)
            )} of selected ${pluralizeString(submissionName)}`,
            value: 'allSecondaryAreaChairs',
          },
        ]
      : []),
    ...(selectedNoteIds.length !== totalCount
      ? [
          {
            label: `All Authors of selected ${pluralizeString(submissionName)}`,
            value: 'allAuthors',
          },
          ...(seniorAreaChairsId
            ? [
                {
                  label: `All ${prettyField(seniorAreaChairName ?? 'Senior_Area_Chairs')} of selected ${pluralizeString(submissionName)}`,
                  value: 'allSACs',
                },
              ]
            : []),
        ]
      : []),
  ]

  const exportColumns = [
    { header: 'number', getValue: (p) => p.note?.number },
    { header: 'forum', getValue: (p) => `https://openreview.net/forum?id=${p.note?.forum}` },
    { header: 'title', getValue: (p) => p.note?.content?.title?.value },
    { header: 'abstract', getValue: (p) => p.note?.content?.abstract?.value },
    {
      header: `num ${prettyField(reviewerName)}`,
      getValue: (p) => p.reviewProgressData?.numReviewersAssigned,
    },
    {
      header: `num submitted ${prettyField(reviewerName)}`,
      getValue: (p) => p.reviewProgressData?.numReviewsDone,
    },
    {
      header: `missing ${prettyField(reviewerName)}`,
      getValue: (p) =>
        p.reviewers
          ?.filter((q) => !q.hasReview)
          ?.map((r) => r.reviewerProfileId)
          ?.join('|'),
    },
    ...ratingNames.flatMap((ratingName) => [
      {
        header: `min ${ratingName}`,
        getValue: (p) => p.reviewProgressData?.ratings?.[ratingName]?.ratingMin,
      },
      {
        header: `max ${ratingName}`,
        getValue: (p) => p.reviewProgressData?.ratings?.[ratingName]?.ratingMax,
      },
      {
        header: `average ${ratingName}`,
        getValue: (p) => p.reviewProgressData?.ratings?.[ratingName]?.ratingAvg,
      },
    ]),
    { header: 'min confidence', getValue: (p) => p.reviewProgressData?.confidenceMin },
    { header: 'max confidence', getValue: (p) => p.reviewProgressData?.confidenceMax },
    { header: 'average confidence', getValue: (p) => p.reviewProgressData?.confidenceAvg },
    {
      header: `num ${prettyField(areaChairName)} assigned`,
      getValue: (p) => p.metaReviewData?.numAreaChairsAssigned,
    },
    {
      header: `num submitted ${prettyField(areaChairName)}`,
      getValue: (p) => p.metaReviewData?.numMetaReviewsDone,
    },
    {
      header: prettyField(officialMetaReviewName),
      getValue: (p) =>
        p.metaReviewData?.metaReviews?.map((q) => q[metaReviewRecommendationName])?.join('|'),
    },
    { header: 'decision', getValue: (p) => p.decision },
    ...(seniorAreaChairsId
      ? [
          {
            header: prettyField(seniorAreaChairName ?? 'Senior_Area_Chairs'),
            getValue: (p) =>
              p.metaReviewData?.seniorAreaChairs?.map((q) => q.preferredName).join('|'),
          },
        ]
      : []),
    ...(metaReviewAgreementConfig
      ? [
          {
            header: prettyId(metaReviewAgreementConfig.name),
            getValue: (p) =>
              p.metaReviewData?.metaReviews
                ?.map((q) => q.metaReviewAgreement?.searchValue)
                .join('|'),
          },
        ]
      : []),
    ...customStageInvitations.map((invitation) => ({
      header: prettyId(invitation.name),
      getValue: (p) =>
        p.customStageReviewReplies?.[camelCase(invitation.name)]
          ?.map((q) => q.searchValue)
          ?.filter((q) => q !== undefined && q !== null)
          ?.join(' ') ||
        p.metaReviewData?.customStageReviews?.[camelCase(invitation.name)]?.searchValue,
    })),
    ...(paperStatusExportColumns ?? []),
  ]

  return (
    <div className="menu-bar">
      <div className="message-button-container">
        <button className={`btn message-button${disabledMessageButton ? ' disabled' : ''}`}>
          <Icon name="envelope" />
          <Dropdown
            className={`dropdown-sm message-button-dropdown${
              disabledMessageButton ? ' dropdown-disable' : ''
            }`}
            options={messageOptions}
            components={{
              IndicatorSeparator: () => null,
              DropdownIndicator: () => null,
            }}
            value={{ label: 'Message', value: '' }}
            onChange={(option) => {
              setMessageOption(option)
              $(`#${messageModalId}`).modal('show')
            }}
            isSearchable={false}
          />
        </button>
      </div>
      <div className="btn-group">
        <ExportFile
          records={rows}
          fileName={`${shortPhrase} ${exportFileName}`}
          exportColumns={exportColumns}
        />
      </div>
      <div className="search-controls">
        <span className="search-label">Search:</span>
        <input
          className="form-control search-input"
          placeholder={`Enter ${submissionName.toLowerCase()} numbers separated by commas or search terms`}
          value={immediateSearchTerm}
          onChange={(e) => {
            setImmediateSearchTerm(e.target.value)
            delaySearch(e.target.value)
          }}
        />
      </div>
      <MessageReviewersModal
        tableRowsDisplayed={rows}
        messageOption={messageOption}
        messageModalId={messageModalId}
        selectedIds={selectedNoteIds}
      />
    </div>
  )
}

export default PaperStatusMenuBar
