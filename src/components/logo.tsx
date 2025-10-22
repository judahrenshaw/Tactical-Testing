import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="rounded-lg bg-primary p-2">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="text-primary-foreground"
        >
          <path
            d="M9.62 4.26L12 8.52L14.38 4.26H17L12 12.58L7 4.26H9.62Z"
            fill="currentColor"
          />
          <path
            d="M5 19.74H7.63L8.68 17.89H15.32L16.37 19.74H19L13.1 8.51H10.9L5 19.74ZM12 11.41L14.03 15.6H9.97L12 11.41Z"
            fill="currentColor"
          />
        </svg>
      </div>
      <span className="font-headline text-xl font-bold text-foreground">
        Tactical Testing
      </span>
    </div>
  );
}
