import { useSearchParams } from 'next/navigation'
import { useContext, useEffect, useState } from 'react'
import useUser from '../../hooks/useUser'
import api from '../../lib/api-client'
import {
  buildPaperStatusRows,
  buildProfilesMap,
  classifyPaperGroups,
  groupRepliesByPaper,
} from '../../lib/pc-console-utils'
import { pluralizeString } from '../../lib/utils'
import LoadingSpinner from '../LoadingSpinner'
import PaginationLinks from '../PaginationLinks'
import WebFieldContext from '../WebFieldContext'
import BasicHeader from './BasicHeader'
import { PaperStatusTable } from './ProgramChairConsole/PaperStatus'
import PaperStatusMenuBar from './ProgramChairConsole/PaperStatusMenuBar'

const searchNoteNumbers = async (term, submissionId) => {
  if (/^\d+(\s*,\s*\d+)*$/.test(term)) return term.split(',').map((p) => p.trim())
  const { notes = [], searchUnavailable } = await api.get('/notes/search', {
    term,
    type: 'terms',
    content: 'all',
    source: 'forum',
    invitation: submissionId,
    limit: 100,
  })
  if (searchUnavailable) {
    throw new Error(
      'Search is temporarily unavailable. Please try again later or search by number.'
    )
  }
  return notes.map((note) => note.number)
}

const ProgramChairPaperStatusConsole = ({ appContext }) => {
  const webfieldConfig = useContext(WebFieldContext)
  const {
    header,
    venueId,
    submissionId,
    submissionName,
    submissionVenueId,
    reviewerName = 'Reviewers',
    areaChairName = 'Area_Chairs',
    reviewRatingName,
    assignmentUrls,
    domainContent = {},
    pageSize = 25,
  } = webfieldConfig
  const { setBannerContent } = appContext ?? {}
  const { user, isRefreshing } = useUser()
  const query = useSearchParams()
  const [paperStatusTabData, setPaperStatusTabData] = useState({})
  const [selectedNoteIds, setSelectedNoteIds] = useState([])
  const [assignmentInvitations, setAssignmentInvitations] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [pageNumber, setPageNumber] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const loadPage = async () => {
    const noteNumbers = searchTerm ? await searchNoteNumbers(searchTerm, submissionId) : null
    if (noteNumbers?.length === 0) return { rows: [], count: 0 }

    const { notes = [], count = 0 } = await api.get('/notes', {
      invitation: submissionId,
      'content.venueid': [submissionVenueId, venueId, domainContent.rejected_venue_id?.value]
        .filter(Boolean)
        .join(','),
      ...(noteNumbers && { number: noteNumbers.join(',') }),
      details: 'replies',
      select: 'id,number,forum,content,details,invitations,readers',
      sort: 'number:asc',
      offset: pageSize * (pageNumber - 1),
      limit: pageSize,
      count: true,
      domain: venueId,
    })

    const groupResults = await Promise.all(
      notes.map((note) =>
        api.get('/groups', {
          parent: `${venueId}/${submissionName}${note.number}`,
          select: 'id,members',
          domain: venueId,
        })
      )
    )

    const { paperGroups, allGroupMembers } = classifyPaperGroups(
      groupResults.flatMap((result) => result.groups ?? []),
      notes.map((note) => note.number),
      webfieldConfig
    )
    const profileResults = await api.getAllProfilesByIds(
      [...allGroupMembers].filter((p) => p.startsWith('~'))
    )
    const allProfilesMap = buildProfilesMap(profileResults.profiles)
    const replyMaps = groupRepliesByPaper(
      notes,
      paperGroups.anonReviewerGroups,
      allProfilesMap,
      webfieldConfig
    )
    const rows = buildPaperStatusRows(
      { notes, paperGroups, allProfilesMap, ...replyMaps },
      webfieldConfig
    )
    return { rows: [...rows.values()], count }
  }

  const handleSearch = (term) => {
    setSearchTerm(term)
    setPageNumber(1)
  }

  useEffect(() => {
    if (!query) return

    if (query.get('referrer')) {
      setBannerContent({ type: 'referrerLink', value: query.get('referrer') })
    } else {
      setBannerContent({ type: 'venueHomepageLink', value: venueId })
    }
  }, [query, venueId])

  useEffect(() => {
    if (isRefreshing || !user || !assignmentUrls) return
    api
      .get('/invitations', {
        ids: [reviewerName, areaChairName].map((role) => `${venueId}/${role}/-/Assignment`),
        expired: true,
        type: 'all',
        domain: venueId,
      })
      .then((result) => setAssignmentInvitations(result.invitations ?? []))
      .catch((error) => promptError(error.message))
  }, [user, isRefreshing])

  useEffect(() => {
    if (isRefreshing || !user) return undefined
    let ignore = false
    setIsLoading(true)
    setLoadError(null)
    setSelectedNoteIds([])
    setPaperStatusTabData({})
    loadPage()
      .then(({ rows, count }) => {
        if (ignore) return
        setPaperStatusTabData({ tableRowsAll: rows, tableRows: rows })
        setTotalCount(count)
        setIsLoading(false)
      })
      .catch((error) => {
        if (ignore) return
        setLoadError(error.message)
        setIsLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [user, isRefreshing, pageNumber, searchTerm, reloadCount])

  const renderTable = () => {
    if (isLoading) return <LoadingSpinner />
    if (loadError) {
      return (
        <div className="empty-message">
          <p>
            Could not load {pluralizeString(submissionName).toLowerCase()}: {loadError}
          </p>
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
    if (!paperStatusTabData.tableRows?.length) {
      return (
        <p className="empty-message">
          {searchTerm
            ? `No ${pluralizeString(submissionName).toLowerCase()} matching search criteria.`
            : `No ${pluralizeString(submissionName).toLowerCase()} have been submitted.`}
        </p>
      )
    }
    return (
      <PaperStatusTable
        rows={paperStatusTabData.tableRows}
        selectableNoteIds={paperStatusTabData.tableRows.map((row) => row.note.id)}
        selectedNoteIds={selectedNoteIds}
        setSelectedNoteIds={setSelectedNoteIds}
        invitations={assignmentInvitations}
      />
    )
  }

  return (
    <>
      <BasicHeader title={header?.title} instructions={header?.instructions} />
      <div className="table-container">
        <PaperStatusMenuBar
          tableRowsAll={paperStatusTabData.tableRowsAll ?? []}
          tableRows={paperStatusTabData.tableRows ?? []}
          selectedNoteIds={selectedNoteIds}
          setSelectedNoteIds={setSelectedNoteIds}
          setPaperStatusTabData={setPaperStatusTabData}
          reviewRatingName={reviewRatingName}
          onSearch={handleSearch}
          searchPlaceHolder={`Enter ${submissionName.toLowerCase()} numbers separated by commas or search terms`}
        />
        {renderTable()}
        <PaginationLinks
          currentPage={pageNumber}
          itemsPerPage={pageSize}
          totalCount={totalCount}
          setCurrentPage={setPageNumber}
          options={{ noScroll: true, showCount: true }}
        />
      </div>
    </>
  )
}

export default ProgramChairPaperStatusConsole
