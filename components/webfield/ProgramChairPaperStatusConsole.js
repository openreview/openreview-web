import { useSearchParams } from 'next/navigation'
import { useContext, useEffect } from 'react'
import WebFieldContext from '../WebFieldContext'
import BasicHeader from './BasicHeader'
import ConsoleTabs from './ConsoleTabs'
import Overview from './ProgramChairPaperStatusConsole/Overview'
import PaperStatus from './ProgramChairPaperStatusConsole/PaperStatus'

const ProgramChairPaperStatusConsole = ({ appContext }) => {
  const { header, venueId, submissionName } = useContext(WebFieldContext)
  const { setBannerContent } = appContext ?? {}
  const query = useSearchParams()

  useEffect(() => {
    if (!query) return

    if (query.get('referrer')) {
      setBannerContent({ type: 'referrerLink', value: query.get('referrer') })
    } else {
      setBannerContent({ type: 'venueHomepageLink', value: venueId })
    }
  }, [query, venueId])

  return (
    <>
      <BasicHeader title={header?.title} instructions={header?.instructions} />
      <ConsoleTabs
        defaultActiveTabId="overview"
        tabs={[
          {
            id: 'overview',
            label: 'Overview',
            content: <Overview />,
            visible: true,
            alwaysMount: true,
          },
          {
            id: `${submissionName.toLowerCase()}-status`,
            label: `${submissionName} Status`,
            content: <PaperStatus />,
            visible: true,
            alwaysMount: true,
          },
        ]}
      />
    </>
  )
}

export default ProgramChairPaperStatusConsole
