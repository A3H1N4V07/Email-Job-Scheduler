import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ArrowLeft, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { emailApi } from '../api';
import { Button } from '../components/ui/Button';
import { NumberBox } from '../components/compose/NumberBox';
import { RecipientsField } from '../components/compose/RecipientsField';
import { SendLaterPopover } from '../components/compose/SendLaterPopover';
import { formatDateTime } from '../utils/format';

function FieldRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-line py-2">
      <span className="w-14 shrink-0 text-xs">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function ComposePage() {
  const navigate = useNavigate();

  const [senders, setSenders] = useState<string[]>([]);
  const [defaultLimit, setDefaultLimit] = useState<number | null>(null);
  const [sender, setSender] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [delaySeconds, setDelaySeconds] = useState('');
  const [hourlyLimit, setHourlyLimit] = useState('');
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    emailApi
      .senders()
      .then((res) => {
        setSenders(res.senders);
        setSender(res.senders[0] ?? '');
        setDefaultLimit(res.defaultHourlyLimit);
      })
      .catch((err: Error) => toast.error(`Could not load senders: ${err.message}`));
  }, []);

  async function handleSubmit(event?: FormEvent) {
    event?.preventDefault();

    if (recipients.length === 0) return toast.error('Add at least one recipient');
    if (!subject.trim()) return toast.error('Subject is required');
    if (!body.trim()) return toast.error('Email body is required');
    if (startTime && startTime.getTime() < Date.now() - 60_000) {
      return toast.error('Start time is in the past');
    }

    setSubmitting(true);
    try {
      const result = await emailApi.schedule({
        sender,
        recipients,
        subject,
        body,
        startTime: startTime ? startTime.toISOString() : null,
        delayBetweenEmailsSeconds: Number(delaySeconds) || 0,
        hourlyLimit: Number(hourlyLimit) || 0, // 0 = use the server default
      });
      toast.success(`${result.count} email${result.count === 1 ? '' : 's'} scheduled`);
      navigate('/scheduled');
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="min-h-screen px-6 py-5">
      <header className="mb-8 flex items-center gap-4">
        <button type="button" onClick={() => navigate(-1)} title="Back">
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 text-xl">Compose New Email</h1>

        <div className="relative flex items-center gap-3">
          {startTime && (
            <span className="text-xs text-muted">Starts {formatDateTime(startTime.toISOString())}</span>
          )}
          <button
            type="button"
            onClick={() => setShowPicker((v) => !v)}
            title="Schedule start time"
            className={startTime ? 'text-brand' : 'text-muted hover:text-ink'}
          >
            <Clock size={17} />
          </button>
          <Button type="submit" variant="outline" className="rounded-full px-5 py-1.5 text-xs" loading={submitting}>
            {startTime ? 'Send Later' : 'Send'}
          </Button>

          {showPicker && (
            <SendLaterPopover
              value={startTime}
              onClose={() => setShowPicker(false)}
              onDone={(date) => {
                setStartTime(date);
                setShowPicker(false);
              }}
            />
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[670px]">
        <FieldRow label="From">
          <select
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            className="max-w-full rounded-md bg-field px-2 py-1.5 text-sm outline-none"
          >
            {senders.length === 0 && <option value="">No senders configured</option>}
            {senders.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </FieldRow>

        <FieldRow label="To">
          <RecipientsField recipients={recipients} onChange={setRecipients} />
        </FieldRow>

        <FieldRow label="Subject">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full py-1 text-sm outline-none placeholder:text-muted"
          />
        </FieldRow>

        <div className="flex flex-wrap items-center gap-6 py-3">
          <NumberBox
            label="Delay between 2 emails"
            value={delaySeconds}
            onChange={setDelaySeconds}
            title="Seconds between each email"
          />
          <NumberBox
            label="Hourly Limit"
            value={hourlyLimit}
            onChange={setHourlyLimit}
            placeholder={defaultLimit ? String(defaultLimit) : '00'}
            title="Max emails per hour from this sender"
          />
        </div>

        <div className="mt-2 rounded-xl bg-field/70 p-4">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type Your Reply..."
            className="h-[300px] w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </div>
      </div>
    </form>
  );
}
