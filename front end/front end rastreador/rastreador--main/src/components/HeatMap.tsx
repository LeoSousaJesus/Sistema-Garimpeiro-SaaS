import React, { useState, useEffect } from 'react';
import { MapPin, Search, Loader2 } from 'lucide-react';
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import { authFetch, API_BASE } from '../lib/api';

type GeoLead = {
  cnpj: string;
  razao_social: string;
  latitude: number | null;
  longitude: number | null;
  score: number;
  ai_tipo_problema: string;
};

export function HeatMap() {
  const [geoLeads, setGeoLeads] = useState<GeoLead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch(`${API_BASE}/api/geo/heatmap`)
      .then(res => res.json())
      .then(data => {
        setGeoLeads(data);
        setLoading(false);
      })
      .catch(e => {
        console.error(e);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-purple-400" size={32} /></div>;
  }

  // Calculate dynamic center or default to central Brazil
  const centerLat = geoLeads.length > 0 && geoLeads[0].latitude ? geoLeads[0].latitude : -15.7801;
  const centerLng = geoLeads.length > 0 && geoLeads[0].longitude ? geoLeads[0].longitude : -47.9292;

  return (
    <div className="bg-slate-900 border border-white/5 rounded-2xl p-6 min-h-[60vh] flex flex-col relative overflow-hidden shadow-2xl">
      <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at center, #60a5fa 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
      
      <div className="relative z-10 flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <MapPin className="text-blue-400" />
            Mapa de Calor Operacional (Live)
          </h2>
          <p className="text-slate-400 text-sm">Distribuição geográfica interativa dos leads em tempo real</p>
        </div>
        
        <div className="flex gap-2">
          <select className="bg-slate-800 border border-white/10 rounded-lg px-4 py-2 text-sm text-slate-200">
            <option value="">Todos os CNAEs</option>
            <option value="6201">Desenvolvimento de Software</option>
            <option value="4120">Construção Civil</option>
          </select>
        </div>
      </div>

      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 h-[500px]">
        <div className="lg:col-span-2 bg-slate-950 rounded-xl border border-white/10 relative overflow-hidden group">
          {geoLeads.length === 0 ? (
            <div className="flex items-center justify-center h-full bg-slate-900/50 backdrop-blur">
              <div className="text-center">
                <MapPin className="mx-auto mb-2 text-slate-500" size={32} />
                <p className="text-slate-300 font-medium">Mapa aguardando geolocalização</p>
                <p className="text-slate-500 text-sm">Nenhum lead com lat/lng processado ainda.</p>
              </div>
            </div>
          ) : (
            <MapContainer 
              center={[centerLat, centerLng]} 
              zoom={4} 
              style={{ height: '100%', width: '100%', borderRadius: '0.75rem', zIndex: 0 }}
            >
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              />
              {geoLeads.map((lead, i) => {
                if (!lead.latitude || !lead.longitude) return null;
                
                // Color coding based on score
                let color = "#3b82f6"; // blue
                if (lead.score > 80) color = "#ef4444"; // red (HOT)
                else if (lead.score > 50) color = "#f59e0b"; // amber

                return (
                  <CircleMarker 
                    key={i} 
                    center={[lead.latitude, lead.longitude]} 
                    radius={8}
                    pathOptions={{ color: color, fillColor: color, fillOpacity: 0.7, weight: 2 }}
                  >
                    <Tooltip className="bg-slate-900 border-white/10 text-slate-200 shadow-xl">
                      <div className="font-bold text-sm mb-1">{lead.razao_social}</div>
                      <div className="text-xs text-slate-400">CNPJ: {lead.cnpj}</div>
                      <div className="text-xs text-slate-400">Problema: <span className="text-blue-400 uppercase">{lead.ai_tipo_problema || 'N/A'}</span></div>
                      <div className="text-xs mt-1">Score: <span className="font-bold" style={{ color }}>{lead.score}</span></div>
                    </Tooltip>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          )}
        </div>

        <div className="bg-slate-800/50 rounded-xl border border-white/5 p-4 flex flex-col gap-4 overflow-y-auto max-h-[500px]">
          <h3 className="font-bold text-slate-200">Últimos Localizados</h3>
          {geoLeads.length === 0 ? (
            <p className="text-slate-500 text-sm text-center py-10">Aguardando dados...</p>
          ) : (
            geoLeads.map((lead, i) => (
              <div key={i} className="bg-slate-900/80 p-3 rounded-lg border border-white/5 hover:border-blue-500/30 transition-colors group">
                <div className="font-medium text-sm text-slate-200 truncate group-hover:text-blue-400 transition-colors">{lead.razao_social}</div>
                <div className="flex justify-between items-center mt-2">
                  <span className="text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">Score: {lead.score}</span>
                  <span className="text-[10px] text-blue-400 uppercase tracking-widest">{lead.ai_tipo_problema || 'N/A'}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
