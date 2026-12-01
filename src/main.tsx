import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import DebugAudioScreen from './components/DebugAudioScreen';
import DebugListenImageScreen from './components/DebugListenImageScreen';
import './index.css';
import { initPwa } from './lib/pwa';

initPwa();

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element not found. Cannot mount the application.');
}

// Hidden diagnostics pages for field-testing on real devices -
// intentionally not linked from any UI:
//   #debug-tts    audio/mic pipeline
//   #debug-pic    listening-image-choice tile layout
const isDebugAudio = window.location.hash === '#debug-tts';
const isDebugPic = window.location.hash === '#debug-pic';

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    {isDebugAudio ? <DebugAudioScreen /> : isDebugPic ? <DebugListenImageScreen /> : <App />}
  </React.StrictMode>,
);
