import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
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
import './inventory.css';
import './mobile.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
