import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import BiblePage from './pages/BiblePage.jsx'
import PARsPage from './pages/PARsPage.jsx'
import { useData } from './hooks/useData.jsx'

export default function App() {
  const { toast } = useData()
  return (
    <>
      <Layout>
        <Routes>
          <Route path="/" element={<Navigate to="/bible" replace />} />
          <Route path="/bible" element={<BiblePage />} />
          <Route path="/pars" element={<PARsPage />} />
          <Route path="*" element={<Navigate to="/bible" replace />} />
        </Routes>
      </Layout>
      {toast && <div className="toast">{toast}</div>}
    </>
  )
}
