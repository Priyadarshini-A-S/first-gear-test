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
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white px-1 shadow-xs select-none"
      >
        <span className="text-xs font-extrabold tracking-tight text-[#111827]">
          F<span className="text-[#F97316]">G</span>
        </span>
      </div>
    );
  }

  const heightClass = size === 'lg' ? 'h-12 sm:h-14' : 'h-9 sm:h-11';

  return (
    <div
      className={`inline-flex items-center select-none ${
        lightText ? 'rounded-xl bg-white px-2.5 py-1 shadow-xs' : ''
      }`}
    >
      <img
        src="/images/firstgear-logo.png"
        alt="FirstGear"
        className={`${heightClass} w-auto object-contain`}
      />
    </div>
  );
}
