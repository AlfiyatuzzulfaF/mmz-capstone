'use client';

import type { NotificationBookingItem } from '@/app/api/notifications/route';
import { NAV_TABS, useNavigation } from '@/context/navigation-context';
import { formatDisplayPhone, formatIndonesianDate } from '@/lib/utils';
import type { BookingListItem } from '@/types/booking';
import {
  ArrowRight,
  Bell,
  Bot,
  CalendarClock,
  CheckCheck,
  Loader2,
  RefreshCw,
  Search,
  Store,
  X,
} from 'lucide-react';
import Image from 'next/image';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const LAST_SEEN_STORAGE_KEY = 'mmz_last_seen_notification_booking_id';

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  menunggu_dp: {
    label: 'Menunggu DP',
    className: 'bg-amber-50 text-amber-700 border-amber-200/80',
  },
  terkonfirmasi: {
    label: 'Terkonfirmasi',
    className: 'bg-blue-50 text-blue-700 border-blue-200/80',
  },
  reschedule: {
    label: 'Reschedule',
    className: 'bg-purple-50 text-purple-700 border-purple-200/80',
  },
  selesai: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  },
};

/**
 * Komponen Navigasi Atas (Topbar) dengan gaya kapsul Zentra Clean SaaS.
 * Dilengkapi lonceng notifikasi real-time untuk memantau booking baru masuk (terutama dari bot WA n8n).
 */
export function Topbar() {
  const { activeTab, setActiveTab, setGlobalSearchQuery } = useNavigation();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationBookingItem[]>([]);
  const [isLoadingNotif, setIsLoadingNotif] = useState(false);
  const [lastSeenId, setLastSeenId] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    const saved = window.localStorage.getItem(LAST_SEEN_STORAGE_KEY);
    return saved ? Number(saved) || 0 : 0;
  });

  // State Quick Search Modal
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickSearchInput, setQuickSearchInput] = useState('');
  const [searchBookings, setSearchBookings] = useState<BookingListItem[]>([]);
  const [isLoadingSearch, setIsLoadingSearch] = useState(false);

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const fetchNotifications = useCallback(async (silent = false) => {
    try {
      if (!silent) setIsLoadingNotif(true);
      const res = await fetch('/api/notifications');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setNotifications(json.data);
      }
    } catch (err) {
      console.error('Gagal memuat notifikasi booking:', err);
    } finally {
      if (!silent) setIsLoadingNotif(false);
    }
  }, []);

  // Muat notifikasi saat awal & polling otomatis setiap 30 detik agar booking baru dari n8n langsung muncul
  useEffect(() => {
    let isCancelled = false;

    async function loadInitialAndPoll() {
      try {
        const res = await fetch('/api/notifications');
        const json = await res.json();
        if (!isCancelled && json.success && Array.isArray(json.data)) {
          setNotifications(json.data);
        }
      } catch (err) {
        console.error('Gagal memuat notifikasi booking:', err);
      }
    }

    loadInitialAndPoll();
    const interval = setInterval(loadInitialAndPoll, 30000);
    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Tutup dropdown saat klik di luar area atau tekan Escape
  useEffect(() => {
    if (!isNotifOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsNotifOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsNotifOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isNotifOpen]);

  const openQuickSearch = useCallback(async () => {
    setIsNotifOpen(false);
    setIsSearchOpen(true);
    setIsLoadingSearch(true);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    try {
      const res = await fetch('/api/bookings');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSearchBookings(json.data);
      }
    } catch (err) {
      console.error('Gagal memuat data untuk pencarian cepat:', err);
    } finally {
      setIsLoadingSearch(false);
    }
  }, []);

  // Shortcut keyboard Ctrl+K / Cmd+K untuk buka Quick Search dan Escape untuk menutup
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (isSearchOpen) {
          setIsSearchOpen(false);
        } else {
          openQuickSearch();
        }
      } else if (event.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isSearchOpen, openQuickSearch]);

  const searchResults = useMemo(() => {
    const q = quickSearchInput.trim().toLowerCase();
    if (!q) return searchBookings.slice(0, 6);
    const cleanId = q.startsWith('#') ? q.slice(1) : q;
    return searchBookings
      .filter(
        (b) =>
          b.namaCustomer.toLowerCase().includes(q) ||
          b.noWhatsapp.includes(q) ||
          b.namaPaket.toLowerCase().includes(q) ||
          String(b.idBooking).includes(cleanId)
      )
      .slice(0, 8);
  }, [searchBookings, quickSearchInput]);

  const handleApplySearchToTable = (queryText: string) => {
    setGlobalSearchQuery(queryText);
    setActiveTab('jadwal');
    setIsSearchOpen(false);
    setQuickSearchInput('');
  };

  // Hitung jumlah notifikasi belum dibaca (prioritas booking baru dari n8n atau ID lebih baru dari lastSeenId)
  const unreadCount = useMemo(() => {
    if (notifications.length === 0) return 0;
    if (lastSeenId === 0) {
      // Kunjungan pertama: sorot booking dari n8n atau yang masih menunggu DP
      const pendingOrN8n = notifications.filter(
        (n) => n.source === 'n8n' || n.statusBooking === 'menunggu_dp'
      );
      return pendingOrN8n.length;
    }
    return notifications.filter((n) => n.idBooking > lastSeenId).length;
  }, [notifications, lastSeenId]);

  const markAllAsRead = () => {
    const maxId = notifications.reduce(
      (max, item) => (item.idBooking > max ? item.idBooking : max),
      lastSeenId
    );
    if (maxId > 0) {
      setLastSeenId(maxId);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(LAST_SEEN_STORAGE_KEY, String(maxId));
      }
    }
  };

  const handleToggleNotif = () => {
    const nextOpen = !isNotifOpen;
    setIsNotifOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications(true);
    }
  };

  const handleSelectNotification = () => {
    markAllAsRead();
    setActiveTab('jadwal');
    setIsNotifOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-neutral-200/60 bg-white/80 backdrop-blur-md transition-colors">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        {/* Branding MMZ Studio Foto */}
        <div className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt="Logo MMZ Studio"
            width={56}
            height={36}
            priority
            className="h-9 w-auto object-contain transition-transform hover:scale-105"
          />
          <div className="flex items-baseline">
            <span className="font-bold text-xl tracking-tight text-neutral-900">
              mmz
            </span>
            <span className="font-light text-xl tracking-tight text-neutral-400">
              studio
            </span>
          </div>
        </div>

        {/* Bar Navigasi Kapsul Desktop (Zentra Active Pill Tabs) */}
        <nav
          className="hidden md:flex items-center gap-1 rounded-full border border-neutral-200/60 bg-neutral-100/80 p-1 shadow-inner"
          aria-label="Navigasi Utama"
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                type="button"
                className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-neutral-900 text-white shadow-sm'
                    : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Utilitas Kanan: Pencarian, Notifikasi, dan Avatar Staf */}
        <div className="flex items-center gap-2">
          {/* Tombol Pencarian Cepat (Quick Search Modal, Ctrl+K) */}
          <button
            type="button"
            onClick={openQuickSearch}
            aria-label="Cari reservasi atau pelanggan"
            title="Cari cepat (Ctrl+K)"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 transition-colors hover:bg-neutral-200 hover:text-neutral-900"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Tombol Notifikasi Booking Masuk (n8n & Terbaru) */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={handleToggleNotif}
              aria-label="Notifikasi booking masuk"
              aria-expanded={isNotifOpen}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                isNotifOpen
                  ? 'bg-neutral-900 text-white'
                  : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900'
              }`}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Dropdown Panel Notifikasi */}
            {isNotifOpen && (
              <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-3xl bg-white border border-neutral-200/80 shadow-xl shadow-neutral-900/10 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                {/* Header Panel */}
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-neutral-100 bg-neutral-50/70">
                  <div>
                    <h3 className="text-xs font-bold text-neutral-900">
                      Notifikasi Booking Masuk
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Update otomatis dari Bot WA (n8n) &amp; reservasi terbaru
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => fetchNotifications(false)}
                      title="Muat ulang notifikasi"
                      className="p-1.5 rounded-full text-neutral-500 hover:text-neutral-900 hover:bg-neutral-200/60 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isLoadingNotif ? 'animate-spin' : ''}`}
                      />
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        title="Tandai semua sudah dibaca"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-neutral-900 text-white hover:bg-neutral-800 transition-colors"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span>Dibaca</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Daftar Notifikasi */}
                <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                  {isLoadingNotif && notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-neutral-400">
                      Memuat notifikasi booking...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-neutral-400">
                      Belum ada aktivitas booking masuk.
                    </div>
                  ) : (
                    notifications.map((item) => {
                      const isUnread =
                        lastSeenId === 0
                          ? item.source === 'n8n' ||
                            item.statusBooking === 'menunggu_dp'
                          : item.idBooking > lastSeenId;
                      const statusMeta = STATUS_LABELS[item.statusBooking] ?? {
                        label: item.statusBooking,
                        className: 'bg-neutral-100 text-neutral-600 border-neutral-200',
                      };

                      return (
                        <button
                          key={item.idBooking}
                          type="button"
                          onClick={handleSelectNotification}
                          className={`w-full text-left px-4 py-3 hover:bg-neutral-50 transition-colors flex items-start gap-3 ${
                            isUnread ? 'bg-orange-50/40' : 'bg-white'
                          }`}
                        >
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl ${
                              item.source === 'n8n'
                                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/70'
                                : 'bg-neutral-100 text-neutral-600 border border-neutral-200/70'
                            }`}
                          >
                            {item.source === 'n8n' ? (
                              <Bot className="w-4 h-4" />
                            ) : (
                              <Store className="w-4 h-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-neutral-900 truncate">
                                {item.namaCustomer}
                              </p>
                              <span
                                className={`shrink-0 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.className}`}
                              >
                                {statusMeta.label}
                              </span>
                            </div>

                            <p className="text-[11px] text-neutral-600 truncate mt-0.5">
                              {item.namaPaket} · {item.studio}
                            </p>

                            <div className="flex items-center justify-between gap-2 mt-1 text-[10px] text-neutral-400">
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="w-3 h-3" />
                                {formatIndonesianDate(item.tanggalBooking)} · {item.jamBooking}
                              </span>
                              <span
                                className={`font-semibold ${
                                  item.source === 'n8n'
                                    ? 'text-emerald-600'
                                    : 'text-neutral-500'
                                }`}
                              >
                                {item.source === 'n8n' ? 'Bot WA (n8n)' : 'Walk-in'}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Footer Panel */}
                <div className="px-4 py-2.5 border-t border-neutral-100 bg-neutral-50/50 text-center">
                  <button
                    type="button"
                    onClick={handleSelectNotification}
                    className="text-[11px] font-semibold text-neutral-700 hover:text-neutral-900 transition-colors"
                  >
                    Lihat semua di Jadwal Sesi →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Avatar Kasir / Frontdesk */}
          <div
            title="Frontdesk Staff (Kasir)"
            className="ml-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white bg-neutral-800 text-xs font-semibold text-white shadow-sm transition-transform hover:scale-105"
          >
            AD
          </div>
        </div>
      </div>

      {/* Bar Navigasi Seluler (Horizontal Scrollable Pill Bar) */}
      <div className="flex md:hidden border-t border-neutral-100 px-4 py-2 overflow-x-auto no-scrollbar gap-1.5">
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-all ${
                isActive
                  ? 'bg-neutral-900 text-white shadow-sm'
                  : 'bg-neutral-100 text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Modal Pencarian Cepat (Quick Search) */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4 animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSearchOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-3xl bg-white border border-neutral-200/80 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Input Pencarian */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (quickSearchInput.trim()) {
                  handleApplySearchToTable(quickSearchInput.trim());
                } else if (searchResults[0]) {
                  handleApplySearchToTable(searchResults[0].namaCustomer);
                }
              }}
              className="flex items-center gap-2.5 px-4 py-3.5 border-b border-neutral-100"
            >
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={quickSearchInput}
                onChange={(e) => setQuickSearchInput(e.target.value)}
                placeholder="Cari nama customer, no WhatsApp, paket, atau #ID..."
                className="flex-1 text-sm text-neutral-900 placeholder:text-neutral-400 bg-transparent focus:outline-none"
              />
              {quickSearchInput && (
                <button
                  type="button"
                  onClick={() => setQuickSearchInput('')}
                  className="p-1 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="px-2 py-0.5 rounded-lg bg-neutral-100 text-[10px] font-semibold text-neutral-500 hover:bg-neutral-200"
              >
                ESC
              </button>
            </form>

            {/* Daftar Hasil */}
            <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
              {isLoadingSearch ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-neutral-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat data reservasi...</span>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-400">
                  Tidak ditemukan reservasi untuk &quot;{quickSearchInput}&quot;.
                </div>
              ) : (
                searchResults.map((item) => {
                  const statusMeta = STATUS_LABELS[item.statusBooking] ?? {
                    label: item.statusBooking === 'batal' ? 'Batal' : item.statusBooking,
                    className: 'bg-rose-50 text-rose-700 border-rose-200/80',
                  };

                  return (
                    <button
                      key={item.idBooking}
                      type="button"
                      onClick={() => handleApplySearchToTable(item.namaCustomer)}
                      className="w-full text-left px-4 py-3 hover:bg-neutral-50 transition-colors flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-neutral-900 truncate group-hover:text-orange-600 transition-colors">
                            {item.namaCustomer}
                          </span>
                          <span className="text-[10px] font-mono text-neutral-400">
                            #{item.idBooking}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                          {item.namaPaket} · {item.studio} · {formatIndonesianDate(item.tanggalBooking)} ({item.jamBooking.slice(0, 5)})
                        </p>
                        <p className="text-[10px] text-neutral-400 font-mono">
                          {formatDisplayPhone(item.noWhatsapp)}
                        </p>
                      </div>

                      <ArrowRight className="w-3.5 h-3.5 text-neutral-300 group-hover:text-neutral-700 shrink-0 transition-colors" />
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Info */}
            <div className="px-4 py-2.5 border-t border-neutral-100 bg-neutral-50/70 flex items-center justify-between text-[11px] text-neutral-400">
              <span>Klik hasil untuk langsung filter di Jadwal Sesi</span>
              <span className="font-mono text-[10px]">Ctrl + K</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
