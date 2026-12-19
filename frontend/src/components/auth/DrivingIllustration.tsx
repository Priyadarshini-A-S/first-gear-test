export default function DrivingIllustration() {
  return (
    <svg
      viewBox="0 0 640 440"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="h-auto w-full max-w-[540px] select-none"
    >
      {/* Multi-layered soft organic background blobs inspired by reference */}
      <path
        d="M84 318C32 238 62 112 166 74C270 36 368 88 456 68C544 48 606 112 596 208C586 304 514 366 404 378C294 390 136 398 84 318Z"
        fill="#A9B7C6"
        fillOpacity="0.32"
      />
      <path
        d="M126 326C86 264 114 156 206 124C298 92 384 134 462 118C540 102 574 166 554 246C534 326 444 358 340 362C236 366 166 388 126 326Z"
        fill="#F7C8D3"
        fillOpacity="0.48"
      />
      <path
        d="M162 312C136 266 158 188 232 164C306 140 374 172 436 160C498 148 528 198 508 260C488 322 412 342 326 344C240 346 188 358 162 312Z"
        fill="#FFF7E6"
        fillOpacity="0.7"
      />

      {/* Soft floating circles (from reference illustration atmosphere) */}
      <circle cx="96" cy="96" r="18" fill="#A9B7C6" fillOpacity="0.28" />
      <circle cx="536" cy="84" r="14" fill="#F7C8D3" fillOpacity="0.45" />
      <circle cx="556" cy="316" r="20" fill="#A8B58A" fillOpacity="0.32" />
      <circle cx="72" cy="242" r="10" fill="#B46A72" fillOpacity="0.22" />

      {/* Sage Leaf trees */}
      <circle cx="122" cy="212" r="34" fill="#A8B58A" fillOpacity="0.75" />
      <circle cx="150" cy="224" r="24" fill="#A8B58A" />
      <rect x="136" y="232" width="5" height="26" rx="2.5" fill="#2D3A47" />

      <circle cx="508" cy="154" r="26" fill="#A8B58A" fillOpacity="0.8" />
      <circle cx="530" cy="166" r="18" fill="#A8B58A" />
      <rect x="517" y="172" width="4.5" height="22" rx="2" fill="#2D3A47" />

      {/* Winding road */}
      <path
        d="M52 372C140 342 170 282 252 262C340 240 426 254 494 210C538 182 566 150 590 120"
        stroke="#2D3A47"
        strokeWidth="56"
        strokeLinecap="round"
      />
      <path
        d="M52 372C140 342 170 282 252 262C340 240 426 254 494 210C538 182 566 150 590 120"
        stroke="#A9B7C6"
        strokeWidth="44"
        strokeLinecap="round"
        strokeOpacity="0.2"
      />
      <path
        d="M58 370C142 341 174 282 252 262C340 240 426 254 494 210C538 182 564 152 586 124"
        stroke="#FFF7E6"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="12 14"
      />

      {/* Road sign */}
      <rect x="448" y="128" width="4" height="42" rx="2" fill="#2D3A47" />
      <path
        d="M450 106L468 130H432L450 106Z"
        fill="#FFF7E6"
        stroke="#B46A72"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Second vehicle: compact hatchback along the winding road */}
      <g transform="translate(388, 180) scale(0.72)">
        <ellipse cx="64" cy="58" rx="52" ry="7" fill="#2D3A47" fillOpacity="0.2" />
        <path
          d="M14 42C14 34 20 28 28 28H40L52 14C56 10 62 8 68 8H92C100 8 106 12 110 20L118 30C124 31 128 36 128 42V48C128 51 125 54 122 54H20C16 54 14 51 14 48V42Z"
          fill="#B46A72"
        />
        <path
          d="M48 28L57 15C59 13 62 12 65 12H88C94 12 99 15 102 21L108 28H48Z"
          fill="#FFF7E6"
        />
        <circle cx="38" cy="54" r="11" fill="#2D3A47" />
        <circle cx="38" cy="54" r="5" fill="#A9B7C6" />
        <circle cx="104" cy="54" r="11" fill="#2D3A47" />
        <circle cx="104" cy="54" r="5" fill="#A9B7C6" />
      </g>

      {/* Primary foreground vehicle: FirstGear Training Sedan */}
      <g transform="translate(136, 238)">
        <ellipse cx="118" cy="96" rx="104" ry="12" fill="#2D3A47" fillOpacity="0.25" />
        <rect
          x="96"
          y="6"
          width="36"
          height="16"
          rx="4"
          fill="#FFF7E6"
          stroke="#B46A72"
          strokeWidth="2.5"
        />
        <text
          x="114"
          y="18"
          textAnchor="middle"
          fill="#2D3A47"
          fontSize="11"
          fontWeight="800"
          fontFamily="Inter, sans-serif"
        >
          L
        </text>
        <path
          d="M16 66C16 56 24 48 34 48H58L78 24C84 18 92 16 100 16H150C160 16 170 21 176 30L192 48H206C216 48 224 56 224 66V78C224 83 220 86 215 86H25C20 86 16 83 16 78V66Z"
          fill="#2D3A47"
        />
        <rect x="24" y="64" width="192" height="5" rx="2.5" fill="#B46A72" />
        <path d="M68 46L84 26C87 23 91 22 95 22H116V46H68Z" fill="#FFF7E6" />
        <path
          d="M124 22H148C155 22 161 25 166 31L178 46H124V22Z"
          fill="#A9B7C6"
        />
        <rect x="212" y="56" width="10" height="7" rx="3" fill="#FFF7E6" />
        <rect x="17" y="56" width="8" height="7" rx="3" fill="#F7C8D3" />
        <circle cx="62" cy="86" r="18" fill="#1F2937" stroke="#FFF7E6" strokeWidth="3" />
        <circle cx="62" cy="86" r="7" fill="#A9B7C6" />
        <circle cx="176" cy="86" r="18" fill="#1F2937" stroke="#FFF7E6" strokeWidth="3" />
        <circle cx="176" cy="86" r="7" fill="#A9B7C6" />
      </g>

      {/* Small traffic cone */}
      <path d="M98 346L106 324H112L120 346H98Z" fill="#B46A72" />
      <rect x="95" y="346" width="28" height="4" rx="2" fill="#2D3A47" />
    </svg>
  );
}
