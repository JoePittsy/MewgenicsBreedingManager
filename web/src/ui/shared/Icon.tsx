import { ICON_PATHS, type IconName } from './iconPaths';

interface IconProps {
  name: IconName;
  /** Read out by screen readers. Leave out when text beside the icon says the same. */
  label?: string;
  size?: number;
}

export function Icon({ name, label, size = 16 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
