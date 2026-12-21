import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { ChoresPage } from '@/features/chores/ChoresPage'
import { InventoryDetailPage } from '@/features/inventory/InventoryDetailPage'
import { InventoryPage } from '@/features/inventory/InventoryPage'
import { MaintenancePage } from '@/features/maintenance/MaintenancePage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { GroceriesPage } from '@/features/groceries/GroceriesPage'
import { MembersPage } from '@/features/households/MembersPage'
import { OnboardingPage } from '@/features/households/OnboardingPage'
import { InvitationsPage } from '@/features/invitations/InvitationsPage'
import { BillsPage } from '@/features/bills/BillsPage'
import { ExpensesPage } from '@/features/expenses/ExpensesPage'
import { PantryPage } from '@/features/pantry/PantryPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { PublicOnly, RequireAuth, RequireHousehold } from './guards'
import { NotFoundPage } from './NotFoundPage'

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
    ],
  },
  // Reachable from the e-mail link whether or not a session already exists.
  { path: '/reset-password', element: <ResetPasswordPage /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/onboarding', element: <OnboardingPage /> },
      {
        element: (
          <RequireHousehold>
            <AppLayout />
          </RequireHousehold>
        ),
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'groceries', element: <GroceriesPage /> },
          { path: 'members', element: <MembersPage /> },
          { path: 'settings', element: <SettingsPage /> },
          { path: 'invitations', element: <InvitationsPage /> },
          { path: 'chores', element: <ChoresPage /> },
          { path: 'calendar', element: <CalendarPage /> },
          { path: 'pantry', element: <PantryPage /> },
          { path: 'inventory', element: <InventoryPage /> },
          { path: 'inventory/:id', element: <InventoryDetailPage /> },
          { path: 'maintenance', element: <MaintenancePage /> },
          { path: 'bills', element: <BillsPage /> },
          { path: 'expenses', element: <ExpensesPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
