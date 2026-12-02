import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, ArrowUpRight } from 'lucide-react';

export interface DistrictMapPoint {
  district: string;
  lat: number;
  lng: number;
  workshopCount: number;
  verifiedCount: number;
  workshops: Array<{ _id: string; companyName: string; rating: number }>;
}

export default function TamilNaduWorkshopMap({
  districtStats,
}: {
  districtStats: DistrictMapPoint[];
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapInstanceRef.current) return;

    const map = L.map(el, {
      center: [11.1271, 78.6569],
      zoom: 7,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const layerGroup = L.layerGroup().addTo(map);

    districtStats.forEach((d) => {
      const hasWorkshops = d.workshopCount > 0;
      const bg = hasWorkshops ? '#142B45' : '#FFFFFF';
      const border = hasWorkshops ? '#F28C28' : '#94A3B8';
      const textCol = hasWorkshops ? '#FFFFFF' : '#142B45';
      const countCol = hasWorkshops ? '#F28C28' : '#64748B';
      const countBadge = hasWorkshops ? d.workshopCount : 0;

      const icon = L.divIcon({
        className: 'chassiscraft-district-marker',
        html: `<div style="display:flex;align-items:center;gap:5px;padding:4px 9px;border-radius:6px;background:${bg};color:${textCol};border:1.5px solid ${border};font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(20,43,69,0.28);cursor:pointer;">
          <span>${d.district}</span>
          <span style="color:${countCol};">${countBadge}</span>
        </div>`,
        iconSize: [110, 28],
        iconAnchor: [55, 14],
      });

      const marker = L.marker([d.lat, d.lng], { icon }).addTo(layerGroup);

      const popupLines =
        d.workshops.length > 0
          ? d.workshops
              .map((w) => `<div style="font-size:12px;margin-top:2px;">&bull; ${w.companyName} (${w.rating.toFixed(1)}&#9733;)</div>`)
              .join('')
          : '<div style="font-size:12px;color:#64748B;">Expanding hub &mdash; view nearby workshops</div>';

      marker.bindTooltip(
        `<div style="font-family:'DM Sans',sans-serif;min-width:160px;">
          <div style="font-weight:700;color:#142B45;font-size:13px;">${d.district} Hub</div>
          <div style="font-size:11px;color:#475569;">${d.verifiedCount} verified &middot; ${d.workshopCount} listed</div>
          ${popupLines}
          <div style="font-size:11px;font-weight:600;color:#C25E00;margin-top:4px;">Click pin to filter workshops &rarr;</div>
        </div>`,
        { direction: 'top', offset: [0, -10] }
      );

      marker.on('click', () => {
        navigate(`/manufacturers?district=${encodeURIComponent(d.district)}`);
      });
    });

    return () => {
      layerGroup.clearLayers();
      map.removeLayer(layerGroup);
    };
  }, [districtStats, navigate]);

  const activeDistricts = districtStats.filter((d) => d.workshopCount > 0);
  const coverageDistricts = districtStats.filter((d) => d.workshopCount === 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(20,43,69,0.06)]">
        <div
          ref={mapContainerRef}
          aria-label="Interactive Tamil Nadu commercial vehicle workshop district map"
          className="w-full h-[380px] sm:h-[420px] z-0"
        />
      </div>

      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
        <div>
          <p className="text-xs font-semibold text-[#C25E00] uppercase tracking-wider">
            Tamil Nadu Manufacturing Clusters
          </p>
          <h3 className="font-display text-lg font-bold text-[#142B45] mt-1">
            Select a District Hub
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Click any map cluster or district row below to filter workshops by city.
          </p>

          <div className="mt-4 divide-y divide-slate-100 border-t border-b border-slate-100">
            {activeDistricts.map((d) => (
              <button
                key={d.district}
                type="button"
                onClick={() => navigate(`/manufacturers?district=${encodeURIComponent(d.district)}`)}
                className="w-full py-2.5 px-1 flex items-center justify-between text-left hover:bg-[#F5F7FA] transition-colors cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B45] rounded"
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-[#142B45] group-hover:text-[#C25E00]">
                  <MapPin className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>{d.district}</span>
                </span>
                <span className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600">
                  <span>{d.workshopCount} {d.workshopCount === 1 ? 'workshop' : 'workshops'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#142B45]" />
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="text-xs text-slate-500">
          <span className="font-semibold text-[#142B45]">Additional Service Coverage: </span>
          {coverageDistricts.map((d, idx) => (
            <span key={d.district}>
              <button
                type="button"
                onClick={() => navigate(`/manufacturers?district=${encodeURIComponent(d.district)}`)}
                className="hover:text-[#142B45] underline-offset-2 hover:underline cursor-pointer"
              >
                {d.district}
              </button>
              {idx < coverageDistricts.length - 1 ? ' · ' : ''}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
