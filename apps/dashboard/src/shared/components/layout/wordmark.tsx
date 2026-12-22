import { cn } from '@/core/utils/cn';

export function Wordmark({
  className,
  subtitle = 'Sourcing desk',
}: {
  className?: string;
  subtitle?: string | null;
}) {
  return (
    <div className={cn('leading-none', className)}>
      <span lang="hi" className="font-display text-[34px] text-haldi-400">
        अगहनी
      </span>
      {subtitle && (
        <span className="mt-1.5 block text-[13px] text-neel-200">
          Agahani {subtitle.toLowerCase()}
        </span>
      )}
    </div>
  );
}
