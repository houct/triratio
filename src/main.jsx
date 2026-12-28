import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

window.__bootStep(85, '正在點亮聖域光之階梯…');
const root = createRoot(document.getElementById('root'));
root.render(<App />);
