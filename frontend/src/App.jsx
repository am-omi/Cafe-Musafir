import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ROLES } from './constants/roles';
import LoginPage from './features/auth/LoginPage';
import ProtectedRoute from './features/auth/ProtectedRoute';
import CustomerOrderPage from './features/customer/CustomerOrderPage';
import PublicMenuPage from './features/customer/PublicMenuPage';
import DashboardPage from './features/dashboard/DashboardPage';
import OrdersPage from './features/orders/OrdersPage';
import ProxyOrderMenuPage from './features/orders/ProxyOrderMenuPage';
import ProxyOrdersPage from './features/orders/ProxyOrdersPage';
import OwnerDashboardPage from './features/owner/OwnerDashboardPage';
import OwnerMenuPage from './features/owner/OwnerMenuPage';
import OwnerReportPage from './features/owner/OwnerReportPage';
import ProductsPage from './features/products/ProductsPage';
import ReportsPage from './features/reports/ReportsPage';
import PublicReviewPage from './features/reviews/PublicReviewPage';
import ReviewsPage from './features/reviews/ReviewsPage';
import TablesPage from './features/tables/TablesPage';
import AdminLayout from './layouts/AdminLayout';
import OwnerLayout from './layouts/OwnerLayout';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public menu - customers order here */}
        <Route path="/" element={<PublicMenuPage />} />
        <Route path="/menu" element={<PublicMenuPage />} />
        <Route path="/order/:qrIdentifier" element={<CustomerOrderPage />} />
        <Route path="/review" element={<PublicReviewPage />} />
        <Route path="/admin/login" element={<LoginPage />} />

        <Route path="/admin" element={<ProtectedRoute role={ROLES.SUPER_ADMIN}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="proxy-orders" element={<ProxyOrdersPage />} />
          <Route path="proxy-orders/menu" element={<ProxyOrderMenuPage />} />
          <Route path="tables" element={<TablesPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="review" element={<ReviewsPage />} />
          <Route path="reports" element={<ReportsPage />} />
        </Route>

        <Route path="/owner" element={<ProtectedRoute role={ROLES.OWNER}><OwnerLayout /></ProtectedRoute>}>
          <Route index element={<OwnerDashboardPage />} />
          <Route path="menu" element={<OwnerMenuPage />} />
          <Route path="reports" element={<OwnerReportPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
