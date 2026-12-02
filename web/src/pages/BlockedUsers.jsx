import React, { useState, useEffect } from 'react';
import { IconBan } from '../components/Icons.jsx';
import { Link } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../auth.jsx';
import { useSnackbar } from '../components/Snackbar.jsx';

export default function BlockedUsers() {
    const { user } = useAuth();
    const { showSnackbar } = useSnackbar();
    const [blockedUsers, setBlockedUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [totalCount, setTotalCount] = useState(0);
    const [unblockBusy, setUnblockBusy] = useState({});

    useEffect(() => {
        loadBlockedUsers(1);
    }, []);

    const loadBlockedUsers = async (pageNum) => {
        setLoading(true);
        try {
            const res = await api.get(`/blocks?page=${pageNum}`);
            if (pageNum === 1) {
                setBlockedUsers(res.data.blockedUsers);
            } else {
                setBlockedUsers(prev => [...prev, ...res.data.blockedUsers]);
            }
            setTotalCount(res.data.totalCount);
            setHasMore(res.data.hasMore);
            setPage(pageNum);
        } catch (err) {
            console.error('Failed to load blocked users:', err);
            showSnackbar('Gagal memuat daftar pengguna yang diblokir.', { error: true });
        } finally {
            setLoading(false);
        }
    };

    const handleUnblock = async (username) => {
        if (unblockBusy[username]) return;
        setUnblockBusy(prev => ({ ...prev, [username]: true }));

        try {
            await api.delete(`/blocks/users/${username}/block`);
            setBlockedUsers(prev => prev.filter(u => u.username !== username));
            setTotalCount(prev => prev - 1);
            showSnackbar(`Blokir @${username} dilepas.`);
        } catch (err) {
            console.error('Failed to unblock user:', err);
            showSnackbar('Gagal melepas blokir pengguna.', { error: true });
        } finally {
            setUnblockBusy(prev => ({ ...prev, [username]: false }));
        }
    };

    if (!user) {
        return <div className="center">Silakan login untuk melihat blocked users</div>;
    }

    return (
        <div className="blocked-page blocked-users-container">
            <header className="blocked-heading">
                <div>
                    <p className="page-eyebrow">PREFERENSI AKUN</p>
                    <h1 className="page-title"><IconBan size={20}/> Pengguna diblokir</h1>
                    <p className="page-subtitle">{totalCount} akun tidak dapat berinteraksi denganmu.</p>
                </div>
                <span className="blocked-count">{totalCount.toLocaleString('id-ID')}</span>
            </header>

            {loading && blockedUsers.length === 0 ? (
                <div className="center">Memuat...</div>
            ) : blockedUsers.length === 0 ? (
                <div className="blocked-empty">
                    <IconBan size={25}/>
                    <strong>Belum ada akun yang diblokir.</strong>
                    <span>Akun yang kamu blokir nanti muncul di sini.</span>
                </div>
            ) : (
                <>
                    <div className="blocked-list">
                        {blockedUsers.map(blockedUser => (
                            <article key={blockedUser.id} className="blocked-item">
                                <Link
                                    to={`/u/${blockedUser.username}`}
                                    className="blocked-user-link"
                                >
                                    {blockedUser.avatarUrl ? (
                                        <img className="blocked-user-avatar" src={blockedUser.avatarUrl} alt="" loading="lazy"/>
                                    ) : (
                                        <span className="blocked-user-avatar is-empty">{(blockedUser.displayName || blockedUser.username).charAt(0).toUpperCase()}</span>
                                    )}
                                    <span className="blocked-user-copy">
                                        <strong>{blockedUser.displayName || blockedUser.username}</strong>
                                        <small>@{blockedUser.username}</small>
                                        <small>Diblokir {new Date(blockedUser.blockedAt).toLocaleDateString('id-ID')}</small>
                                    </span>
                                </Link>

                                <button
                                    className="profile-btn"
                                    onClick={() => handleUnblock(blockedUser.username)}
                                    className="btn-outlined blocked-unblock"
                                    disabled={unblockBusy[blockedUser.username]}
                                >
                                    {unblockBusy[blockedUser.username] ? '…' : 'Lepas blokir'}
                                </button>
                            </article>
                        ))}
                    </div>

                    {hasMore && (
                        <button
                            className="load-more-btn"
                            onClick={() => loadBlockedUsers(page + 1)}
                            disabled={loading}
                            className="btn-outlined load-more-btn blocked-load-more"
                        >
                            {loading ? 'Memuat...' : 'Muat Lebih Banyak'}
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
