import React from 'react';
import { LayoutDashboard, Users, Calendar, CheckCircle2, Zap } from 'lucide-react';

export type ActiveTab = 'dashboard' | 'pilgrims' | 'groups' | 'autofill' | 'releases' | 'eligibility';

interface NavigationProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  pilgrimCount: number;
  selectedCount?: number;
}

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onTabChange,
  pilgrimCount,
  selectedCount = 0,
}) => {
  const tabs: { id: ActiveTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'dashboard',
      label: 'Home',
      icon: <LayoutDashboard className="w-3.5 h-3.5" />,
    },
    {
      id: 'pilgrims',
      label: 'Pilgrims',
      icon: <Users className="w-3.5 h-3.5" />,
      badge: pilgrimCount,
    },
    {
      id: 'groups',
      label: 'Groups',
      icon: <Users className="w-3.5 h-3.5 opacity-80" />,
    },
    {
      id: 'autofill',
      label: 'Autofill',
      icon: <Zap className="w-3.5 h-3.5" />,
      badge: selectedCount,
    },
    {
      id: 'releases',
      label: 'Releases',
      icon: <Calendar className="w-3.5 h-3.5" />,
    },
    {
      id: 'eligibility',
      label: 'Eligibility',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <nav className="bg-white border-b border-slate-200 px-2 py-1 shadow-xs">
      <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar scroll-smooth">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 min-w-fit flex items-center justify-center space-x-1 py-1.5 px-2 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-all shrink-0 ${
                isActive
                  ? 'bg-amber-50 text-amber-900 border border-amber-300 font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-transparent'
              }`}
            >
              <span className={`shrink-0 ${isActive ? 'text-amber-700' : 'text-slate-400'}`}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`text-[9.5px] px-1.5 py-0.2 rounded-full font-bold leading-tight ${
                    isActive ? 'bg-amber-200 text-amber-950' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
