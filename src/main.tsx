import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { installMockApi } from './demo/mockApi';
import { App } from './App';
import { BASE_PATH } from './api';
import './styles.css';

// Demo-Build (npm run build:demo): Server läuft im Browser nach, ohne echte Adresszeile
const DEMO = import.meta.env.VITE_DEMO === '1';
document.documentElement.lang = 'de'; // für deutsche Silbentrennung
if (DEMO) installMockApi();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {DEMO ? (
      <MemoryRouter initialEntries={['/plan']}>
        <App />
      </MemoryRouter>
    ) : (
      <BrowserRouter basename={BASE_PATH.replace(/\/$/, '') || '/'}>
        <App />
      </BrowserRouter>
    )}
  </StrictMode>,
);
