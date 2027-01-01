// The Web's mark.svg, drawn in the current text colour.
export default function Logo({ size = 32 }) {
  return (
    <svg
      viewBox="0 0 52 52" width={size} height={size} fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    >
      <path d="M16 36l3-17h14l3 17M16 19h20M21 18v-7h10v7M18 11l8-6 8 6zM26 5V2M26 24v3M4 11l10 3M4 19l10-2M48 11l-10 3M48 19l-10-2M3 39q6 4 12 0t12 0t12 0t10 0M6 46q5 3 10 0t11 0t11 0t8 0" />
    </svg>
  );
}
