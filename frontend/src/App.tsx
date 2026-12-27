import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { pageVariants } from '@/animations/motionVariants';
import { CustomerLayout } from '@/layouts/CustomerLayout';
import { AboutPage } from '@/pages/AboutPage';
import { CartPage } from '@/pages/CartPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { ContactPage } from '@/pages/ContactPage';
import { FoodDetailsPage } from '@/pages/FoodDetailsPage';
import { HomePage } from '@/pages/HomePage';
import { MenuPage } from '@/pages/MenuPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OffersPage } from '@/pages/OffersPage';
import { OrderConfirmationPage } from '@/pages/OrderConfirmationPage';
import { OrderHistoryPage } from '@/pages/OrderHistoryPage';
import { OrderTrackingPage } from '@/pages/OrderTrackingPage';
import { PaymentResultPage } from '@/pages/PaymentResultPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { RecommendationsPage } from '@/pages/RecommendationsPage';
import { ReviewsPage } from '@/pages/ReviewsPage';
import { StaffLoginPage } from '@/pages/StaffLoginPage';
import { TermsPage } from '@/pages/TermsPage';
import { useAuthStore } from '@/store/useAuthStore';
import type { UserRole } from '@/types';

// Staff screens are code-split so customer pages never download charts or dashboard code.
const AdminMenuPage = lazy(() =>
  import('@/pages/admin/AdminMenuPage').then((m) => ({
    default: m.AdminMenuPage,
  }))
);
const AdminOffersPage = lazy(() =>
  import('@/pages/admin/AdminOffersPage').then((m) => ({
    default: m.AdminOffersPage,
  }))
);
const AdminOrdersPage = lazy(() =>
  import('@/pages/admin/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  }))
);
const AdminOverviewPage = lazy(() =>
  import('@/pages/admin/AdminOverviewPage').then((m) => ({
    default: m.AdminOverviewPage,
  }))
);
const AdminPaymentsPage = lazy(() =>
  import('@/pages/admin/AdminPaymentsPage').then((m) => ({
    default: m.AdminPaymentsPage,
  }))
);
const AdminReviewsPage = lazy(() =>
  import('@/pages/admin/AdminReviewsPage').then((m) => ({
    default: m.AdminReviewsPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({
    default: m.AdminSettingsPage,
  }))
);
const AdminStaffPage = lazy(() =>
  import('@/pages/admin/AdminStaffPage').then((m) => ({
    default: m.AdminStaffPage,
  }))
);
const AdminTablesPage = lazy(() =>
  import('@/pages/admin/AdminTablesPage').then((m) => ({
    default: m.AdminTablesPage,
  }))
);
const KitchenDashboardPage = lazy(() =>
  import('@/pages/KitchenDashboardPage').then((m) => ({
    default: m.KitchenDashboardPage,
  }))
);
const WaiterDashboardPage = lazy(() =>
  import('@/pages/WaiterDashboardPage').then((m) => ({
    default: m.WaiterDashboardPage,
  }))
);
const AdminLayout = lazy(() =>
  import('@/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const KitchenLayout = lazy(() =>
  import('@/layouts/KitchenLayout').then((m) => ({ default: m.KitchenLayout }))
);

const SITE_NAME = 'SmartDine';
const ROUTE_TITLES: Array<[RegExp, string]> = [
  [/^\/$/, 'Authentic Indian Dining and Table Ordering'],
  [/^\/menu\/.+/, 'Dish Details'],
  [/^\/menu/, 'Menu'],
  [/^\/offers/, 'Offers'],
  [/^\/recommendations/, 'Pairings and Recommendations'],
  [/^\/(reviews|ratings)/, 'Ratings and Reviews'],
  [/^\/about/, 'Our Story'],
  [/^\/contact/, 'Contact'],
  [/^\/cart/, 'Your Tray'],
  [/^\/checkout/, 'Checkout'],
  [/^\/payment-result/, 'Payment Status'],
  [/^\/order-confirmation/, 'Order Confirmed'],
  [/^\/orders/, 'Your Orders'],
  [/^\/privacy/, 'Privacy Policy'],
  [/^\/terms/, 'Terms and Conditions'],
  [/^\/staff/, 'Staff Sign In'],
  [/^\/kitchen/, 'Kitchen Display'],
  [/^\/waiter/, 'Waiter Dashboard'],
  [/^\/admin/, 'Administration'],
];

function RequireRole({ roles, children }: { roles: UserRole[]; children: React.ReactNode }) {
  const { user, accessToken } = useAuthStore();
  if (!accessToken || !user) {
    return <Navigate to="/staff/login" replace />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to="/staff/login" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const location = useLocation();

  useEffect(() => {
    const match = ROUTE_TITLES.find(([re]) => re.test(location.pathname));
    document.title = match ? `${match[1]} | ${SITE_NAME}` : `Page not found | ${SITE_NAME}`;
  }, [location.pathname]);

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname.split('/')[1] || 'home'}
        variants={pageVariants}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <Suspense
          fallback={
            <div role="status" className="p-10 text-center text-sm text-ink-muted">
              Loading...
            </div>
          }
        >
          <Routes location={location}>
            {/* Customer Routes */}
            <Route element={<CustomerLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/menu" element={<MenuPage />} />
              <Route path="/menu/:slug" element={<FoodDetailsPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/offers" element={<OffersPage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/ratings" element={<ReviewsPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/payment-result" element={<PaymentResultPage />} />
              <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
              <Route path="/orders/history" element={<OrderHistoryPage />} />
              <Route path="/orders/:orderId" element={<OrderTrackingPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Staff Login */}
            <Route path="/staff/login" element={<StaffLoginPage />} />

            {/* Kitchen Display System */}
            <Route
              path="/kitchen"
              element={
                <RequireRole roles={['admin', 'manager', 'kitchen']}>
                  <KitchenLayout />
                </RequireRole>
              }
            >
              <Route index element={<KitchenDashboardPage />} />
            </Route>

            {/* Waiter Dashboard */}
            <Route
              path="/waiter"
              element={
                <RequireRole roles={['admin', 'manager', 'waiter']}>
                  <AdminLayout />
                </RequireRole>
              }
            >
              <Route index element={<WaiterDashboardPage />} />
            </Route>

            {/* Administration Panel */}
            <Route
              path="/admin"
              element={
                <RequireRole roles={['admin', 'manager']}>
                  <AdminLayout />
                </RequireRole>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="menu" element={<AdminMenuPage />} />
              <Route path="tables" element={<AdminTablesPage />} />
              <Route path="offers" element={<AdminOffersPage />} />
              <Route path="reviews" element={<AdminReviewsPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="staff" element={<AdminStaffPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

export default App;
