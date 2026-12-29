import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { RequireAdmin, RequireAuth, RequireLorryReceipts } from './auth/guards'
import { Layout } from './components/Layout'
import { AccountsPage } from './pages/AccountsPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { CompanyDetailPage } from './pages/CompanyDetailPage'
import { DashboardPage } from './pages/DashboardPage'
import { DriverDetailPage } from './pages/DriverDetailPage'
import { DriversPage } from './pages/DriversPage'
import { IntakeActivityPage } from './pages/IntakeActivityPage'
import { IntakePage } from './pages/IntakePage'
import { ContractsPage } from './pages/ContractsPage'
import { LanesPage } from './pages/LanesPage'
import { LoadRequestDetailPage } from './pages/LoadRequestDetailPage'
import { LoadRequestsPage } from './pages/LoadRequestsPage'
import { LoginPage } from './pages/LoginPage'
import { LorryReceiptsPage } from './pages/LorryReceiptsPage'
import { MastersPage } from './pages/MastersPage'
import { TransportersPage } from './pages/TransportersPage'
import { UploadPage } from './pages/UploadPage'
import { VehicleDetailPage } from './pages/VehicleDetailPage'
import { VehiclesPage } from './pages/VehiclesPage'

export default function App() {
  return (
    <BrowserRouter
      // Opt in to v7 behaviour now rather than carrying two console warnings until the upgrade.
      // Both are behaviour we already want, and a console with known noise in it is a console
      // nobody reads.
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          {/* Public, no sign-in: a person's secret upload link. See UploadPage. */}
          <Route path="/u/:token" element={<UploadPage />} />

          <Route element={<RequireAuth />}>
            <Route element={<Layout />}>
              {/* The Dashboard has no tab any more; work starts at the intake list. The page is
                  still at /dashboard. */}
              <Route index element={<Navigate to="/intake" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="intake" element={<IntakePage />} />
              {/* Lorry receipts are the operating firm's own work: ADMIN and TEJJJ_CSR.
                  The API enforces it too; this only avoids rendering a page that would then
                  403 on every call. */}
              <Route element={<RequireLorryReceipts />}>
                <Route path="lr" element={<LorryReceiptsPage />} />
                <Route path="contracts" element={<ContractsPage />} />
                <Route path="load-requests" element={<LoadRequestsPage />} />
                <Route path="load-requests/:id" element={<LoadRequestDetailPage />} />
              </Route>
              <Route path="lanes" element={<LanesPage />} />
              <Route path="vehicles" element={<VehiclesPage />} />
              <Route path="vehicles/:id" element={<VehicleDetailPage />} />
              <Route path="drivers" element={<DriversPage />} />
              <Route path="drivers/:id" element={<DriverDetailPage />} />
              <Route path="companies" element={<CompaniesPage />} />
              <Route path="companies/:id" element={<CompanyDetailPage />} />
              <Route path="transporters" element={<TransportersPage />} />
              <Route path="masters" element={<MastersPage />} />

              {/* Account management is the one thing gated by role. The API enforces it too —
                  this only avoids showing a screen that would answer 403. */}
              <Route element={<RequireAdmin />}>
                <Route path="accounts" element={<AccountsPage />} />
                <Route path="intake-activity" element={<IntakeActivityPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
