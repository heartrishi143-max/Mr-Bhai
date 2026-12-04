import { useMemo, useState } from 'react';
import { Minus, Plus, MapPin, Bike, Home } from 'lucide-react';

const TILE = 256;
const lon2tile = (lon, z) => ((lon + 180) / 360) * 2 ** z;
const lat2tile = (lat, z) => ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z;

/** Lightweight OpenStreetMap map with live rider/customer markers. No API key needed. */
export default function LiveMap({ points = [], height = 340, emptyLabel = 'Waiting for a live location…' }) {
  const [zoom, setZoom] = useState(15);
  // REST rows use latitude/longitude; socket payloads use lat/lng.
  const valid = points
    .map((p) => ({ ...p, lat: p?.lat ?? p?.latitude, lng: p?.lng ?? p?.longitude }))
    .filter((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)));

  const view = useMemo(() => {
    const center = valid[0] || { lat: 8.05, lng: 80.5 };
    const x = lon2tile(Number(center.lng), zoom);
    const y = lat2tile(Number(center.lat), zoom);
    const x0 = Math.floor(x) - 1;
    const y0 = Math.floor(y) - 1;
    const tiles = [];
    for (let ty = y0; ty <= y0 + 2; ty += 1) {
      for (let tx = x0; tx <= x0 + 2; tx += 1) {
        if (ty < 0 || ty > 2 ** zoom - 1) continue;
        const wrapped = ((tx % 2 ** zoom) + 2 ** zoom) % 2 ** zoom;
        tiles.push({
          key: `${zoom}-${tx}-${ty}`,
          src: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${ty}.png`,
          left: (tx - x0) * TILE,
          top: (ty - y0) * TILE,
        });
      }
    }
    const dx = (1.5 - (x - x0)) * TILE;
    const dy = (1.5 - (y - y0)) * TILE;
    const markers = valid.map((p, i) => ({
      ...p,
      key: `${p.kind}-${i}-${p.lat}-${p.lng}`,
      left: (lon2tile(Number(p.lng), zoom) - x0) * TILE,
      top: (lat2tile(Number(p.lat), zoom) - y0) * TILE,
    }));
    return { tiles, dx, dy, markers };
  }, [valid, zoom]);

  if (!valid.length) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-navy-900/15 bg-cream-50 text-center" style={{ height }}>
        <div>
          <MapPin className="mx-auto text-gold-600" size={26} />
          <p className="mt-2 text-sm font-semibold text-navy-800">{emptyLabel}</p>
          <p className="mt-1 text-[11px] text-navy-600/60">The rider's position appears here once they start sharing it.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-navy-900/10 bg-cream-200" style={{ height }}>
      <div
        className="absolute left-1/2 top-1/2"
        style={{ width: TILE * 3, height: TILE * 3, transform: `translate(-50%, -50%) translate(${view.dx}px, ${view.dy}px)` }}
      >
        {view.tiles.map((tile) => (
          <img key={tile.key} src={tile.src} alt="" draggable="false" className="absolute select-none" style={{ left: tile.left, top: tile.top, width: TILE, height: TILE }} />
        ))}
        {view.markers.map((m) => {
          const isRider = m.kind === 'rider';
          return (
            <div key={m.key} className="absolute z-10 -translate-x-1/2 -translate-y-full text-center" style={{ left: m.left, top: m.top }}>
              <span className={`grid h-9 w-9 place-items-center rounded-full border-2 border-white shadow-lg ${isRider ? 'bg-gold-400 text-navy-950' : 'bg-navy-800 text-gold-300'}`}>
                {isRider ? <Bike size={17} /> : <Home size={17} />}
              </span>
              {m.label && <span className="mt-1 inline-block whitespace-nowrap rounded bg-white/90 px-2 py-0.5 text-[10px] font-bold text-navy-900">{m.label}</span>}
            </div>
          );
        })}
      </div>

      <div className="absolute right-3 top-3 flex flex-col gap-1">
        <button onClick={() => setZoom((z) => Math.min(19, z + 1))} className="grid h-8 w-8 place-items-center rounded-lg bg-white text-navy-800 shadow" aria-label="Zoom in"><Plus size={16} /></button>
        <button onClick={() => setZoom((z) => Math.max(2, z - 1))} className="grid h-8 w-8 place-items-center rounded-lg bg-white text-navy-800 shadow" aria-label="Zoom out"><Minus size={16} /></button>
      </div>
      <div className="absolute bottom-0 right-0 bg-white/85 px-2 py-0.5 text-[9px] text-navy-700">© OpenStreetMap contributors</div>
    </div>
  );
}
