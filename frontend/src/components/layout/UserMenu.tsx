import { useState } from 'react';
import { ChevronDown, Hash, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { slackApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../ui/Avatar';

//User card in sidebar
export function UserMenu() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  if (!user) return null;

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  async function handleDisconnectSlack() {
    try {
      await slackApi.disconnect();
      await refreshUser();
      toast.success('Slack disconnected');
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2.5 rounded-xl bg-field px-2.5 py-2.5 text-left"
      >
        <Avatar name={user.name} src={user.avatarUrl} size={30} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-[11px] text-muted">{user.email}</p>
        </div>
        <ChevronDown size={14} className="text-muted" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-xl border border-line bg-white p-1 text-sm shadow-lg">
          {user.slackConnected ? (
            <button
              onClick={handleDisconnectSlack}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-field"
            >
              <Hash size={15} />
              <span className="flex-1 text-left">Disconnect Slack</span>
              <span className="text-[11px] text-brand">{user.slackChannel}</span>
            </button>
          ) : (
            // Full page redirect - the backend sends us on to Slack's OAuth screen
            <a
              href={slackApi.connectUrl}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 hover:bg-field"
            >
              <Hash size={15} />
              Connect Slack
            </a>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-red-600 hover:bg-field"
          >
            <LogOut size={15} />
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
