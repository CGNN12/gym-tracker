import { Gear } from '@gravity-ui/icons'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

export function SettingsPage() {
  return (
    <Page title="Settings">
      <EmptyState
        Icon={Gear}
        title="Settings"
        description="Backup, restore and preferences will live here."
      />
    </Page>
  )
}
