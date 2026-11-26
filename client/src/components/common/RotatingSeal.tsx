interface RotatingSealProps {
  className?: string;
}

export function RotatingSeal({ className }: RotatingSealProps) {
  return (
    <svg
      viewBox="0 0 132 132"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <path
          id="foxglove-seal-path"
          d="M66,66 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0"
        />
      </defs>

      <circle
        cx="66"
        cy="66"
        r="64"
        fill="#f7f2e8"
        stroke="#d8c8ae"
        strokeWidth="1"
      />
      <circle
        cx="66"
        cy="66"
        r="55"
        fill="none"
        stroke="#c99147"
        strokeOpacity="0.55"
        strokeWidth="0.8"
        strokeDasharray="1.2 4"
      />

      <g className="seal-spin">
        <text
          fill="#895a22"
          fontFamily="Inter, Segoe UI, sans-serif"
          fontSize="7.4"
          fontWeight="600"
          letterSpacing="1.5"
        >
          <textPath
            href="#foxglove-seal-path"
            startOffset="2%"
            textLength="288"
            lengthAdjust="spacing"
          >
            FOXGLOVE LIBRARY · AUTUMN READING CHALLENGE · 2026 ·
          </textPath>
        </text>
      </g>

      <circle cx="66" cy="66" r="33" fill="#16382c" />
      <circle
        cx="66"
        cy="66"
        r="38"
        fill="none"
        stroke="#c99147"
        strokeOpacity="0.6"
        strokeWidth="0.8"
      />
      <g stroke="#f8f3e7" strokeWidth="1.25" strokeLinecap="round" fill="none">
        <path d="M52 57.5c4.5-1.8 8.2-1 11.7 1.4v16.2c-3.5-2.4-7.2-3.2-11.7-1.4z" />
        <path d="M80 57.5c-4.5-1.8-8.2-1-11.7 1.4v16.2c3.5-2.4 7.2-3.2 11.7-1.4z" />
        <path d="M66 58.9v16.2" stroke="#c99147" />
      </g>
      <circle cx="78" cy="52.5" r="2" fill="#d9b273" />
    </svg>
  );
}
