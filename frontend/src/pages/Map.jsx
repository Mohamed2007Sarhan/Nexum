import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { usersAPI } from '../api/client';
import Layout from '../components/Layout';
import 'leaflet/dist/leaflet.css';
import '../styles/Map.css';

// Fix Leaflet default icon issue in bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const createRoleIcon = (role) => L.divIcon({
  className: '',
  html: `<div class="map-marker map-marker-${role}">
    ${{ queen: '♛', king: '♚', servant: '⚙', maid: '✦', free: '∞' }[role] || '◉'}
  </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const DEMO_USERS = [
  { id: 1, username: 'Aria_Queen', role: 'queen', lat: 48.8566, lng: 2.3522, location_privacy: 'public', reputation: 320 },
  { id: 2, username: 'ShadowKing', role: 'king', lat: 51.5074, lng: -0.1278, location_privacy: 'public', reputation: 210 },
  { id: 3, username: 'SilverMaid', role: 'maid', lat: 35.6762, lng: 139.6503, location_privacy: 'approximate', reputation: 87 },
  { id: 4, username: 'FreeSpirit', role: 'free', lat: 40.7128, lng: -74.006, location_privacy: 'public', reputation: 45 },
  { id: 5, username: 'Anonymous', role: 'servant', lat: 25.2048, lng: 55.2708, location_privacy: 'public', reputation: 130 },
];

export default function MapPage() {
  const { t, isRtl, lang } = useLang();
  const { user } = useAuth();
  const [publicUsers, setPublicUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    usersAPI.getPublicUsers()
      .then(res => { setPublicUsers(res.data); setLoading(false); })
      .catch(() => { setPublicUsers(DEMO_USERS); setLoading(false); });
  }, []);

  return (
    <Layout>
      <div className="map-page page-enter">
        <div className="map-header">
          <h1 className="display-font gradient-text map-title">{t('map_title')}</h1>
          <div className="map-privacy-notice glass-card">
            <span>🔒</span>
            <div>
              <p className="map-notice-text">{t('map_privacy_note')}</p>
              <p className="muted-text" style={{ fontSize: 11, marginTop: 4 }}>{t('map_only_public')}</p>
            </div>
          </div>
        </div>

        <div className="map-wrap">
          {loading ? (
            <div className="map-loading">{t('map_loading')}</div>
          ) : (
            <MapContainer
              center={[20, 0]}
              zoom={2}
              className="nexum-map"
              zoomControl={true}
              scrollWheelZoom={true}
            >
              <TileLayer
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                maxZoom={19}
              />
              {publicUsers.map(u => u.lat && u.lng && (
                u.location_privacy === 'approximate' ? (
                  <Circle
                    key={u.id}
                    center={[u.lat, u.lng]}
                    radius={50000}
                    pathOptions={{ color: '#ff6b9d', fillColor: '#ff6b9d', fillOpacity: 0.08, weight: 1 }}
                  >
                    <Popup className="nexum-popup">
                      <div className="map-popup-content">
                        <span className="muted-text" style={{ fontSize: 12 }}>
                          {isRtl ? 'منطقة تقريبية' : 'Approximate area'}
                        </span>
                        <span className={`role-badge role-${u.role}`}>{u.role}</span>
                      </div>
                    </Popup>
                  </Circle>
                ) : (
                  <Marker key={u.id} position={[u.lat, u.lng]} icon={createRoleIcon(u.role)}>
                    <Popup className="nexum-popup">
                      <div className="map-popup-content">
                        <strong className="silver-text">{u.username}</strong>
                        <span className={`role-badge role-${u.role}`}>{u.role}</span>
                        <span className="muted-text" style={{ fontSize: 11 }}>
                          ⭐ {u.reputation || 0} {isRtl ? 'نقطة' : 'pts'}
                        </span>
                      </div>
                    </Popup>
                  </Marker>
                )
              ))}
            </MapContainer>
          )}
        </div>

        {/* Legend */}
        <div className="map-legend glass-card">
          {[
            { role: 'queen', icon: '♛', label: isRtl ? 'ملكة' : 'Queen' },
            { role: 'king', icon: '♚', label: isRtl ? 'ملك' : 'King' },
            { role: 'maid', icon: '✦', label: isRtl ? 'خادمة' : 'Maid' },
            { role: 'servant', icon: '⚙', label: isRtl ? 'خادم' : 'Servant' },
            { role: 'free', icon: '∞', label: isRtl ? 'حر' : 'Free' },
          ].map(item => (
            <div key={item.role} className="legend-item">
              <div className={`legend-dot map-marker-${item.role}`}>{item.icon}</div>
              <span className="muted-text" style={{ fontSize: 12 }}>{item.label}</span>
            </div>
          ))}
          <div className="legend-item">
            <div style={{ width: 14, height: 14, borderRadius: '50%', background: 'rgba(255,107,157,0.3)', border: '1px solid #ff6b9d' }} />
            <span className="muted-text" style={{ fontSize: 12 }}>{isRtl ? 'منطقة تقريبية' : 'Approximate'}</span>
          </div>
        </div>
      </div>
    </Layout>
  );
}
