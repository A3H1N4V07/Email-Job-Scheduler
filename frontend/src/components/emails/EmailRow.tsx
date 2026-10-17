import { Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Email } from '../../types';
import { formatDateTime } from '../../utils/format';
import { StatusBadge } from './StatusBadge';

export function EmailRow({ email }: { email: Email }) {
  const navigate = useNavigate();
  const isFinished = email.status === 'SENT' || email.status === 'FAILED';
  const finishedAt = email.sentAt ?? email.scheduledAt;

  return (
    <li
      onClick={() => navigate(`/emails/${email.id}`)}
      className="flex cursor-pointer items-center gap-4 border-b border-line px-4 py-3.5 text-sm hover:bg-field/60"
    >
      <span className="w-48 shrink-0 truncate">To: {email.recipient}</span>

      <div className="flex min-w-0 flex-1 items-center gap-2">
        <StatusBadge email={email} />
        <span className="truncate">
          <span className="font-medium">{email.subject}</span>
          <span className="text-muted"> - {email.body}</span>
        </span>
      </div>

      {isFinished && (
        <span className="shrink-0 text-xs text-muted" title="Sent time">
          {formatDateTime(finishedAt)}
        </span>
      )}
      <Star size={15} className="shrink-0 text-muted/60" />
    </li>
  );
}
