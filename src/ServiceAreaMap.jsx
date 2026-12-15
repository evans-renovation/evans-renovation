import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, CheckCircle, AlertCircle, Search } from 'lucide-react';

// Base coordinates: Aubeterre-sur-Dronne, Charente
const BASE_COORDS = [45.2719, 0.1700];
const MAX_RADIUS_KM = 55; // Adjust your max travel radius (in km) here

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const copy = {
  en: {
    eyebrow: 'Service Area',
    title: 'Serving Charente & Dordogne Borders',
    desc: `Based in Aubeterre-sur-Dronne, we undertake renovation and stone masonry projects within a ${MAX_RADIUS_KM} km radius — covering Ribérac, Chalais, Montmoreau, Barbezieux, Angoulême, and surrounding villages.`,
    label: 'Check if your property is within range',
    placeholder: 'Town or postcode (e.g. 16390)...',
    btn: 'Check',
    badge: `Max travel radius: ${MAX_RADIUS_KM} km`,
    notFound: 'Location not found. Try a French postcode or village name.',
    error: 'Unable to check location right now.',
    insideTitle: 'Within our service area.',
    insideBody: (place, km) => `${place} is approximately ${km} km from our base.`,
    outsideTitle: `Outside our standard ${MAX_RADIUS_KM} km zone.`,
    outsideBody: (km) =>
      `(~${km} km from Aubeterre-sur-Dronne). For larger full-renovation projects, please still get in touch to discuss.`,
  },
  fr: {
    eyebrow: 'Zone d’Intervention',
    title: 'Charente & Nord Dordogne',
    desc: `Basés à Aubeterre-sur-Dronne, nous réalisons vos projets de rénovation et de maçonnerie en pierre dans un rayon de ${MAX_RADIUS_KM} km — couvrant Ribérac, Chalais, Montmoreau, Barbezieux, Angoulême et les villages alentour.`,
    label: 'Vérifiez si votre bien se situe dans notre secteur',
    placeholder: 'Ville ou code postal (ex. 16390)...',
    btn: 'Vérifier',
    badge: `Rayon d’action : ${MAX_RADIUS_KM} km`,
    notFound: 'Lieu introuvable. Essayez un code postal ou nom de commune.',
    error: 'Impossible de vérifier cette adresse pour le moment.',
    insideTitle: 'Dans notre zone d’intervention.',
    insideBody: (place, km) => `${place} se situe à environ ${km} km de notre base.`,
    outsideTitle: `Hors de notre rayon habituel de ${MAX_RADIUS_KM} km.`,
    outsideBody: (km) =>
      `(~${km} km d’Aubeterre-sur-Dronne). Pour les projets de rénovation complète, n’hésitez pas à nous contacter.`,
  },
};

export default function ServiceAreaMap({ language = 'en' }) {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const clientMarkerRef = useRef(null);

  const [query, setQuery] = useState('');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);

  const t = copy[language] || copy.en;

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const map = L.map(mapRef.current, {
      center: BASE_COORDS,
      zoom: 9,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    L.circle(BASE_COORDS, {
      radius: MAX_RADIUS_KM * 1000,
      color: '#6A7B62',
      weight: 1.5,
      dashArray: '6 6',
      fillColor: '#6A7B62',
      fillOpacity: 0.14,
    }).addTo(map);

    const baseIcon = L.divIcon({
      className: 'custom-base-pin',
      html: `<div style="
        width: 16px; height: 16px; background: #2A2825;
        border: 3px solid #ffffff; border-radius: 50%;
        box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      "></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    L.marker(BASE_COORDS, { icon: baseIcon })
      .addTo(map)
      .bindPopup('<strong>Evans Rénovation</strong><br/>Aubeterre-sur-Dronne');

    mapInstance.current = map;

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  const handleCheckLocation = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setChecking(true);
    setResult(null);

    try {
      const res = await fetch(
        `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(query)}&limit=1`
      );
      const data = await res.json();

      if (!data.features || data.features.length === 0) {
        setResult({ status: 'not_found' });
        return;
      }

      const [lon, lat] = data.features[0].geometry.coordinates;
      const label = data.features[0].properties.label;
      const distance = Math.round(getDistanceKm(BASE_COORDS[0], BASE_COORDS[1], lat, lon));
      const inRange = distance <= MAX_RADIUS_KM;

      if (clientMarkerRef.current) {
        clientMarkerRef.current.remove();
      }

      const clientIcon = L.divIcon({
        className: 'custom-client-pin',
        html: `<div style="
          width: 12px; height: 12px; background: ${inRange ? '#6A7B62' : '#b45309'};
          border: 2px solid #ffffff; border-radius: 50%;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        "></div>`,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });

      clientMarkerRef.current = L.marker([lat, lon], { icon: clientIcon })
        .addTo(mapInstance.current)
        .bindPopup(`<strong>${label}</strong><br/>~${distance} km`)
        .openPopup();

      mapInstance.current.panTo([lat, lon], { animate: true });

      setResult({
        status: inRange ? 'inside' : 'outside',
        label,
        distance,
      });
    } catch {
      setResult({ status: 'error' });
    } finally {
      setChecking(false);
    }
  };

  return (
    <section id="service-area" className="py-24 px-6 bg-evans-stone text-evans-earth scroll-mt-20">
      <style>{`
        .evans-map-tiles .leaflet-tile-pane {
          filter: grayscale(82%) sepia(14%) brightness(102%) contrast(94%);
        }
      `}</style>

      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-evans-heritage">
            <MapPin size={14} />
            <span>{t.eyebrow}</span>
          </div>

          <h2 className="text-3xl md:text-4xl font-serif leading-tight">{t.title}</h2>

          <p className="text-sm leading-relaxed text-black/70">{t.desc}</p>

          <form onSubmit={handleCheckLocation} className="space-y-3 pt-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-black/50">
              {t.label}
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-3.5 text-black/40" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.placeholder}
                  className="w-full pl-10 pr-4 py-3 text-sm bg-white border border-black/10 rounded outline-none focus:border-evans-heritage"
                />
              </div>
              <button
                type="submit"
                disabled={checking || !query.trim()}
                className="px-5 py-3 bg-evans-earth text-white text-xs font-bold uppercase tracking-wider rounded hover:bg-black/80 transition-colors disabled:opacity-50"
              >
                {checking ? '...' : t.btn}
              </button>
            </div>
          </form>

          {result && (
            <div
              className={`p-4 rounded border text-xs leading-relaxed flex items-start gap-2.5 ${
                result.status === 'inside'
                  ? 'bg-green-50/80 border-green-200 text-green-900'
                  : 'bg-amber-50/80 border-amber-200 text-amber-900'
              }`}
            >
              {result.status === 'inside' ? (
                <CheckCircle size={16} className="text-green-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={16} className="text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                {result.status === 'inside' && (
                  <>
                    <strong>{t.insideTitle}</strong> {t.insideBody(result.label, result.distance)}
                  </>
                )}
                {result.status === 'outside' && (
                  <>
                    <strong>{t.outsideTitle}</strong> {t.outsideBody(result.distance)}
                  </>
                )}
                {result.status === 'not_found' && t.notFound}
                {result.status === 'error' && t.error}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <div className="evans-map-tiles relative rounded-xl overflow-hidden shadow-lg border border-black/10 bg-white h-[420px]">
            <div ref={mapRef} className="w-full h-full z-0" />
            <div className="absolute bottom-4 left-4 z-[400] bg-white/90 backdrop-blur-sm px-3.5 py-2 rounded shadow-sm border border-black/10 text-xs font-medium text-evans-earth">
              {t.badge}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
