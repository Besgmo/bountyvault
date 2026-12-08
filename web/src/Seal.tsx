// The success seal: the vault mark closes into place like a lock, a white check is
// drawn on it and a few coins burst out. Shown once, after a block confirms.
const SPOKES = Array.from({ length: 8 }, (_, i) => i * 45);

export function Seal() {
  return (
    <svg className="seal" viewBox="-80 -80 160 160" aria-hidden="true">
      <g className="seal-coins">
        {SPOKES.map((a, i) => (
          <g key={a} transform={`rotate(${a + 22.5})`}>
            <circle className="seal-coin" cy={-40} r={i % 2 ? 3.4 : 5} style={{ animationDelay: `${380 + (i % 3) * 40}ms` }} />
          </g>
        ))}
      </g>
      <g className="seal-wheel">
        {SPOKES.map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <rect x={-4.2} y={-52} width={8.4} height={22} rx={4.2} />
            <circle cy={-51} r={7} />
          </g>
        ))}
      </g>
      <circle className="seal-hub" r={34} />
      <path className="seal-check" d="M-14 1L-4 11L15 -10" pathLength={1} />
    </svg>
  );
}
