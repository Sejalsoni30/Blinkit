import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.js';
import { useStore } from '../../context/StoreContext.js';
import { useSocket } from '../../context/SocketContext.js';
import {
  Bell,
  MapPin,
  Calendar,
  UserCheck,
  LogOut,
  CheckCircle2,
  ChevronDown,
  Menu,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface NavbarProps {
  onOpenMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu }) => {
  const { user, logout, switchUser } = useAuth();
  const { stores, selectedStoreId, setSelectedStoreId, datePreset, setDatePreset } = useStore();
  const { unreadAlertCount } = useSocket();
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const roleMenuRef = useRef<HTMLDivElement>(null);

  const isManager = user?.role === 'MANAGER';
  const shortUserName = user?.name?.replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Ops User';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(event.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRoleMenuOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleRoleSwitch = (role: 'ADMIN' | 'MANAGER' | 'ANALYST', storeId?: string) => {
    setRoleMenuOpen(false);
    void switchUser(role, storeId);
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-2xs">
      <div className="h-16 px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 lg:gap-4">
        {/* Left: Mobile Drawer Toggle + Brand + Filters */}
        <div className="flex items-center gap-2.5 sm:gap-3 lg:gap-4 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="lg:hidden p-2 -ml-1 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {/* Brand Logo */}
          <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-blinkit-yellow flex items-center justify-center font-black text-xl text-blinkit-black shadow-inner shrink-0">
              b
            </div>
            <div className="leading-none">
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="font-extrabold text-lg tracking-tight text-gray-900 leading-none">
                  blink<span className="text-blinkit-green">it</span>
                </span>
                <span className="hidden sm:inline-flex items-center text-[10px] font-extrabold uppercase tracking-wider bg-yellow-100 text-yellow-900 px-2 py-0.5 rounded-full border border-yellow-300 whitespace-nowrap">
                  Ops Hub
                </span>
              </div>
              <p className="hidden xl:block text-[10px] text-gray-500 font-medium mt-1 whitespace-nowrap">
                10-Min SLA Analyzer
              </p>
            </div>
          </Link>

          {/* Vertical Divider */}
          <div className="hidden md:block h-7 w-px bg-gray-200 shrink-0" />

          {/* Store Selector */}
          <div className="hidden md:flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs text-gray-700 shrink-0">
            <MapPin className="w-3.5 h-3.5 text-blinkit-green shrink-0" />
            <span className="hidden xl:inline font-medium text-gray-500 whitespace-nowrap">
              Store:
            </span>
            {isManager ? (
              <span className="font-bold text-gray-900 bg-white px-2 py-0.5 rounded-lg border border-gray-200 whitespace-nowrap max-w-[175px] truncate">
                {stores.find((s) => s.storeId === user.storeId)?.name || user.storeId}
              </span>
            ) : (
              <select
                aria-label="Filter by Dark Store"
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="bg-transparent font-bold text-gray-900 focus:outline-hidden cursor-pointer max-w-[155px] xl:max-w-[200px] truncate pr-1"
              >
                <option value="ALL">All Stores (Fleet)</option>
                {stores.map((s) => (
                  <option key={s.storeId} value={s.storeId}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Date Filter */}
          <div className="hidden lg:flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-xl p-1 text-xs shrink-0">
            <Calendar className="w-3.5 h-3.5 mx-1.5 text-gray-400 shrink-0" />
            {(['TODAY', '7D', '30D'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDatePreset(preset)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap ${
                  datePreset === preset
                    ? 'bg-white text-gray-900 shadow-xs border border-gray-200'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                {preset === 'TODAY' ? (
                  'Today'
                ) : preset === '7D' ? (
                  <>
                    <span className="xl:hidden">7D</span>
                    <span className="hidden xl:inline">7 Days</span>
                  </>
                ) : (
                  <>
                    <span className="xl:hidden">30D</span>
                    <span className="hidden xl:inline">30 Days</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls: Live Status, Alerts, Role Switcher, Logout */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Live Socket Status */}
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-emerald-700 font-bold bg-emerald-50 px-2.5 py-1.5 rounded-full border border-emerald-200 whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
            <span className="hidden xl:inline">Live Feed</span>
            <span className="xl:hidden">Live</span>
          </div>

          {/* Alerts Bell */}
          <Link
            to="/alerts"
            className="relative p-2 rounded-xl text-gray-600 hover:bg-gray-100 transition-colors shrink-0"
            title="Active Live Alerts"
            aria-label={`Active Live Alerts (${unreadAlertCount})`}
          >
            <Bell className="w-5 h-5" />
            {unreadAlertCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white font-bold text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white shadow-xs">
                {unreadAlertCount}
              </span>
            )}
          </Link>

          {/* Persona Info & Switcher */}
          <div className="flex items-center gap-2.5 border-l border-gray-200 pl-2.5 sm:pl-3 shrink-0">
            <div className="text-right hidden xl:block leading-tight">
              <div
                className="text-xs font-bold text-gray-900 whitespace-nowrap max-w-[140px] truncate"
                title={user?.name}
              >
                {shortUserName}
              </div>
              <div className="text-[10px] text-gray-500 font-medium whitespace-nowrap">
                Role: <span className="font-extrabold text-blinkit-green">{user?.role}</span>
              </div>
            </div>

            <div className="relative" ref={roleMenuRef}>
              <button
                type="button"
                onClick={() => setRoleMenuOpen((prev) => !prev)}
                aria-expanded={roleMenuOpen}
                aria-haspopup="menu"
                className="flex items-center gap-1.5 bg-yellow-50 hover:bg-yellow-100 text-yellow-950 border border-yellow-300 text-xs font-bold px-2.5 sm:px-3 py-1.5 rounded-xl transition-colors whitespace-nowrap shrink-0"
                title="Switch Demo Persona"
              >
                <UserCheck className="w-3.5 h-3.5 text-yellow-700 shrink-0" />
                <span className="hidden sm:inline">Switch Role</span>
                <span className="sm:hidden">{user?.role}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-yellow-700 transition-transform ${
                    roleMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {roleMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 bg-white border border-gray-200 rounded-2xl shadow-xl p-2 z-50 space-y-1"
                >
                  <div className="px-2.5 py-1.5 border-b border-gray-100 mb-1">
                    <div className="text-xs font-extrabold text-gray-900 truncate">{user?.name}</div>
                    <div className="text-[10px] text-gray-500">
                      Signed in as <strong className="text-blinkit-green">{user?.role}</strong>
                    </div>
                  </div>

                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2.5 py-0.5">
                    Switch Persona
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleRoleSwitch('ADMIN')}
                    className={`w-full text-left px-2.5 py-2 text-xs rounded-xl flex items-center justify-between transition-colors ${
                      user?.role === 'ADMIN'
                        ? 'bg-yellow-50 text-yellow-950 font-bold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold">City Ops Head (Admin)</div>
                      <div className="text-[10px] text-gray-500">All stores, leaderboard, rules</div>
                    </div>
                    {user?.role === 'ADMIN' && <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleRoleSwitch('MANAGER', 'BLR-KOR-01')}
                    className={`w-full text-left px-2.5 py-2 text-xs rounded-xl flex items-center justify-between transition-colors ${
                      user?.role === 'MANAGER' && user.storeId === 'BLR-KOR-01'
                        ? 'bg-yellow-50 text-yellow-950 font-bold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold">Store Manager (BLR Hub)</div>
                      <div className="text-[10px] text-gray-500">Scoped to Koramangala store</div>
                    </div>
                    {user?.role === 'MANAGER' && user.storeId === 'BLR-KOR-01' && (
                      <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleRoleSwitch('MANAGER', 'DEL-IND-02')}
                    className={`w-full text-left px-2.5 py-2 text-xs rounded-xl flex items-center justify-between transition-colors ${
                      user?.role === 'MANAGER' && user.storeId === 'DEL-IND-02'
                        ? 'bg-yellow-50 text-yellow-950 font-bold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold">Store Manager (DEL Hub)</div>
                      <div className="text-[10px] text-gray-500">Scoped to Indirapuram store</div>
                    </div>
                    {user?.role === 'MANAGER' && user.storeId === 'DEL-IND-02' && (
                      <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleRoleSwitch('ANALYST')}
                    className={`w-full text-left px-2.5 py-2 text-xs rounded-xl flex items-center justify-between transition-colors ${
                      user?.role === 'ANALYST'
                        ? 'bg-yellow-50 text-yellow-950 font-bold'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold">Operations Analyst</div>
                      <div className="text-[10px] text-gray-500">Read-only analytics & reports</div>
                    </div>
                    {user?.role === 'ANALYST' && <CheckCircle2 className="w-4 h-4 text-blinkit-green shrink-0" />}
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => logout()}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors shrink-0"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Compact Responsive Filter Strip for Mobile / Tablet (< lg) */}
      <div className="lg:hidden border-t border-gray-100 px-3 sm:px-5 py-2 bg-gray-50/70 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="md:hidden flex items-center gap-1.5 bg-white border border-gray-200 rounded-lg px-2 py-1 text-xs shrink-0">
          <MapPin className="w-3.5 h-3.5 text-blinkit-green shrink-0" />
          {isManager ? (
            <span className="font-bold text-gray-900 whitespace-nowrap">
              {stores.find((s) => s.storeId === user.storeId)?.name || user.storeId}
            </span>
          ) : (
            <select
              aria-label="Mobile Filter by Dark Store"
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="bg-transparent font-bold text-gray-900 focus:outline-hidden max-w-[150px] truncate"
            >
              <option value="ALL">All Stores (Fleet)</option>
              {stores.map((s) => (
                <option key={s.storeId} value={s.storeId}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-0.5 text-[11px] ml-auto shrink-0">
          {(['TODAY', '7D', '30D'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setDatePreset(preset)}
              className={`px-2 py-1 rounded-md font-bold whitespace-nowrap transition-colors ${
                datePreset === preset
                  ? 'bg-yellow-400 text-gray-950'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {preset === 'TODAY' ? 'Today' : preset}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};
