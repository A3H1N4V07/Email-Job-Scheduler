interface NumberBoxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  title?: string;
}

//delay b/w two emails and hourly limit
export function NumberBox({ label, value, onChange, placeholder = '00', title }: NumberBoxProps) {
  return (
    <label className="flex items-center gap-2 text-xs" title={title}>
      {label}
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-12 rounded-md border border-line px-2 py-1.5 text-xs outline-none placeholder:text-muted focus:border-brand"
      />
    </label>
  );
}
