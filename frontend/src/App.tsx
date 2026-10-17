import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { ComposePage } from './pages/ComposePage';
import { EmailDetailPage } from './pages/EmailDetailPage';
import { EmailListPage } from './pages/EmailListPage';
import { LoginPage } from './pages/LoginPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        {/* pages with sidebar */}
        <Route element={<DashboardLayout />}>
          <Route path="/scheduled" element={<EmailListPage key="scheduled" tab="scheduled" />} />
          <Route path="/sent" element={<EmailListPage key="sent" tab="sent" />} />
        </Route>

        {/* full width pages*/}
        <Route path="/compose" element={<ComposePage />} />
        <Route path="/emails/:id" element={<EmailDetailPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/scheduled" replace />} />
    </Routes>
  );
}
