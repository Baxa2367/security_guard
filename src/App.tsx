import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { ProtectedRoute, PublicOnlyRoute, RoleGuard } from './components/AuthGuards'

const LandingPage = lazy(() => import('./pages/LandingPage').then((module) => ({ default: module.LandingPage })))
const AuthPage = lazy(() => import('./pages/AuthPage').then((module) => ({ default: module.AuthPage })))
const PasswordRecoveryPage = lazy(() => import('./pages/PasswordRecoveryPage').then((module) => ({ default: module.PasswordRecoveryPage })))
const AssessmentPage = lazy(() => import('./pages/AssessmentPage').then((module) => ({ default: module.AssessmentPage })))
const AssessmentResultsPage = lazy(() => import('./pages/AssessmentPage').then((module) => ({ default: module.AssessmentResultsPage })))
const AssessmentTestPage = lazy(() => import('./pages/AssessmentTestPage').then((module) => ({ default: module.AssessmentTestPage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })))
const ProgressPage = lazy(() => import('./pages/ProgressPage').then((module) => ({ default: module.ProgressPage })))
const ScenariosPage = lazy(() => import('./pages/ScenariosPage').then((module) => ({ default: module.ScenariosPage })))
const ScenarioDetailPage = lazy(() => import('./pages/ScenariosPage').then((module) => ({ default: module.ScenarioDetailPage })))
const WorkspacePage = lazy(() => import('./pages/WorkspacePage').then((module) => ({ default: module.WorkspacePage })))


export default function App() {
  return <BrowserRouter><Suspense fallback={<main className="auth-state"><div className="loading-orb"/><p>Загружаем раздел…</p></main>}><Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/reset-password" element={<PasswordRecoveryPage mode="reset" />} />
    <Route element={<PublicOnlyRoute />}>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/forgot-password" element={<PasswordRecoveryPage mode="request" />} />
    </Route>
    <Route element={<ProtectedRoute />}>
    <Route element={<AppLayout />}>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/assessment" element={<AssessmentPage />} />
      <Route path="/assessment/results" element={<AssessmentResultsPage />} />
      <Route path="/assessment/test" element={<AssessmentTestPage />} />
      <Route path="/scenarios" element={<ScenariosPage />} />
      <Route path="/scenarios/:id" element={<ScenarioDetailPage />} />
      <Route path="/progress" element={<ProgressPage />} />
      <Route path="/profile" element={<WorkspacePage kind="profile" />} />
      <Route element={<RoleGuard allowed={['researcher', 'admin']} />}>
        <Route path="/research" element={<WorkspacePage kind="research" />} />
      </Route>
      <Route element={<RoleGuard allowed={['admin']} />}>
        <Route path="/admin" element={<WorkspacePage kind="admin" />} />
      </Route>
    </Route>
    </Route>
    <Route path="*" element={<NotFoundPage />} />
  </Routes></Suspense></BrowserRouter>
}
