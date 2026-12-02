import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import PostCard from '../components/PostCard.jsx';

export default function TagPage() {
  const { slug } = useParams();
  const [tag, setTag] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const r = await api.get(`/tags/${slug}`);
      setTag(r.data.tag);
      setPosts(r.data.posts);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [slug]);

  if (loading) return <div className="center">Memuat...</div>;
  if (!tag) return <div className="center">Tag tidak ditemukan.</div>;

  return (
    <div className="tag-page">
      <header className="tag-page-head">
        <div>
          <p className="page-eyebrow">TOPIK KOMUNITAS</p>
          <h1>#{tag.name}</h1>
          <p className="tag-page-count">Kategori: {tag.category} · {(tag.usageCount || 0).toLocaleString('id-ID')} postingan</p>
        </div>
      </header>

      {posts.length === 0 ? (
        <div className="empty-state tag-page-empty">
          <div className="empty-state-icon">#</div>
          <h3 className="empty-state-title">Belum ada postingan</h3>
          <p className="empty-state-text">Postingan dengan tag #{tag.name} akan tampil di sini.</p>
        </div>
      ) : (
        <div className="feed-list">
          {posts.map((p) => <PostCard key={p.id} post={p} />)}
        </div>
      )}
    </div>
  );
}
