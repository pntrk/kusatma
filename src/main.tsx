import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
// Yazı tipleri oyunla birlikte paketlenir: yayın sayfasında ve çevrimdışı da aynı görünür.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-ext-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/courier-prime/latin-ext-700.css';
import './styles.css';
import './layout.css';
import './night.css';
import './map.css';
import './guide.css';
import './fx.css';
import './slot.css';
import './scene.css';
import './story.css';
import './raid.css';
import './climate.css';
import './inventory.css';
import './polish.css';
import './simple.css';
import './depth.css';
import './figures.css';
import './online.css';
import './command.css';
import './winter-ui.css';
import './twom.css';
import './showcase.css';
import './planboard.css';
import './expedition.css';
import './craft.css';
import './raidstage.css';
import './mobile.css';
import './nightfilm.css';
import './neon.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
