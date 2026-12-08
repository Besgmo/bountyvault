import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { open, warmUp } from './boot';
import { loadDevConfig } from './config';
import { pour } from './pour';
import './styles.css';
import { devAccounts, initWallet } from './wallet';

pour();
loadDevConfig().then(async (accounts) => {
  devAccounts.set(accounts);
  initWallet();
  await warmUp();
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
  await open();
});
