import { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const isLanding = pathname === '/';

  return (
    <main
      key={pathname}
      id="main"
      className={`app-main${isLanding ? ' app-main--landing' : ''}`}
    >
      {children}
    </main>
  );
}
