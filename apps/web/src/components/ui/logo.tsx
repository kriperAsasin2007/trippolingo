import { Languages } from 'lucide-react';
import { APP_NAME } from '@/lib/auth-constants';
import { cn } from '@/lib/cn';

export function Logo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-semibold tracking-tight',
        className,
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-fg-inverse">
        <Languages className="size-4.5" aria-hidden />
      </span>
      {!compact && <span className="text-fg">{APP_NAME}</span>}
    </span>
  );
}
