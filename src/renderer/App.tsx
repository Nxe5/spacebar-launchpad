import { useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import LoadingScreen from './components/LoadingScreen';
import UpdateNotification from './components/UpdateNotification';
import { useAppStore } from './store/appStore';

function App() {
  const { initialized, initialize } = useAppStore();

  useEffect(() => {
    initialize();
  }, [initialize]);

  // Show loading screen until initialization is complete
  if (!initialized) {
    return <LoadingScreen />;
  }

  return (
    <div className="flex h-screen flex-col bg-background text-foreground">
      <Header />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <MainContent />
      </div>
      <UpdateNotification />
    </div>
  );
}

export default App;

