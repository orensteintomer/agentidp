import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import HumanDetailPage from './pages/HumanDetailPage';
import AgentDetailPage from './pages/AgentDetailPage';
import OnboardingPage from './pages/OnboardingPage';
import PoliciesPage from './pages/PoliciesPage';
import DetectionsPage from './pages/DetectionsPage';
import FindFixPage from './pages/FindFixPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/humans/:id" element={<HumanDetailPage />} />
          <Route path="/agents/:id" element={<AgentDetailPage />} />
          <Route path="/onboard" element={<OnboardingPage />} />
          <Route path="/policies" element={<PoliciesPage />} />
          <Route path="/detections" element={<DetectionsPage />} />
          <Route path="/find-fix" element={<FindFixPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
