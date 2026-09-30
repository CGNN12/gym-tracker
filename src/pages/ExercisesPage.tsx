import { ListUl } from '@gravity-ui/icons'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

export function ExercisesPage() {
  return (
    <Page title="Exercises">
      <EmptyState
        Icon={ListUl}
        title="Exercise library"
        description="Browse, search and add exercises. Coming in the next update."
      />
    </Page>
  )
}
