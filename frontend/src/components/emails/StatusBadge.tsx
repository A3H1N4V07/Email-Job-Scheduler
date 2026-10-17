import { Clock } from 'lucide-react';
import type { Email } from '../../types';
import { formatBadgeTime } from '../../utils/format';

// Time pill for scheduled emails
export function StatusBadge({ email }: { email: Email }) {
  const base = 'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]';

  if (email.status === 'SENT') {
    return <span className={`${base} border-line bg-field text-ink`}>Sent</span>;
  }
  if (email.status === 'FAILED') {
    return <span className={`${base} border-red-200 bg-red-50 text-red-600`}>Failed</span>;
  }
  if (email.status === 'SENDING') {
    return <span className={`${base} border-blue-200 bg-blue-50 text-blue-600`}>Sending…</span>;
  }
  return (
    <span className={`${base} border-orange-200 bg-orange-50 text-orange-700`}>
      <Clock size={11} />
      {formatBadgeTime(email.scheduledAt)}
    </span>
  );
}
