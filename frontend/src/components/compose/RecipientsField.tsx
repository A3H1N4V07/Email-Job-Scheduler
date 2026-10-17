import { useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { extractEmails, isValidEmail } from '../../utils/parseEmails';

const VISIBLE_CHIPS = 3;

interface RecipientsFieldProps {
  recipients: string[];
  onChange: (recipients: string[]) => void;
}

export function RecipientsField({ recipients, onChange }: RecipientsFieldProps) {
  const [input, setInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  function addRecipients(newOnes: string[]) {
    onChange([...new Set([...recipients, ...newOnes])]);
  }

  //One address or pasted multiple list
  function commitInput() {
    const parts = input.toLowerCase().split(/[\s,;]+/).filter(Boolean);
    if (parts.length === 0) return;

    const invalid = parts.filter((p) => !isValidEmail(p));
    if (invalid.length > 0) {
      toast.error(`"${invalid[0]}" is not a valid email`);
      return;
    }
    addRecipients(parts);
    setInput('');
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitInput();
    }
    if (event.key === 'Backspace' && !input && recipients.length) {
      onChange(recipients.slice(0, -1));
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; //allowing updating same file again
    if (!file) return;

    const emails = extractEmails(await file.text());
    if (emails.length === 0) {
      toast.error('No email addresses found in this file');
      return;
    }
    addRecipients(emails);
    toast.success(`${emails.length} email addresses detected`);
  }

  const hiddenCount = recipients.length - VISIBLE_CHIPS;

  return (
    <div>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {recipients.slice(0, VISIBLE_CHIPS).map((email) => (
            <span
              key={email}
              className="inline-flex items-center gap-1 rounded-full border border-brand/50 bg-brand-light px-2 py-0.5 text-xs"
            >
              {email}
              <button
                type="button"
                onClick={() => onChange(recipients.filter((r) => r !== email))}
                className="text-muted hover:text-ink"
              >
                <X size={11} />
              </button>
            </span>
          ))}
          {hiddenCount > 0 && (
            <span className="rounded-full border border-brand/50 bg-brand-light px-2 py-0.5 text-xs">
              +{hiddenCount}
            </span>
          )}
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={commitInput}
            placeholder={recipients.length ? '' : 'recipient@example.com'}
            className="min-w-[160px] flex-1 py-1 text-sm outline-none placeholder:text-muted"
          />
        </div>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex shrink-0 items-center gap-1.5 text-sm text-brand hover:underline"
        >
          <Upload size={14} />
          Upload List
        </button>
        <input ref={fileRef} type="file" accept=".csv,.txt" hidden onChange={handleFile} />
      </div>

      {recipients.length > 0 && (
        <p className="mt-1 text-[11px] text-muted">
          {recipients.length} email address{recipients.length === 1 ? '' : 'es'} detected
        </p>
      )}
    </div>
  );
}
