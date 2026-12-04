import { createRoot } from 'react-dom/client';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-700.css';
import './styles/base.css';
import './styles/pages.css';
import './styles/v2.css';
import './styles/home.css';
import './styles/look.css';
import './lib/install';
import App from './App';
import { applyTheme, loadSettings, StoreProvider } from './lib/store';

const root = createRoot(document.getElementById('root')!);
loadSettings().then(
  (initial) => {
    applyTheme(initial);
    root.render(<StoreProvider initial={initial}><App /></StoreProvider>);
    // Ask the browser not to evict the database when the disk runs low.
    void navigator.storage?.persist?.();
  },
  () => root.render(
    <p className="fatal">
      تعذّر فتح قاعدة البيانات المحلية. أغلق وضع التصفح الخفي أو اسمح بتخزين بيانات الموقع.<br />
      Impossible d’ouvrir la base locale. Quittez la navigation privée ou autorisez le stockage du site.
    </p>,
  ),
);
