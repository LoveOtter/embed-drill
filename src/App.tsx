import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { BankProvider } from './hooks/useBank';
import { ProgressProvider } from './hooks/useProgress';
import { AuditPage } from './pages/AuditPage';
import { BankPage } from './pages/BankPage';
import { ExamPage } from './pages/ExamPage';
import { HomePage } from './pages/HomePage';
import { PracticePage } from './pages/PracticePage';
import { ReviewPage } from './pages/ReviewPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <BankProvider>
      <ProgressProvider>
        <HashRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/bank" element={<BankPage />} />
              <Route path="/paper/:paperId" element={<PracticePage mode="paper" />} />
              <Route path="/topic/:topicId" element={<PracticePage mode="topic" />} />
              <Route path="/q/:questionId" element={<PracticePage mode="single" />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/review/:reviewType" element={<PracticePage mode="review" />} />
              <Route path="/exam" element={<ExamPage />} />
              <Route path="/audit" element={<AuditPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </HashRouter>
      </ProgressProvider>
    </BankProvider>
  );
}
