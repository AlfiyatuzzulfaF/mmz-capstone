'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type NavTabId = 'overview' | 'jadwal' | 'pelanggan' | 'paket' | 'keuangan';

export interface NavTabItem {
  id: NavTabId;
  label: string;
}

export const NAV_TABS: NavTabItem[] = [
  { id: 'overview', label: 'Ringkasan Operasional' },
  { id: 'jadwal', label: 'Jadwal Sesi' },
  { id: 'pelanggan', label: 'Pelanggan' },
  { id: 'paket', label: 'Paket Layanan' },
  { id: 'keuangan', label: 'Laporan Finansial' },
];

interface NavigationContextType {
  activeTab: NavTabId;
  setActiveTab: (tab: NavTabId) => void;
  activeTabLabel: string;
}

const NavigationContext = createContext<NavigationContextType>({
  activeTab: 'overview',
  setActiveTab: () => {},
  activeTabLabel: 'Ringkasan Operasional',
});

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<NavTabId>('overview');

  const activeTabLabel =
    NAV_TABS.find((tab) => tab.id === activeTab)?.label ?? 'Ringkasan Operasional';

  useEffect(() => {
    document.title = `${activeTabLabel} — MMZ Studio Foto`;
  }, [activeTabLabel]);

  return (
    <NavigationContext.Provider value={{ activeTab, setActiveTab, activeTabLabel }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
}
