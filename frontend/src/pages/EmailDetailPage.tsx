import { useEffect, useState } from 'react';
import { Archive, ArrowLeft, ChevronDown, ExternalLink, Star, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { emailApi } from '../api';
import { useAuth } from '../context/AuthContext';
import type { Email } from '../types';
import { formatDateTime } from '../utils/format';
import { Avatar } from '../components/ui/Avatar';
import { Spinner } from '../components/ui/Spinner';
import { StatusBadge } from '../components/emails/StatusBadge';

export function EmailDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [email, setEmail] = useState<Email | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    emailApi
      .get(id)
      .then((res) => setEmail(res.email))
      .catch((err: Error) => setError(err.message));
  }, [id]);

  const shownDate = email ? (email.sentAt ?? email.scheduledAt) : null;

  return (
    <div className="min-h-screen px-6 py-5">
      <header className="mb-6 flex items-center gap-4">
        <button onClick={() => navigate(-1)} title="Back">
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 truncate text-xl">{email?.subject ?? ''}</h1>
        <div className="flex items-center gap-4 text-muted">
          <Star size={17} />
          <Archive size={17} />
          <Trash2 size={17} />
          <span className="h-6 w-px bg-line" />
          {user && <Avatar name={user.name} src={user.avatarUrl} size={30} />}
        </div>
      </header>

      {error && <p className="mx-auto max-w-3xl text-sm text-red-600">{error}</p>}
      {!email && !error && (
        <div className="flex justify-center py-20 text-muted">
          <Spinner />
        </div>
      )}

      {email && (
        <article className="mx-auto max-w-3xl">
          <div className="flex items-start gap-3">
            <Avatar name={email.sender} size={34} />
            <div className="flex-1">
              <p className="text-sm">
                <span className="font-semibold">{email.sender.split('@')[0]}</span>{' '}
                <span className="text-xs text-muted">&lt;{email.sender}&gt;</span>
              </p>
              <p className="flex items-center gap-1 text-xs text-muted">
                to {email.recipient} <ChevronDown size={12} />
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-xs text-muted">{shownDate && formatDateTime(shownDate)}</span>
              <StatusBadge email={email} />
            </div>
          </div>

          <div className="mt-6 whitespace-pre-wrap pl-12 text-sm leading-6">{email.body}</div>

          {email.error && email.status === 'FAILED' && (
            <p className="mt-6 pl-12 text-xs text-red-600">Error: {email.error}</p>
          )}
          {email.previewUrl && (
            <a
              href={email.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-12 mt-6 inline-flex items-center gap-1 text-xs text-brand hover:underline"
            >
              View on Ethereal <ExternalLink size={12} />
            </a>
          )}
        </article>
      )}
    </div>
  );
}
