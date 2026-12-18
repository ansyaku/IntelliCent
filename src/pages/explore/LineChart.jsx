import { useEffect, useMemo, useRef, useState } from 'react';

// Grafik garis SVG: satu sumbu-y, garis 2px, grid samar, crosshair + tooltip (mouse & keyboard).
// series: [{ key, label, color, points: [{ t (epoch ms), v, periode }] }] — points terurut menurut t.

const H = 360;
const M = { l: 68, r: 16, t: 12, b: 30 };

function niceTicks(min, max, n = 5) {
  if (!(max > min)) { const d = Math.abs(min) || 1; min -= d / 2; max += d / 2; }
  const raw = (max - min) / n;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(12));
  return out;
}

function yearTicks(t0, t1, maxTicks) {
  const y0 = new Date(t0).getUTCFullYear();
  const y1 = new Date(t1).getUTCFullYear();
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((s) => (y1 - y0) / s <= maxTicks) || 100;
  const out = [];
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) out.push({ y, t: Date.UTC(y, 0, 1) });
  return out;
}

export default function LineChart({ series, format }) {
  const wrap = useRef(null);
  const [w, setW] = useState(800);
  const [hi, setHi] = useState(null); // indeks waktu yang disorot

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, e.contentRect.width)));
    if (wrap.current) ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  const { times, xs, ys, yt, xt } = useMemo(() => {
    const all = series.flatMap((s) => s.points.filter((p) => p.v != null));
    const ts = [...new Set(all.map((p) => p.t))].sort((a, b) => a - b);
    const t0 = ts[0] ?? 0, t1 = ts.at(-1) ?? 1;
    const vals = all.map((p) => p.v);
    const ytk = niceTicks(Math.min(...vals), Math.max(...vals));
    const iw = w - M.l - M.r, ih = H - M.t - M.b;
    const x = (t) => M.l + (t1 === t0 ? iw / 2 : ((t - t0) / (t1 - t0)) * iw);
    const y = (v) => M.t + ih - ((v - ytk[0]) / (ytk.at(-1) - ytk[0])) * ih;
    return { times: ts, xs: x, ys: y, yt: ytk, xt: yearTicks(t0, t1, Math.max(3, Math.floor(iw / 90))) };
  }, [series, w]);

  const paths = useMemo(() => series.map((s) => {
    let d = '', pen = false;
    for (const p of s.points) {
      if (p.v == null) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${xs(p.t).toFixed(1)},${ys(p.v).toFixed(1)}`;
      pen = true;
    }
    return d;
  }), [series, xs, ys]);

  const nearest = (px) => {
    let lo = 0, hi2 = times.length - 1;
    while (hi2 - lo > 1) { const mid = (lo + hi2) >> 1; if (xs(times[mid]) < px) lo = mid; else hi2 = mid; }
    return Math.abs(xs(times[lo]) - px) <= Math.abs(xs(times[hi2]) - px) ? lo : hi2;
  };
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHi(nearest(((e.clientX - r.left) / r.width) * w));
  };
  const onKey = (e) => {
    if (!times.length) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); setHi((h) => Math.min(times.length - 1, (h ?? -1) + 1)); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); setHi((h) => Math.max(0, (h ?? times.length) - 1)); }
    if (e.key === 'Home') setHi(0);
    if (e.key === 'End') setHi(times.length - 1);
    if (e.key === 'Escape') setHi(null);
  };

  const tHi = hi != null ? times[hi] : null;
  const titik = tHi == null ? [] : series.map((s) => {
    // nilai pada waktu tersorot; seri tanpa titik tepat di waktu itu memakai titik terakhir sebelumnya
    let best = null;
    for (const p of s.points) { if (p.t > tHi) break; if (p.v != null) best = p; }
    return best && { s, p: best };
  }).filter(Boolean);
  const periode = titik.find((x) => x.p.t === tHi)?.p.periode ?? titik[0]?.p.periode;
  const xHi = tHi != null ? xs(tHi) : 0;
  const kiri = xHi > w * 0.62;

  return (
    <div className="stack" style={{ gap: 8 }}>
      {series.length > 1 && (
        <ul aria-label="Legenda" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', listStyle: 'none', padding: 0, margin: 0 }}>
          {series.map((s) => (
            <li key={s.key} className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span aria-hidden style={{ width: 14, height: 2, background: s.color, borderRadius: 2 }} />{s.label}
            </li>
          ))}
        </ul>
      )}
      <div ref={wrap} style={{ position: 'relative' }}>
        <svg width="100%" viewBox={`0 0 ${w} ${H}`} role="img" tabIndex={0}
          aria-label={`Grafik garis ${series.map((s) => s.label).join(', ')}. Gunakan panah kiri/kanan untuk membaca nilai.`}
          onPointerMove={onMove} onPointerLeave={() => setHi(null)} onKeyDown={onKey} onBlur={() => setHi(null)}
          style={{ display: 'block', touchAction: 'pan-y', outlineOffset: 2 }}>
          {yt.map((v) => (
            <g key={v}>
              <line x1={M.l} x2={w - M.r} y1={ys(v)} y2={ys(v)} stroke="var(--line, #e5e7eb)" strokeWidth="1" />
              <text x={M.l - 8} y={ys(v)} textAnchor="end" dominantBaseline="middle" fontSize="12" fill="var(--muted)">{format(v)}</text>
            </g>
          ))}
          {xt.map(({ y, t }) => (
            <text key={y} x={xs(t)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--muted)">{y}</text>
          ))}
          {series.map((s, i) => (
            <path key={s.key} d={paths[i]} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {tHi != null && (
            <g pointerEvents="none">
              <line x1={xHi} x2={xHi} y1={M.t} y2={H - M.b} stroke="var(--ink-2, #555)" strokeWidth="1" strokeDasharray="3 3" />
              {titik.map(({ s, p }) => (
                <circle key={s.key} cx={xs(p.t)} cy={ys(p.v)} r="4.5" fill={s.color} stroke="var(--card, #fff)" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
        {tHi != null && titik.length > 0 && (
          <div role="status" className="card small" style={{
            position: 'absolute', top: 8, pointerEvents: 'none', padding: '8px 12px', minWidth: 140, boxShadow: '0 4px 16px rgba(0,0,0,.12)',
            left: kiri ? undefined : `calc(${(xHi / w) * 100}% + 12px)`, right: kiri ? `calc(${(1 - xHi / w) * 100}% + 12px)` : undefined,
          }}>
            <div className="muted mono" style={{ marginBottom: 4 }}>{periode}</div>
            {titik.map(({ s, p }) => (
              <div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span aria-hidden style={{ width: 10, height: 2, background: s.color }} />
                  <span className="muted">{s.label}</span>
                </span>
                <strong className="mono">{format(p.v)}</strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
