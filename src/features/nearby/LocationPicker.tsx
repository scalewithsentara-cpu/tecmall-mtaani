import { useEffect, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import type { Map as LeafletMap, Marker } from 'leaflet';

/** Nairobi CBD, where the map opens before a shop has placed its pin. */
const DEFAULT_CENTER: [number, number] = [-1.2864, 36.8172];

type Props = {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
};

/**
 * Map pin for a shop's location. Tap the map or drag the pin, or use the phone's GPS.
 * Uses Leaflet with free OpenStreetMap tiles (no Google Maps key or billing needed),
 * loaded only on this page.
 */
export function LocationPicker({ lat, lng, onChange }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [gps, setGps] = useState<'idle' | 'asking' | 'denied'>('idle');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([mod]) => {
        const L = mod.default ?? mod;
        if (cancelled || !box.current || map.current) return;
        const start: [number, number] = lat != null && lng != null ? [lat, lng] : DEFAULT_CENTER;
        const m = L.map(box.current, { center: start, zoom: lat != null ? 16 : 12, scrollWheelZoom: false });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(m);
        const icon = L.divIcon({
          className: '',
          html: '<span style="display:block;width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#075bff;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>',
          iconSize: [28, 28],
          iconAnchor: [14, 28],
        });
        const pin = L.marker(start, { draggable: true, icon, opacity: lat != null ? 1 : 0.5 }).addTo(m);
        pin.on('dragend', () => {
          const p = pin.getLatLng();
          pin.setOpacity(1);
          onChangeRef.current(p.lat, p.lng);
        });
        m.on('click', (e) => {
          pin.setLatLng(e.latlng).setOpacity(1);
          onChangeRef.current(e.latlng.lat, e.latlng.lng);
        });
        map.current = m;
        marker.current = pin;
      })
      .catch((err) => {
        console.error('map', err);
        setFailed(true);
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // The map is created once; later pin moves go through the handlers above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const useGps = () => {
    if (!navigator.geolocation) return setGps('denied');
    setGps('asking');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setGps('idle');
        marker.current?.setLatLng([latitude, longitude]).setOpacity(1);
        map.current?.setView([latitude, longitude], 17);
        onChangeRef.current(latitude, longitude);
      },
      () => setGps('denied'),
      { enableHighAccuracy: true, timeout: 20_000 },
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-muted">
          {lat != null ? 'Pin placed. Drag it to adjust.' : 'Tap the map where your shop is, or use your location.'}
        </p>
        <button type="button" className="btn-ghost py-2 text-sm" onClick={useGps} disabled={gps === 'asking'}>
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          {gps === 'asking' ? 'Finding you…' : "I'm at the shop now"}
        </button>
      </div>
      {gps === 'denied' && (
        <p className="text-sm text-red-700">We couldn't get your location. Allow location access, or tap the map instead.</p>
      )}
      {failed ? (
        <p className="card text-sm text-ink-muted">The map couldn't load. Check your connection and refresh the page.</p>
      ) : (
        <div ref={box} className="z-0 h-72 w-full overflow-hidden rounded-2xl ring-1 ring-brand-navy/10" role="application" aria-label="Map: tap to place your shop" />
      )}
    </div>
  );
}
