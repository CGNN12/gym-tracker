import { LayoutList } from '@gravity-ui/icons'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

export function WorkoutsPage() {
  return (
    <Page title="Workouts">
      <EmptyState
        Icon={LayoutList}
        title="No workouts yet"
        description="Create a template like Push or Pull, then start it to log your sets."
      />
    </Page>
  )
}
