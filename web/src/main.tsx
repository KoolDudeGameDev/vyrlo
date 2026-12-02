import React from 'react';import {createRoot} from 'react-dom/client';import App from './App';import './style.css';import './styles/tokens.css';import './styles/base.css';import './styles/shell.css';import './styles/project.css';import './styles/screens.css';
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
