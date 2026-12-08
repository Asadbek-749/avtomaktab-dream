import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppRouter } from './router';
import { ErrorBoundary } from './components/ErrorBoundary';

function App() {
  // Initialize theme from localStorage
  useEffect(() => {
    const isDark = localStorage.getItem('theme') === 'dark';
    if (isDark) {
      document.documentElement.classList.add('dark');
    }
  }, []);

  return (
    <ErrorBoundary>
      {/* Tizimda "harakatni kamaytirish" yoqilgan bo'lsa, framer-motion animatsiyalari ham o'chadi */}
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
