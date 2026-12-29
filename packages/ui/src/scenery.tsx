/**
 * The neighbourhood that the app serves: volcano, rice terraces, houses, the RT gate and
 * the watch post. Drawn for SatuRT. Decorative, so hidden from screen readers.
 * The lower middle stays visible at any shape: the picture is cropped from the sides and top.
 */
const house = (x: number, y: number, width: number, wall: string, roof: string) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M0 30h${width}v44H0z`} fill={wall} />
    <path d={`M-10 34 ${width * 0.2} 0h${width * 0.6}L${width + 10} 34z`} fill={roof} />
    <path d={`M${width * 0.4} 46h${width * 0.2}v28h${-width * 0.2}z`} fill="#5c3a2a" />
    <path d={`M${width * 0.12} 46h14v14h-14zM${width * 0.88 - 14} 46h14v14h-14z`} fill="#fdf6e3" />
  </g>
);

const palm = (x: number, y: number, scale: number) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`} fill="#1d4f47">
    <path d="M-4 0C-2-40 2-70 10-96l7 2C10-66 6-36 5 0z" />
    <path d="M13-96C-6-118-32-112-42-92c20-10 38-9 55-4zM13-96c-4-26 16-42 40-38-18 6-28 20-40 38zM13-96c20-18 46-10 52 14-16-14-32-17-52-14zM13-96c24 2 36 20 32 40-6-18-18-30-32-40zM13-96C-8-92-20-76-18-56c8-18 18-30 31-40z" />
  </g>
);

export function Scenery({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      className={className}
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMidYMax slice"
    >
      <circle cx="430" cy="92" r="34" fill="#fbe7b2" />
      <g fill="#f4faf9">
        <path d="M150 104a26 26 0 0 1 40-22 36 36 0 0 1 66 8 22 22 0 0 1 8 43H158a15 15 0 0 1-8-29z" />
        <path d="M860 72a22 22 0 0 1 34-18 31 31 0 0 1 57 7 19 19 0 0 1 6 37H866a13 13 0 0 1-6-26z" />
      </g>
      {/* Off centre, so the sign-in card does not hide it. */}
      <g transform="translate(180 0)">
        <path d="M430 300 660 112q22-12 40 0l250 188z" fill="#7fb0a7" />
        <path d="m614 150 46-38q22-12 40 0l52 39-28-8-18 20-22-22-24 20-18-18z" fill="#eef7f5" />
      </g>
      <path d="M0 250q150-90 330-20t330 10q200-80 540 6v174H0z" fill="#5e978d" />
      <path d="M0 292q260-52 520 2t680-20v146H0z" fill="#8cbdaf" />
      <g fill="none" stroke="#6ba595" strokeWidth="9">
        <path d="M0 312q270-46 540 4t660-18M0 336q290-40 570 6t630-14M0 360q300-32 600 8t600-10" />
      </g>
      <path d="M0 362q300-34 620-4t580-14v76H0z" fill="#3f7d70" />
      {palm(196, 350, 1.05)}
      {palm(1012, 340, 0.9)}
      {palm(452, 322, 0.6)}
      {house(398, 292, 78, '#f3ead8', '#c4603c')}
      {house(494, 306, 62, '#e8dcc4', '#8f4a33')}
      {house(704, 298, 70, '#f3ead8', '#b4533a')}
      {house(792, 284, 92, '#efe3cb', '#cc6b42')}
      <path d="M560 420c10-34 70-42 66-62h22c14 26 70 34 92 62z" fill="#e9f1ef" />

      {/* The RT gate */}
      <g transform="translate(262 278)">
        <path d="M0 14h20v110H0zM96 14h20v110H96z" fill="#f3ead8" />
        <path d="M-5 8h30v10H-5zM91 8h30v10H91zM-4 116h28v10H-4zM92 116h28v10H92z" fill="#b4533a" />
        <path d="M10 8q48-36 96 0v22q-48-28-96 0z" fill="#b4533a" />
        <text x="58" y="11" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fdf6e3">
          RT
        </text>
      </g>

      {/* The watch post and its slit drum */}
      <g transform="translate(900 306)">
        <path d="M6 22h6v66H6zM84 22h6v66h-6z" fill="#5c3a2a" />
        <path d="M6 58h84v10H6z" fill="#8a5a3f" />
        <path d="M-12 28 48-8l60 36z" fill="#8f4a33" />
        <rect x="66" y="30" width="11" height="26" rx="5" fill="#8a5a3f" />
        <path d="M70 36h3v14h-3z" fill="#3b2418" />
      </g>

      <path d="M0 396q180-40 380-6t180 30H0zM1200 384q-170-34-360 0t-150 36h510z" fill="#2c635a" />
      <g stroke="#7a4d36" strokeWidth="7" strokeLinecap="round">
        <path d="M818 420v-34M868 418v-40M918 416v-44M968 414v-46M1018 412v-46M1068 410v-48" />
        <path d="m806 398 280-22" strokeWidth="5" />
      </g>
    </svg>
  );
}
