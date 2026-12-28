import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/schibsted-grotesk/index.css';
import '@fontsource-variable/spline-sans-mono/index.css';
import './styles/base.css';
import App from './App';
import { StoreProvider } from './lib/store';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <StoreProvider><App /></StoreProvider>
      </MotionConfig>
    </BrowserRouter>
  </StrictMode>,
);
