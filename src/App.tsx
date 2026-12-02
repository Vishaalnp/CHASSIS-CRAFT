import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './i18n';
import { AuthProvider, dashboardPathForUser, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ChassisAssistantWidget } from './components/ai/ChassisAssistantWidget';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ChassisMarketplacePage } from './pages/ChassisMarketplacePage';
import { BudgetPlannerPage } from './pages/BudgetPlannerPage';
import {
  AboutPage,
  ComparePreviewPage,
  ContactPage,
  DesignsPage,
  HowItWorksPage,
  ManufacturersPage,
  ReviewsPage,
} from './pages/PublicMarketplacePages';
import {
  AdminDashboardPage,
  CustomerDashboardPage,
  ManufacturerDashboardPage,
} from './pages/RoleDashboards';
import { OwnerOperationsPage } from './pages/workshop/OwnerOperationsPage';
import { ProjectManagerPage } from './pages/workshop/ProjectManagerPage';
import { SupervisorOperationsPage } from './pages/workshop/SupervisorOperationsPage';
import { AccountantOperationsPage } from './pages/workshop/AccountantOperationsPage';
import type { Role, SubRole } from './types/domain';

const LazyStudio3DPage = lazy(() =>
  import('./pages/Studio3DPage').then((m) => ({ default: m.Studio3DPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15000,
      retry: 1,
    },
  },
});

function RequireRoleRoute({
  allowedRole,
  allowedSubRoles,
  children,
}: {
  allowedRole: Role;
  allowedSubRoles?: SubRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] text-sm text-[#142B45]/80">
        Verifying session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== allowedRole) {
    return <Navigate to={dashboardPathForUser(user)} replace />;
  }
  if (allowedSubRoles && !allowedSubRoles.includes(user.subRole)) {
    return <Navigate to={dashboardPathForUser(user)} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/chassis" element={<ChassisMarketplacePage />} />
                <Route path="/manufacturers" element={<ManufacturersPage />} />
                <Route path="/compare" element={<ComparePreviewPage />} />
                <Route path="/bus-designs" element={<DesignsPage mode="Bus" />} />
                <Route path="/lorry-designs" element={<DesignsPage mode="Lorry" />} />
                <Route
                  path="/3d-studio"
                  element={
                    <Suspense
                      fallback={
                        <div className="w-screen h-screen bg-[#0E2035] text-[#F28C28] flex items-center justify-center text-sm font-medium">
                          Initializing 3D Engineering Bay...
                        </div>
                      }
                    >
                      <LazyStudio3DPage />
                    </Suspense>
                  }
                />
                <Route path="/budget-planner" element={<BudgetPlannerPage />} />
                <Route path="/how-it-works" element={<HowItWorksPage />} />
                <Route path="/reviews" element={<ReviewsPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Customer Portal */}
                <Route
                  path="/dashboard/customer"
                  element={
                    <RequireRoleRoute allowedRole="CUSTOMER">
                      <CustomerDashboardPage />
                    </RequireRoleRoute>
                  }
                />

                {/* Workshop ERP Overview + Dedicated Department Operations */}
                <Route
                  path="/dashboard/manufacturer"
                  element={
                    <RequireRoleRoute allowedRole="MANUFACTURER">
                      <ManufacturerDashboardPage />
                    </RequireRoleRoute>
                  }
                />
                <Route
                  path="/dashboard/manufacturer/owner"
                  element={
                    <RequireRoleRoute allowedRole="MANUFACTURER" allowedSubRoles={['OWNER']}>
                      <OwnerOperationsPage />
                    </RequireRoleRoute>
                  }
                />
                <Route
                  path="/dashboard/manufacturer/project-manager"
                  element={
                    <RequireRoleRoute
                      allowedRole="MANUFACTURER"
                      allowedSubRoles={['OWNER', 'PROJECT_MANAGER']}
                    >
                      <ProjectManagerPage />
                    </RequireRoleRoute>
                  }
                />
                <Route
                  path="/dashboard/manufacturer/supervisor"
                  element={
                    <RequireRoleRoute
                      allowedRole="MANUFACTURER"
                      allowedSubRoles={['OWNER', 'PROJECT_MANAGER', 'SUPERVISOR']}
                    >
                      <SupervisorOperationsPage />
                    </RequireRoleRoute>
                  }
                />
                <Route
                  path="/dashboard/manufacturer/accountant"
                  element={
                    <RequireRoleRoute
                      allowedRole="MANUFACTURER"
                      allowedSubRoles={['OWNER', 'ACCOUNTANT']}
                    >
                      <AccountantOperationsPage />
                    </RequireRoleRoute>
                  }
                />

                {/* Admin Portal */}
                <Route
                  path="/dashboard/admin"
                  element={
                    <RequireRoleRoute allowedRole="ADMIN">
                      <AdminDashboardPage />
                    </RequireRoleRoute>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <ChassisAssistantWidget />
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
