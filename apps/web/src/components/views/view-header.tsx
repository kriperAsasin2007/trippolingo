export function ViewHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="flex h-14 items-center border-b border-line px-6 transition-[padding] group-data-[sidebar=closed]/shell:pl-16">
      <div className="min-w-0">
        <h1 className="truncate text-sm font-semibold">{title}</h1>
        {subtitle && (
          <p className="truncate text-xs text-fg-subtle">{subtitle}</p>
        )}
      </div>
    </header>
  );
}
