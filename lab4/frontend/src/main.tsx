import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import GalleryPage from './pages/GalleryPage';
import './styles/global.css';
createRoot(document.getElementById('root')!).render(<StrictMode><GalleryPage /></StrictMode>);
