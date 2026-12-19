interface BrandLogoProps {
  collapsed?: boolean;
  size?: 'md' | 'lg';
}

export default function BrandLogo({
  collapsed = false,
  size = 'md',
}: BrandLogoProps) {
  const iconSize = size === 'lg' ? 36 : 30;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer rounded badge */}
        <rect width="36" height="36" rx="10" fill="#0F172A" />
        {/* Stylized gear/steering ring */}
        <circle
          cx="18"
          cy="18"
          r="9"
          stroke="#14B8A6"
          strokeWidth="2.25"
        />
        {/* Gear/shift spoke & center */}
        <path
          d="M18 9V14.5M18 21.5V27M9 18H14.5M21.5 18H27"
          stroke="#14B8A6"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="2.75" fill="#F8FAFC" />
      </svg>

      {!collapsed && (
        <span
          className={`font-semibold tracking-tight text-[#0F172A] ${
            size === 'lg' ? 'text-2xl' : 'text-lg'
          }`}
        >
          First<span className="text-[#0D9488]">Gear</span>
        </span>
      )}
    </div>
  );
}
