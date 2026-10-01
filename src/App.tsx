import { Navigate, Route } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ExercisesPage } from './pages/ExercisesPage'
import { HistoryDetailPage } from './pages/HistoryDetailPage'
import { HistoryPage } from './pages/HistoryPage'
import { LiveWorkoutPage } from './pages/LiveWorkoutPage'
import { SettingsPage } from './pages/SettingsPage'
import { WorkoutEditorPage } from './pages/WorkoutEditorPage'
import { WorkoutSummaryPage } from './pages/WorkoutSummaryPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

/**
 * All routes, as JSX. main.tsx turns them into a "data router" (createBrowserRouter),
 * which is what enables useBlocker (the "Discard changes?" prompt in the workout editor).
 */
export const appRoutes = (
  // Layout route: AppLayout renders the bottom nav and animates the matched child page.
  <Route element={<AppLayout />}>
    <Route index element={<Navigate to="/workouts" replace />} />
    <Route path="workouts" element={<WorkoutsPage />} />
    {/* The workout in progress. A fixed path wins over :workoutId below. */}
    <Route path="workouts/live" element={<LiveWorkoutPage />} />
    {/* Shown after Finish (replaces the workout screen in the history). */}
    <Route path="workouts/summary/:sessionId" element={<WorkoutSummaryPage />} />
    {/* "new" = create a template; a number = edit that template. */}
    <Route path="workouts/:workoutId" element={<WorkoutEditorPage />} />
    <Route path="exercises" element={<ExercisesPage />} />
    <Route path="history" element={<HistoryPage />} />
    <Route path="history/:sessionId" element={<HistoryDetailPage />} />
    <Route path="settings" element={<SettingsPage />} />
    {/* Unknown URL → back to the home tab instead of a blank screen. */}
    <Route path="*" element={<Navigate to="/workouts" replace />} />
  </Route>
)
