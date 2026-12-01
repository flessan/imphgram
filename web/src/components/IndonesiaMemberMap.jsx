import React, { useMemo, useState } from 'react';
import geoJsonRaw from '../data/indonesia-38-provinces.geojson?raw';
import { Link } from 'react-router-dom';
import { IconMapPin, IconSettings } from './Icons.jsx';

const GEO = JSON.parse(geoJsonRaw);
const WIDTH = 760;
const HEIGHT = 330;
const PAD = 12;

function coordinatesOf(feature) {
  const geometry = feature.geometry;
  if (!geometry) return [];
  if (geometry.type === 'Polygon') return geometry.coordinates;
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat();
  return [];
}

function makeProjection(features) {
  const points = [];
  for (const feature of features) {
    for (const ring of coordinatesOf(feature)) {
      for (const point of ring) points.push(point);
    }
  }
  const longitudes = points.map((point) => point[0]);
  const latitudes = points.map((point) => point[1]);
  const minX = Math.min(...longitudes);
  const maxX = Math.max(...longitudes);
  const minY = Math.min(...latitudes);
  const maxY = Math.max(...latitudes);
  const scaleX = (WIDTH - PAD * 2) / (maxX - minX || 1);
  const scaleY = (HEIGHT - PAD * 2) / (maxY - minY || 1);
  const scale = Math.min(scaleX, scaleY);
  const offsetX = (WIDTH - (maxX - minX) * scale) / 2;
  const offsetY = (HEIGHT - (maxY - minY) * scale) / 2;
  return ([longitude, latitude]) => [
    offsetX + (longitude - minX) * scale,
    HEIGHT - offsetY - (latitude - minY) * scale,
  ];
}

const project = makeProjection(GEO.features);

function featurePath(feature) {
  return coordinatesOf(feature).map((ring) => ring.map((coordinate, index) => {
    const [x, y] = project(coordinate);
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ') + ' Z').join(' ');
}

export default function IndonesiaMemberMap({ provinceCounts = {}, memberCount = 0, user }) {
  const [selected, setSelected] = useState('');
  const selectedCount = selected ? provinceCounts[selected] || 0 : 0;
  const populated = Object.values(provinceCounts).filter((value) => value > 0).length;

  const features = useMemo(() => GEO.features.map((feature) => ({
    feature,
    name: feature.properties.PROVINSI,
    count: provinceCounts[feature.properties.PROVINSI] || 0,
    path: featurePath(feature),
  })), [provinceCounts]);

  return (
    <section className="community-map-section" id="member-map" aria-labelledby="community-map-title">
      <div className="community-section-heading">
        <div>
          <p className="community-eyebrow">DARI SABANG SAMPAI MERAUKE</p>
          <h2 id="community-map-title">Developer ada di mana-mana.</h2>
          <p>Pilih provinsi untuk melihat jumlah anggota yang memilih membagikan wilayahnya.</p>
        </div>
        <span className="community-section-icon"><IconMapPin size={20}/></span>
      </div>
      <div className="community-map-card">
        <div className="community-map-visual">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label="Peta provinsi Indonesia, pilih bentuk provinsi untuk melihat jumlah anggota">
            {features.map(({ name, count, path }) => (
              <path
                key={name}
                d={path}
                className={`community-map-province ${selected === name ? 'is-selected' : ''} ${count > 0 ? 'has-members' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`${name}: ${count} anggota`}
                aria-pressed={selected === name}
                onClick={() => setSelected(name)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelected(name);
                  }
                }}
              />
            ))}
          </svg>
        </div>
        <div className="community-map-detail" aria-live="polite">
          <div className="community-map-detail-copy">
            <p className="community-eyebrow">PROVINSI TERPILIH</p>
            <h3>{selected || 'Ketuk salah satu provinsi'}</h3>
            <p>{selected ? (selectedCount ? 'Anggota yang memilih wilayah ini' : 'Belum ada anggota yang memilih provinsi ini.') : 'Setiap pilihan dihitung secara anonim dan hanya ditampilkan sebagai total.'}</p>
          </div>
          {selected && <strong className="community-map-count">{selectedCount.toLocaleString('id-ID')}<small>anggota</small></strong>}
          {!selected && <strong className="community-map-count">{populated}<small>provinsi aktif</small></strong>}
        </div>
        <div className="community-map-foot">
          <span><i className="community-map-legend-dot is-active"/> Ada anggota</span>
          <span><i className="community-map-legend-dot"/> Belum ada data</span>
          {user && <Link to="/settings" className="community-map-settings"><IconSettings size={14}/> Atur provinsi</Link>}
        </div>
      </div>
      <p className="community-map-privacy">Privasi dijaga: peta hanya memakai jumlah agregat. Nama anggota dan lokasi detail tidak ditampilkan.</p>
      <p className="community-map-attribution">Data batas provinsi: <a href="https://github.com/denyherianto/indonesia-geojson-topojson-maps-with-38-provinces" target="_blank" rel="noreferrer">Indonesia GeoJSON &amp; TopoJSON Maps</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.</p>
    </section>
  );
}
