import {createRoot} from 'react-dom/client';
import {useEffect, useState} from 'react';
import App from './App.tsx';
import {LoginScreen} from './components/LoginScreen';
import {LandingPage} from './components/landing/LandingPage';
import {clearSession, readSession, writeSession} from './auth/session';
import './index.css';

const LANDING_HASH = '#/conheca';

function Root() {
  const [userEmail, setUserEmail] = useState<string | null>(() => readSession());
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (hash.startsWith(LANDING_HASH)) {
    return (
      <LandingPage
        isAuthenticated={!!userEmail}
        onEnter={() => {
          window.history.pushState(null, '', window.location.pathname + window.location.search);
          setHash('');
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  if (!userEmail) {
    return (
      <LoginScreen
        onAuthenticated={(email, remember) => {
          writeSession(email, remember);
          setUserEmail(email);
        }}
      />
    );
  }

  return (
    <App
      userEmail={userEmail}
      onLogout={() => {
        clearSession();
        setUserEmail(null);
      }}
    />
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
