import { useEffect } from 'react';
import { Outlet, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { emailApi } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { usePolling } from '../../hooks/usePolling';
import { Sidebar } from './Sidebar';

const slackMessages: Record<string, () => void> = {
  connected: () => toast.success('Slack connected! You will be notified when a limit is hit.'),
  cancelled: () => toast('Slack connection cancelled'),
  error: () => toast.error('Could not connect Slack, please try again'),
};

export function DashboardLayout() {
  const { refreshUser } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data: counts, reload: reloadCounts } = usePolling(() => emailApi.counts(), []);

  //Refresh the user
  useEffect(() => {
    const slackResult = params.get('slack');
    if (!slackResult) return;
    slackMessages[slackResult]?.();
    refreshUser();
    params.delete('slack');
    setParams(params, { replace: true });
  }, [params, setParams, refreshUser]);

  return (
    <div className="flex h-screen">
      <Sidebar counts={counts} />
      <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5">
        <Outlet context={{ reloadCounts }} />
      </main>
    </div>
  );
}
