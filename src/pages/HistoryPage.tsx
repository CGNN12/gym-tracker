import { ClockArrowRotateLeft } from '@gravity-ui/icons'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

export function HistoryPage() {
  return (
    <Page title="History">
      <EmptyState
        Icon={ClockArrowRotateLeft}
        title="No sessions yet"
        description="Finished workouts will show up here with every set you logged."
      />
    </Page>
  )
}
