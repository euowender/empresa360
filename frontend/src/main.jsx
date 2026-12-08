import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App.jsx';
import { isDemoMode } from './demo/demoMode.js';
import './styles.css';

// No GitHub Pages não há fallback de SPA no servidor: o modo de demonstração
// usa HashRouter (URLs como /empresa360/#/produtos) para qualquer rota abrir
// direto, sem depender de reescrita de URL. Fora do demo, BrowserRouter.
const Router = isDemoMode() ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>,
);
