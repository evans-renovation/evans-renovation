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
    insideBody: (place, km) => `${place} is approximately${km} km from our base.`,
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
    badge: `Rayon d’action : ${MAX_RADIUS_KM} km`, notFound: 'Lieu introuvable. Essayez un code postal ou nom de commune.', error: 'Impossible de vérifier cette adresse pour le moment.', insideTitle: 'Dans notre zone d’intervention.', insideBody: (place, km) => `${place} se situe à environ ${km} km de notre base.`,
    outsideTitle: `Hors de notre rayon habituel de ${MAX_RADIUS_KM} km.`, outsideBody: (km) => `(~${km} km d’Aubeterre-sur-Dronne). Pour les projets de rénovation complète, n’hésitez pas à nous contacter.`,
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
        `
