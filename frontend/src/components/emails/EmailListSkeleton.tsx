/** Grey placeholder rows shown while the list loads. */
export function EmailListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul className="animate-pulse">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-4 border-b border-line px-4 py-4">
          <div className="h-3 w-32 rounded bg-field" />
          <div className="h-4 w-24 rounded-full bg-field" />
          <div className="h-3 flex-1 rounded bg-field" />
        </li>
      ))}
    </ul>
  );
}
