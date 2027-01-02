import React, { useEffect, useState } from 'react';
import { AquariumWallPage } from './pages/AquariumWallPage';
import { UploadPage } from './pages/UploadPage';

type RoutePath = '/' | '/upload';

function getCurrentRoute(): RoutePath {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname.startsWith('/upload') ? '/upload' : '/';
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RoutePath>(() => getCurrentRoute());
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getCurrentRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (next: RoutePath) => {
    if (window.location.pathname !== next) {
      window.history.pushState({}, '', next);
    }
    setRoute(next);
  };

  if (route === '/upload') {
    return (
      <UploadPage
        initialFile={pendingUploadFile}
        onConsumeInitialFile={() => setPendingUploadFile(null)}
        onBackToWall={() => navigate('/')}
      />
    );
  }

  return (
    <AquariumWallPage
      onNavigateUpload={(file?: File) => {
        if (file) setPendingUploadFile(file);
        navigate('/upload');
      }}
    />
  );
};

export default App;
