import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {cleanupLegacyStorage} from './utils/legacyCleanup';
import { applyPartColors } from './utils/partsStore';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './fonts-offline.css';
import './index.css';
import {installUiFeedback} from './utils/uiFeedback';
import {installAppFeel} from './utils/appFeel';
import {installFullscreenLock} from './utils/fullscreenLock';

// soft button clicks + full screen on the first tap
installUiFeedback();
// the page holds still: no selection handles, drag ghosts, pinch-zoom or page pull
installAppFeel();
// «تقييد ملء الشاشة»
installFullscreenLock();

cleanupLegacyStorage();
applyPartColors();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
