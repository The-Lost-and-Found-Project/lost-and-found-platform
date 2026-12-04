type Props = {
  label: string;
  content: string;
  icon: string;
  meta?: React.ReactNode;
  onOpen: () => void;
  isDuplicate?: boolean;
};

export default function CommunityTickerCard({ label, content, icon, meta, onOpen, isDuplicate = false }: Props) {
  return (
    <article
      aria-hidden={isDuplicate ? "true" : undefined}
      className="overflow-hidden border-b border-slate-200 bg-transparent transition-colors hover:bg-white/70"
    >
      <button
        type="button"
        tabIndex={isDuplicate ? -1 : 0}
        onClick={onOpen}
        className="flex min-h-28 w-full items-start gap-4 px-3 py-4 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
        aria-label={`Open full ${label}`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-800" aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-base leading-7 text-slate-800">{content}</span>
          <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500">
            <span>{meta}</span>
            <span className="text-blue-800">Read full {label} →</span>
          </span>
        </span>
      </button>
    </article>
  );
}
