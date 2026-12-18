import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import Layout from './components/Layout.jsx';
import { AuthProvider, RequirePin, ThemeProvider } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Catalog from './pages/explore/Catalog.jsx';
import Explorer from './pages/explore/Explorer.jsx';
import Collections from './pages/explore/Collections.jsx';
import Analyze from './pages/analyze/Analyze.jsx';
import SqlStudio from './pages/create/SqlStudio.jsx';
import Derived from './pages/create/Derived.jsx';
import Review from './pages/wrangle/Review.jsx';
import Sources from './pages/wrangle/Sources.jsx';
import Pipelines from './pages/wrangle/Pipelines.jsx';
import Settings from './pages/Settings.jsx';

const owner = (el) => <RequirePin>{el}</RequirePin>;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="login" element={<Login />} />
              <Route path="explore" element={<Catalog />} />
              <Route path="explore/explorer" element={<Explorer />} />
              <Route path="explore/collections" element={<Collections />} />
              <Route path="analyze" element={<Analyze />} />
              <Route path="create" element={owner(<SqlStudio />)} />
              <Route path="create/derived" element={owner(<Derived />)} />
              <Route path="wrangle" element={owner(<Review />)} />
              <Route path="wrangle/sources" element={owner(<Sources />)} />
              <Route path="wrangle/pipelines" element={owner(<Pipelines />)} />
              <Route path="settings" element={owner(<Settings />)} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
);
