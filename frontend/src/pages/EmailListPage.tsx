import { useEffect, useState } from 'react';
import { Inbox, ListFilter, RotateCw, Search, Send } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { emailApi } from '../api';
import { usePolling } from '../hooks/usePolling';
import type { EmailTab } from '../types';
import { EmailRow } from '../components/emails/EmailRow';
import { EmailListSkeleton } from '../components/emails/EmailListSkeleton';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

const emptyText: Record<EmailTab, { title: string; description: string }> = {
  scheduled: {
    title: 'No scheduled emails',
    description: 'Emails you schedule from Compose will show up here until they are sent.',
  },
  sent: {
    title: 'No sent emails yet',
    description: 'Once scheduled emails go out, you will see them here.',
  },
};

//one page used for both tab
export function EmailListPage({ tab }: { tab: EmailTab }) {
  const navigate = useNavigate();
  const { reloadCounts } = useOutletContext<{ reloadCounts: () => void }>();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  //Waiting untill user stops typing for 30s
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, loading, error, reload } = usePolling(
    () => emailApi.list(tab, search),
    [tab, search],
  );
  const emails = data?.emails ?? [];

  function handleRefresh() {
    reload();
    reloadCounts();
  }

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <label className="flex flex-1 items-center gap-2 rounded-full bg-field px-4 py-2 text-sm">
          <Search size={15} className="text-muted" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search"
            className="flex-1 bg-transparent outline-none placeholder:text-muted"
          />
        </label>
        <ListFilter size={16} className="text-muted" />
        <button onClick={handleRefresh} title="Refresh" className="text-muted hover:text-ink">
          <RotateCw size={15} />
        </button>
      </div>

      {loading ? (
        <EmailListSkeleton />
      ) : error ? (
        <div className="m-4 rounded-lg bg-red-50 p-4 text-sm text-red-600">
          Could not load emails: {error}
        </div>
      ) : emails.length === 0 ? (
        <EmptyState
          icon={tab === 'scheduled' ? <Inbox size={22} /> : <Send size={22} />}
          title={search ? `No results for "${search}"` : emptyText[tab].title}
          description={search ? undefined : emptyText[tab].description}
          action={
            !search && (
              <Button variant="outline" className="rounded-full" onClick={() => navigate('/compose')}>
                Compose New Email
              </Button>
            )
          }
        />
      ) : (
        <ul>
          {emails.map((email) => (
            <EmailRow key={email.id} email={email} />
          ))}
        </ul>
      )}
    </div>
  );
}
