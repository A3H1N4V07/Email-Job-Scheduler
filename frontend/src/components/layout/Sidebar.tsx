import { Clock, Send } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import type { EmailCounts } from '../../types';
import { Button } from '../ui/Button';
import { Logo } from './Logo';
import { UserMenu } from './UserMenu';

const navItems = [
  { to: '/scheduled', label: 'Scheduled', icon: Clock, countKey: 'scheduled' },
  { to: '/sent', label: 'Sent', icon: Send, countKey: 'sent' },
] as const;

export function Sidebar({ counts }: { counts: EmailCounts | null }) {
  const navigate = useNavigate();

  return (
    <aside className="flex w-[200px] shrink-0 flex-col gap-3 px-4 py-5">
      <Logo />
      <UserMenu />

      <Button variant="outline" className="w-full rounded-full" onClick={() => navigate('/compose')}>
        Compose
      </Button>

      <nav className="mt-2">
        <p className="mb-1.5 px-2 text-[10px] font-medium uppercase text-muted">Core</p>
        {navItems.map(({ to, label, icon: Icon, countKey }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${
                isActive ? 'bg-brand-light font-semibold' : 'hover:bg-field'
              }`
            }
          >
            <Icon size={15} />
            <span className="flex-1">{label}</span>
            <span className="text-xs font-normal text-muted">{counts?.[countKey] ?? ''}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
