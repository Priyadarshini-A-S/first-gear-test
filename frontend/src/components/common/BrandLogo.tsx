interface BrandLogoProps {
  collapsed?: boolean;
  size?: 'md' | 'lg';
  lightText?: boolean;
}

export default function BrandLogo({
  collapsed = false,
  size = 'md',
  lightText = false,
}: BrandLogoProps) {
  if (collapsed) {
    return (
      <div
        aria-label="FirstGear"
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF7E6] shadow-xs select-none"
      >
        <span className="text-xs font-extrabold italic tracking-tight text-[#2D3A47]">
          F<span className="text-[#B46A72]">G</span>
        </span>
      </div>
    );
  }

  const textSize =
    size === 'lg' ? 'text-2xl sm:text-[28px]' : 'text-lg sm:text-xl';
  const gearSize = size === 'lg' ? 24 : 18;

  return (
    <div className="inline-flex items-center gap-2 select-none">
      <svg
        width={gearSize}
        height={gearSize}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          cx="12"
          cy="12"
          r="8.5"
          stroke={lightText ? '#F7C8D3' : '#B46A72'}
          strokeWidth="2.5"
        />
        <path
          d="M12 2.5V5.5M12 18.5V21.5M2.5 12H5.5M18.5 12H21.5M5.3 5.3L7.4 7.4M16.6 16.6L18.7 18.7M18.7 5.3L16.6 7.4M7.4 16.6L5.3 18.7"
          stroke={lightText ? '#F7C8D3' : '#B46A72'}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle
          cx="12"
          cy="12"
          r="2.8"
          fill={lightText ? '#FFF7E6' : '#2D3A47'}
        />
      </svg>

      <span
        className={`font-black italic tracking-tight uppercase leading-none ${textSize} ${
          lightText ? 'text-[#FFF7E6]' : 'text-[#2D3A47]'
        }`}
      >
        FIRST
        <span className={lightText ? 'text-[#F7C8D3]' : 'text-[#B46A72]'}>
          GEAR
        </span>
      </span>
    </div>
  );
}
