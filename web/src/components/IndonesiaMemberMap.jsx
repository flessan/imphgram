import React, { useEffect, useMemo, useState } from 'react';
import geoJsonRaw from '../data/indonesia-38-provinces.geojson?raw';
import { Link } from 'react-router-dom';
import api from '../api';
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
  const [visibleMembers, setVisibleMembers] = useState([]);
  const [visibleMemberCount, setVisibleMemberCount] = useState(0);
  const [visibleMembersHasMore, setVisibleMembersHasMore] = useState(false);
  const [memberPage, setMemberPage] = useState(1);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersLoadingMore, setMembersLoadingMore] = useState(false);
  const [membersError, setMembersError] = useState('');
  const [membersMoreError, setMembersMoreError] = useState('');
  const selectedCount = selected ? provinceCounts[selected] || 0 : 0;
  const populated = Object.values(provinceCounts).filter((value) => value > 0).length;

  const features = useMemo(() => GEO.features.map((feature) => ({
    feature,
    name: feature.properties.PROVINSI,
    count: provinceCounts[feature.properties.PROVINSI] || 0,
    path: featurePath(feature),
  })), [provinceCounts]);

  useEffect(() => {
    if (!selected) {
      setVisibleMembers([]);
      setVisibleMemberCount(0);
      setVisibleMembersHasMore(false);
      setMemberPage(1);
      setMembersError('');
      setMembersMoreError('');
      return undefined;
    }

    let active = true;
    setMembersLoading(true);
    setMemberPage(1);
    setMembersError('');
    setMembersMoreError('');
    api.get(`/users/community-stats?province=${encodeURIComponent(selected)}&page=1`)
      .then((response) => {
        if (!active) return;
        setVisibleMembers(response.data.visibleMembers || []);
        setVisibleMemberCount(response.data.visibleMemberCount || 0);
        setVisibleMembersHasMore(Boolean(response.data.visibleMembersHasMore));
        setMemberPage(response.data.visibleMembersPage || 1);
      })
      .catch((error) => {
        if (active) setMembersError(error.response?.data?.error || 'Daftar akun gagal dimuat.');
      })
      .finally(() => {
        if (active) setMembersLoading(false);
      });

    return () => { active = false; };
  }, [selected]);

  async function loadMoreMembers() {
    if (!selected || membersLoadingMore || !visibleMembersHasMore) return;
    const nextPage = memberPage + 1;
    setMembersLoadingMore(true);
    setMembersMoreError('');
    try {
      const response = await api.get(`/users/community-stats?province=${encodeURIComponent(selected)}&page=${nextPage}`);
      setVisibleMembers((current) => [...current, ...(response.data.visibleMembers || [])]);
      setVisibleMembersHasMore(Boolean(response.data.visibleMembersHasMore));
      setMemberPage(response.data.visibleMembersPage || nextPage);
    } catch (error) {
      setMembersMoreError(error.response?.data?.error || 'Akun berikutnya gagal dimuat.');
    } finally {
      setMembersLoadingMore(false);
    }
  }

  return (
    <section className="community-map-section" id="member-map" aria-labelledby="community-map-title">
      <div className="community-section-heading">
        <div>
          <p className="community-eyebrow">DARI SABANG SAMPAI MERAUKE</p>
          <h2 id="community-map-title">Developer ada di mana-mana.</h2>
          <p>Pilih provinsi untuk melihat jumlah anggota dan akun yang mengizinkan namanya ditampilkan.</p>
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
            <p>{selected ? 'Total anggota dihitung secara agregat. Identitas hanya tampil jika pemilik akun mengaktifkannya.' : 'Total anggota tetap anonim sampai Anda memilih provinsi.'}</p>
          </div>
          {selected && <strong className="community-map-count">{selectedCount.toLocaleString('id-ID')}<small>anggota</small></strong>}
          {!selected && <strong className="community-map-count">{populated}<small>provinsi aktif</small></strong>}
        </div>

        {selected && (
          <div className="community-map-members" aria-live="polite">
            <div className="community-map-members-head">
              <div><strong>Akun yang memilih tampil</strong><span>Identitas hanya dari anggota yang memberi izin</span></div>
              <strong className="community-map-visible-count">{visibleMemberCount.toLocaleString('id-ID')}</strong>
            </div>
            {membersLoading ? (
              <p className="community-map-members-state">Memuat akun yang mengizinkan tampil…</p>
            ) : membersError ? (
              <p className="community-map-members-state is-error" role="alert">{membersError}</p>
            ) : visibleMembers.length === 0 ? (
              <p className="community-map-members-state">Belum ada anggota yang memilih menampilkan akunnya di provinsi ini.</p>
            ) : (
              <div className="community-map-member-list">
                {visibleMembers.map((member) => (
                  <Link key={member.username} to={`/u/${member.username}`} className="community-map-member">
                    {member.avatarUrl
                      ? <img src={member.avatarUrl} alt="" loading="lazy" />
                      : <span className="community-map-member-avatar">{(member.displayName || member.username).slice(0, 1).toUpperCase()}</span>}
                    <span><strong>{member.displayName}</strong><small>@{member.username}</small></span>
                  </Link>
                ))}
              </div>
            )}
            {membersMoreError && <p className="community-map-members-state is-error" role="alert">{membersMoreError}</p>}
            {visibleMembersHasMore && (
              <button
                type="button"
                className="community-map-load-more"
                onClick={loadMoreMembers}
                disabled={membersLoadingMore}
              >
                {membersLoadingMore ? 'Memuat akun…' : `Muat ${Math.min(30, visibleMemberCount - visibleMembers.length)} akun lainnya`}
              </button>
            )}
          </div>
        )}

        <div className="community-map-foot">
          <span><i className="community-map-legend-dot is-active"/> Ada anggota</span>
          <span><i className="community-map-legend-dot"/> Belum ada data</span>
          {user && <Link to="/settings" className="community-map-settings"><IconSettings size={14}/> Atur privasi peta</Link>}
        </div>
      </div>
      <p className="community-map-privacy">Privasi tetap menjadi pilihan masing-masing anggota. Secara default nama akun tidak ditampilkan; akun hanya muncul setelah pemiliknya mengaktifkan opsi tampil di Pengaturan.</p>
      <p className="community-map-attribution">Data batas provinsi: <a href="https://github.com/denyherianto/indonesia-geojson-topojson-maps-with-38-provinces" target="_blank" rel="noreferrer">Indonesia GeoJSON &amp; TopoJSON Maps</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.</p>
    </section>
  );
}
