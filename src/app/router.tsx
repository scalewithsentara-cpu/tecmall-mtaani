import { Navigate, createBrowserRouter } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { HomePage } from '../features/home/HomePage';
import { SupportPage } from '../features/home/SupportPage';
import { NotFoundPage } from '../features/home/NotFoundPage';
import { DiagnosticsPage } from '../features/diagnostics/DiagnosticsPage';
import { GadgetsPage } from '../features/gadgets/GadgetsPage';
import { NearbyPage } from '../features/nearby/NearbyPage';
import { MarketplacePage } from '../features/marketplace/MarketplacePage';
import { BusinessHubPage } from '../features/business/BusinessHubPage';
import { AccountPage } from '../features/account/AccountPage';
import { SignInPage } from '../features/auth/SignInPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { EnquiriesPage } from '../features/enquiries/EnquiriesPage';
import { AdminPage } from '../features/admin/AdminPage';
import { SharedAnswerPage } from '../features/diagnostics/SharedAnswerPage';
import { ShopLinkPage } from '../features/nearby/ShopLinkPage';

/**
 * One route per pillar; each pillar owns its folder under src/features so the
 * domains stay architecturally distinct (brief, section 11).
 */
export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  {
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'diagnostics/*', element: <DiagnosticsPage /> },
      { path: 'a/:shareId', element: <SharedAnswerPage /> },
      { path: 'gadgets/*', element: <GadgetsPage /> },
      { path: 'nearby/*', element: <NearbyPage /> },
      { path: 'marketplace/*', element: <MarketplacePage /> },
      { path: 'intelligence/*', element: <Navigate to="/" replace /> },
      { path: 'business/*', element: <BusinessHubPage /> },
      { path: 'support', element: <SupportPage /> },
      { path: 'enquiries/*', element: <RequireAuth allowGuest><EnquiriesPage /></RequireAuth> },
      { path: 'admin', element: <RequireAuth roles={['admin']}><AdminPage /></RequireAuth> },
      { path: 'account', element: <RequireAuth><AccountPage /></RequireAuth> },
      // A shop's readable link, e.g. /iconictechstore. Named routes above always win.
      { path: ':slug', element: <ShopLinkPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
