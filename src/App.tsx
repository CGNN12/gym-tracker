import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ExercisesPage } from './pages/ExercisesPage'
import { HistoryPage } from './pages/HistoryPage'
import { SettingsPage } from './pages/SettingsPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

export default function App() {
  return (
    <Routes>
      {/* Layout route: AppLayout renders the bottom nav and animates the matched child page. */}
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/workouts" replace />} />
        <Route path="workouts" element={<WorkoutsPage />} />
        <Route path="exercises" element={<ExercisesPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="settings" element={<SettingsPage />} />
        {/* Unknown URL → back to the home tab instead of a blank screen. */}
        <Route path="*" element={<Navigate to="/workouts" replace />} />
      </Route>
    </Routes>
  )
}
