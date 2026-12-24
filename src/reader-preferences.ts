import type { ReaderDisplay } from './ReaderChrome';
export const readerPreferences = (): ReaderDisplay => {
  const fallback: ReaderDisplay = {
    size: window.matchMedia('(max-width:760px)').matches ? 20 : 18,
    theme: 'default',
    font: 'serif',
    width: 'medium',
  };
  try {
    const saved = JSON.parse(localStorage.getItem('remo-reader-display') || '{}') || {};
    return {
      size:
        Number.isInteger(saved.size) && saved.size >= 14 && saved.size <= 28 ? saved.size : fallback.size,
      theme: ['default', 'light', 'sepia', 'dark'].includes(saved.theme) ? saved.theme : 'default',
      font: saved.font === 'sans' ? 'sans' : 'serif',
      width: ['narrow', 'medium', 'wide'].includes(saved.width) ? saved.width : 'medium',
    };
  } catch {
    return fallback;
  }
};
