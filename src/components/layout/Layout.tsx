import React from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { ChatBot } from '../chat/ChatBot';

interface LayoutProps {
  children: React.ReactNode;
}

const NO_SHELL_ROUTES = ['/login'];

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { pathname } = useLocation();
  const isShell = !NO_SHELL_ROUTES.includes(pathname);

  if (!isShell) {
    // Login page: render with no sidebar/header
    return <>{children}</>;
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-wrapper">
        <Header />
        <main className="main-content">
          {children}
        </main>
      </div>
      <ChatBot />
    </div>
  );
};
