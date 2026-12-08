import { lazy, Suspense } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import BookParcelPage from './pages/BookParcelPage.jsx';
import MyParcelsPage from './pages/MyParcelsPage.jsx';
import NavBar from './components/NavBar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

const AgentPanel = lazy(() => import('./pages/AgentPanel.jsx'));

export default function App() {
  return (
    <>
      <NavBar />
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route element={<ProtectedRoute roles={['customer']} />}>
          <Route path="/book" element={<BookParcelPage />} />
          <Route path="/my-parcels" element={<MyParcelsPage />} />
        </Route>
        <Route element={<ProtectedRoute roles={['agent']} />}>
          <Route path="/agent" element={<Suspense fallback={<div className="page-shell empty-state">Loading agent tools...</div>}><AgentPanel /></Suspense>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
