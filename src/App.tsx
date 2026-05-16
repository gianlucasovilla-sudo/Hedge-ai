import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Login }       from './pages/Login';
import { Terminal }    from './pages/Terminal';
import { Exposures }   from './pages/Exposures';
import { Strategy }    from './pages/Strategy';
import { Settings }    from './pages/Settings';
import { Derivatives } from './pages/Derivatives';
import { Profile }     from './pages/Profile';
import { Contacts }    from './pages/Contacts';
import { Volatility }  from './pages/Volatility';
import { Resoconto }    from './pages/Resoconto';
import { Backtesting }  from './pages/Backtesting';
import { Onboarding }   from './pages/Onboarding';
import { Education }    from './pages/Education';
import { DataRoom }     from './pages/DataRoom';
import { Monitoring }   from './pages/Monitoring';
import { Alerts }       from './pages/Alerts';
import { BankDossier }  from './pages/BankDossier';
import { HedgeRecognition }    from './pages/HedgeRecognition';
import { ScenarioSimulation }  from './pages/ScenarioSimulation';

export default function App() {
  return (
    <Layout>
      <Routes>
        {/* Public */}
        <Route path="/login" element={<Login />} />

        {/* Protected */}
        <Route path="/" element={<Navigate to="/terminal" replace />} />
        <Route path="/terminal"     element={<ProtectedRoute><Terminal /></ProtectedRoute>} />
        <Route path="/exposures"    element={<ProtectedRoute><Exposures /></ProtectedRoute>} />
        <Route path="/strategy"     element={<ProtectedRoute><Strategy /></ProtectedRoute>} />
        <Route path="/settings"     element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/derivatives"  element={<ProtectedRoute><Derivatives /></ProtectedRoute>} />
        <Route path="/profile"      element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/contacts"     element={<ProtectedRoute><Contacts /></ProtectedRoute>} />
        <Route path="/volatility"   element={<ProtectedRoute><Volatility /></ProtectedRoute>} />
        <Route path="/resoconto"    element={<ProtectedRoute><Resoconto /></ProtectedRoute>} />
        <Route path="/backtesting"  element={<ProtectedRoute><Backtesting /></ProtectedRoute>} />
        <Route path="/onboarding"   element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
        <Route path="/education"    element={<ProtectedRoute><Education /></ProtectedRoute>} />
        <Route path="/dataroom"     element={<ProtectedRoute><DataRoom /></ProtectedRoute>} />
        <Route path="/monitoring"   element={<ProtectedRoute><Monitoring /></ProtectedRoute>} />
        <Route path="/alerts"       element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
        <Route path="/bank-dossier" element={<ProtectedRoute><BankDossier /></ProtectedRoute>} />
        <Route path="/hedge-recognition" element={<ProtectedRoute><HedgeRecognition /></ProtectedRoute>} />
        <Route path="/scenario"          element={<ProtectedRoute><ScenarioSimulation /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/terminal" replace />} />
      </Routes>
    </Layout>
  );
}
