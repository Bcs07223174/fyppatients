import React from 'react';
import { auth } from '../lib/firebase';
import { 
  BarChart3, 
  MessageSquare, 
  Activity, 
  Stethoscope, 
  Calendar,
  LogOut,
  User,
  QrCode
} from 'lucide-react';
import { cn } from '../lib/utils';

interface SidebarProps {
  activeTab: 'dashboard' | 'doctors' | 'chat' | 'history' | 'profile' | 'records';
  onTabChange: (tab: 'dashboard' | 'doctors' | 'chat' | 'history' | 'profile' | 'records') => void;
  onClose?: () => void;
  user: any;
}

export default function Sidebar({ activeTab, onTabChange, onClose, user }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', icon: BarChart3, label: 'Overview' },
    { id: 'doctors', icon: Stethoscope, label: 'Find Doctor' },
    { id: 'chat', icon: MessageSquare, label: 'Assistant' },
    { id: 'history', icon: Calendar, label: 'Bookings' },
    { id: 'records', icon: Activity, label: 'Records' },
    { id: 'profile', icon: User, label: user ? 'Profile' : 'Sign In' },
  ];

  return (
    <div className="w-full h-full border-r border-doctor-border bg-doctor-sidebar flex flex-col p-8 lg:p-8">
      <div className="flex items-center justify-between mb-12 px-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-doctor-sky rounded-xl flex items-center justify-center shadow-lg shadow-sky-100">
            <Activity className="text-white w-6 h-6" />
          </div>
          <span className="font-sans font-bold text-xl tracking-tight text-doctor-text">mHealth</span>
        </div>
        {onClose && (
          <button 
            onClick={onClose}
            className="lg:hidden p-2 text-doctor-muted hover:text-doctor-sky"
          >
            <LogOut className="w-5 h-5 rotate-180" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1">
        {menuItems.map((item) => (
          <button
            key={item.id}
            id={`nav-${item.id}`}
            onClick={() => {
              onTabChange(item.id as any);
              onClose?.();
            }}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-left",
              activeTab === item.id 
                ? "bg-doctor-sky text-white shadow-md shadow-sky-100" 
                : "text-doctor-muted hover:bg-doctor-sky-light hover:text-doctor-sky"
            )}
          >
            <item.icon className={cn(
              "w-5 h-5 transition-colors",
              activeTab === item.id ? "text-white" : "text-doctor-muted group-hover:text-doctor-sky"
            )} />
            <span className="text-sm font-semibold">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="mt-auto pt-6 border-t border-doctor-border/50">
        <div className="bg-doctor-sky-light border border-sky-100 p-5 rounded-2xl mb-6">
          <p className="text-[10px] uppercase tracking-[0.1em] font-bold text-doctor-sky mb-2">SYSTEM STATUS</p>
          <p className="text-xs text-doctor-text leading-relaxed">Health nodes active. Real-time sync enabled.</p>
        </div>
        
        {user && (
          <button 
            onClick={() => auth.signOut()}
            className="w-full flex items-center gap-3 px-4 py-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors text-sm font-bold"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        )}
      </div>
    </div>
  );
}
