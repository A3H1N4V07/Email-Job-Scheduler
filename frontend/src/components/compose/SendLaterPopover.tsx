import { useState } from 'react';
import { Button } from '../ui/Button';

// YYYY-MM-DDTHH:mm
function toInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function tomorrowAt(hour: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, 0, 0, 0);
  return date;
}

const presets = [
  { label: 'Tomorrow', date: () => tomorrowAt(9) },
  { label: 'Tomorrow, 10:00 AM', date: () => tomorrowAt(10) },
  { label: 'Tomorrow, 11:00 AM', date: () => tomorrowAt(11) },
  { label: 'Tomorrow, 3:00 PM', date: () => tomorrowAt(15) },
];

interface SendLaterPopoverProps {
  value: Date | null;
  onDone: (date: Date) => void;
  onClose: () => void;
}

export function SendLaterPopover({ value, onDone, onClose }: SendLaterPopoverProps) {
  const [inputValue, setInputValue] = useState(value ? toInputValue(value) : '');

  function handleDone() {
    if (!inputValue) {
      onClose();
      return;
    }
    onDone(new Date(inputValue));
  }

  return (
    <div className="absolute right-0 top-full z-30 mt-2 w-[210px] rounded-xl border border-line bg-white p-4 shadow-xl">
      <p className="mb-3 text-sm font-medium">Send Later</p>

      <input
        type="datetime-local"
        value={inputValue}
        min={toInputValue(new Date())}
        onChange={(e) => setInputValue(e.target.value)}
        className="mb-3 w-full border-b border-line pb-2 text-xs text-muted outline-none"
      />

      <ul className="mb-6 flex flex-col">
        {presets.map((preset) => (
          <li key={preset.label}>
            <button
              type="button"
              onClick={() => setInputValue(toInputValue(preset.date()))}
              className="w-full rounded px-1 py-1.5 text-left text-xs hover:bg-field"
            >
              {preset.label}
            </button>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-end gap-3">
        <button type="button" onClick={onClose} className="text-xs">
          Cancel
        </button>
        <Button type="button" variant="outline" className="rounded-full px-4 py-1 text-xs" onClick={handleDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
