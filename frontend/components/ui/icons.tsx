import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Base({ children, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export function CameraIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M3 8h3l2-3h8l2 3h3v11H3z" />
      <circle cx="12" cy="13" r="3.5" />
    </Base>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </Base>
  );
}

export function FormIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M7 3h10v18H7zM10 8h4M10 12h4M10 16h2" />
    </Base>
  );
}

export function LeafIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19zM5 19l7-7" />
    </Base>
  );
}

export function BottleIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M9 3h6M10 3v3l-2 3v12h8V9l-2-3V3" />
    </Base>
  );
}

export function BatteryIcon(props: IconProps) {
  return (
    <Base {...props}>
      <path d="M8 5h8v16H8zM10 3h4v2M12 10l-1.5 3h3L12 16" />
    </Base>
  );
}
