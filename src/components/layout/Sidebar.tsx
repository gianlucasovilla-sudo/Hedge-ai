import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, BarChart2, Cpu, Settings, TrendingUp,
  User, Mail, Activity, FileText, FlaskConical,
  ClipboardList, BookOpen, Folder, Bell, FileCheck, Search, PlayCircle,
} from 'lucide-react';
import logo from '../../assets/logo.png';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';

interface NavItem {
  to: string;
  icon: React.ElementType;
  label: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: 'OPERATIVO',
    items: [
      { to: '/terminal',    icon: LayoutDashboard, label: 'Terminal'         },
      { to: '/exposures',   icon: BarChart2,        label: 'Esposizioni'      },
      { to: '/strategy',    icon: Cpu,              label: 'AI Strategy'      },
      { to: '/scenario',    icon: PlayCircle,       label: 'Simulazione Scenario' },
      { to: '/backtesting', icon: FlaskConical,     label: 'Backtesting'      },
      { to: '/volatility',  icon: Activity,         label: 'Volatilità'       },
    ],
  },
  {
    label: 'RISK & MONITORING',
    items: [
      { to: '/monitoring',  icon: Activity,         label: 'Monitoring'       },
      { to: '/alerts',      icon: Bell,             label: 'Alert'            },
      { to: '/resoconto',   icon: FileText,         label: 'Resoconto'        },
    ],
  },
  {
    label: 'DOSSIER BANCARIO',
    items: [
      { to: '/onboarding',   icon: ClipboardList,   label: 'Onboarding'       },
      { to: '/education',    icon: BookOpen,         label: 'Education'        },
      { to: '/dataroom',     icon: Folder,           label: 'Data Room'        },
      { to: '/bank-dossier',       icon: FileCheck,  label: 'Bank Dossier'     },
      { to: '/hedge-recognition',  icon: Search,     label: 'Analisi Commercialista' },
    ],
  },
  {
    label: 'CONFIGURAZIONE',
    items: [
      { to: '/contacts',    icon: Mail,              label: 'Contatti'         },
    ],
  },
];

export const Sidebar: React.FC = () => {
  const navigate      = useNavigate();
  const user          = useAuthStore((s) => s.user);
  const { userProfile } = useProfileStore();

  const initials = userProfile.avatarInitials ||
    (user?.name?.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() ?? 'EU');

  return (
    <aside className="sidebar" style={{ overflowY: 'auto' }}>
      {/* Logo */}
      <div className="sidebar-logo">
        <img src={logo} alt="HedgeAI" style={{ width: 120, height: 'auto', display: 'block', margin: '0 auto' }} />
      </div>

      <div className="sidebar-divider" />

      {/* Nav — grouped */}
      <nav className="sidebar-nav" style={{ flex: 1 }}>
        {navGroups.map((group) => (
          <div key={group.label}>
            <div style={{
              fontSize: 9, fontWeight: 700, letterSpacing: 1,
              color: '#3a4a3a', padding: '10px 14px 4px',
              userSelect: 'none',
            }}>
              {group.label}
            </div>
            {group.items.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  ['sidebar-nav-item', isActive ? 'active' : ''].filter(Boolean).join(' ')
                }
              >
                <Icon size={16} />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom User Card */}
      <div className="sidebar-footer">
        <button
          className="sidebar-user"
          onClick={() => navigate('/profile')}
          style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
        >
          <div className="sidebar-user-avatar">
            {initials !== 'EU'
              ? <span style={{ fontSize: 11, fontWeight: 700, color: '#a8ff00' }}>{initials}</span>
              : <User size={14} color="#a8ff00" />}
          </div>
          <div className="sidebar-user-info">
            <span className="sidebar-user-name">{userProfile.name}</span>
            <span className="sidebar-user-role">Premium Access</span>
          </div>
        </button>
      </div>
    </aside>
  );
};
