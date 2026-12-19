import { Suspense, lazy, Component, type ReactNode, type ComponentType } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { InstallPrompt } from './components/pwa/InstallPrompt';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { AlertCircle, Users, CalendarX, MapPin, Building2, LayoutDashboard, FileSpreadsheet, Loader2, Car, RefreshCw, FileCheck } from 'lucide-react';

// Auto-retry lazy module imports once and hard-refresh once if a stale PWA chunk fails
function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const storageKey = 'osan_chunk_reload_attempted';
    try {
      const mod = await factory();
      sessionStorage.removeItem(storageKey);
      return mod;
    } catch (err) {
      if (!sessionStorage.getItem(storageKey)) {
        sessionStorage.setItem(storageKey, '1');
        if ('caches' in window) {
          try {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          } catch {
            // ignore
          }
        }
        window.location.reload();
        return new Promise<never>(() => { });
      }
      throw err;
    }
  });
}

class ChunkErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  handleRecover = async () => {
    sessionStorage.removeItem('osan_chunk_reload_attempted');
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      } catch {
        // ignore
      }
    }
    if ('serviceWorker' in navigator) {
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
      } catch {
        // ignore
      }
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white gap-4">
          <AlertCircle className="w-10 h-10 text-amber-500" />
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-extrabold">App Update / Connection Required</h2>
            <p className="text-xs text-slate-500 dark:text-gray-400">
              A cached page failed to load. Click below to refresh and clear stale offline cache.
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleRecover}
            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-primary/20 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reload Application</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Lazy load page components for dynamic bundle chunking
const Login = lazyWithRetry(() => import('./pages/Login').then(m => ({ default: m.Login })));
const EmployeeDashboard = lazyWithRetry(() => import('./pages/EmployeeDashboard').then(m => ({ default: m.EmployeeDashboard })));
const CeoDashboard = lazyWithRetry(() => import('./pages/CeoDashboard').then(m => ({ default: m.CeoDashboard })));
const AccountantDashboard = lazyWithRetry(() => import('./pages/AccountantDashboard').then(m => ({ default: m.AccountantDashboard })));
const HrOverview = lazyWithRetry(() => import('./pages/hr/HrOverview').then(m => ({ default: m.HrOverview })));
const HrExceptions = lazyWithRetry(() => import('./pages/hr/HrExceptions').then(m => ({ default: m.HrExceptions })));
const HrCompanies = lazyWithRetry(() => import('./pages/hr/HrCompanies').then(m => ({ default: m.HrCompanies })));
const HrCompanyProfile = lazyWithRetry(() => import('./pages/hr/HrCompanyProfile').then(m => ({ default: m.HrCompanyProfile })));
const HrCompanyDocuments = lazyWithRetry(() => import('./pages/hr/HrCompanyDocuments').then(m => ({ default: m.HrCompanyDocuments })));
const HrVehicles = lazyWithRetry(() => import('./pages/hr/HrVehicles').then(m => ({ default: m.HrVehicles })));
const HrDirectory = lazyWithRetry(() => import('./pages/hr/HrDirectory').then(m => ({ default: m.HrDirectory })));
const HrEmployeeProfile = lazyWithRetry(() => import('./pages/hr/HrEmployeeProfile').then(m => ({ default: m.HrEmployeeProfile })));
const HrLeaves = lazyWithRetry(() => import('./pages/hr/HrLeaves').then(m => ({ default: m.HrLeaves })));
const HrOffice = lazyWithRetry(() => import('./pages/hr/HrOffice').then(m => ({ default: m.HrOffice })));
const HrReports = lazyWithRetry(() => import('./pages/hr/HrReports').then(m => ({ default: m.HrReports })));

const NotFound = () => <div className="p-8 text-center text-gray-400 font-medium">404 - Page Not Found</div>;

// Sleek fallback spinner
const PageLoader = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 space-y-3">
    <Loader2 className="w-8 h-8 text-primary animate-spin" />
    <span className="text-xs font-semibold text-gray-400 tracking-wider uppercase">Loading Workspace Module...</span>
  </div>
);

const hrLinks = [
  { label: 'Overview', path: '/hr/overview', icon: LayoutDashboard },
  { label: 'Exceptions', path: '/hr/exceptions', icon: AlertCircle },
  { label: 'Companies', path: '/hr/companies', icon: Building2 },
  { label: 'Company Docs', path: '/hr/company-documents', icon: FileCheck },
  { label: 'Vehicles', path: '/hr/vehicles', icon: Car },
  { label: 'Directory', path: '/hr/directory', icon: Users },
  { label: 'Leaves', path: '/hr/leaves', icon: CalendarX },
  { label: 'Reports', path: '/hr/reports', icon: FileSpreadsheet },
  { label: 'Office Setup', path: '/hr/office', icon: MapPin },
];

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <BrowserRouter>
          <AuthProvider>
            <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30">
              <ChunkErrorBoundary>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/login" element={<Login />} />

                    {/* Employee Routes */}
                    <Route element={<ProtectedRoute allowedRoles={['Employee']} />}>
                      <Route path="/dashboard" element={<EmployeeDashboard />} />
                    </Route>

                    {/* HR Routes */}
                    <Route element={<ProtectedRoute allowedRoles={['HR']} />}>
                      <Route path="/hr" element={<DashboardLayout title="HR Portal" links={hrLinks} />}>
                        <Route index element={<Navigate to="overview" replace />} />
                        <Route path="overview" element={<HrOverview />} />
                        <Route path="exceptions" element={<HrExceptions />} />
                        <Route path="companies" element={<HrCompanies />} />
                        <Route path="company/:id" element={<HrCompanyProfile />} />
                        <Route path="company-documents" element={<HrCompanyDocuments />} />
                        <Route path="vehicles" element={<HrVehicles />} />
                        <Route path="directory" element={<HrDirectory />} />
                        <Route path="employee/:id" element={<HrEmployeeProfile />} />
                        <Route path="leaves" element={<HrLeaves />} />
                        <Route path="reports" element={<HrReports />} />
                        <Route path="office" element={<HrOffice />} />
                      </Route>
                    </Route>

                    {/* CEO Routes */}
                    <Route element={<ProtectedRoute allowedRoles={['CEO']} />}>
                      <Route path="/ceo" element={<CeoDashboard />} />
                    </Route>

                    {/* Accountant Routes */}
                    <Route element={<ProtectedRoute allowedRoles={['Accountant']} />}>
                      <Route path="/accountant" element={<AccountantDashboard />} />
                    </Route>

                    <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </ChunkErrorBoundary>

              <InstallPrompt />
              <OfflineBanner />
            </div>
          </AuthProvider>
        </BrowserRouter>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
