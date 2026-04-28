import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';

export const Layout = () => {
  return (
    <div className="layout-container">
      <Sidebar />
      <div className="content-area">
        <TopBar />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
};
