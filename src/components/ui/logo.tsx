import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  /** Show the "AssistFlow" text next to the icon */
  showText?: boolean;
  /** Text size class — defaults to "text-lg font-bold" */
  textClassName?: string;
}

export function Logo({
  className,
  showText = true,
  textClassName = "text-lg font-bold",
}: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-[1em] w-[1em] shrink-0"
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          className="fill-primary/15"
        />
        <path
          d="M18.5 4L10 17h5.5L13.5 28 22 15h-5.5L18.5 4z"
          className="fill-primary"
        />
      </svg>
      {showText && <span className={textClassName}>AssistFlow</span>}
    </span>
  );
}
