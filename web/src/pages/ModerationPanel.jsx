import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

export default function ModerationPanel() {
    const [activeTab, setActiveTab] = useState('overview');
    const [allUsers, setAllUsers] = useState([]);
    const [bannedUsers, setBannedUsers] = useState([]);
    const [stats, setStats] = useState({
        totalUsers: 0,
        bannedUsers: 0,
        totalPosts: 0,
        deletedPosts: 0
    });
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [deleteModal, setDeleteModal] = useState({
        open: false,
        userId: null,
        username: null,
        confirmText: ''
    });

    const navigate = useNavigate();

    useEffect(() => {
        fetchAllData();
    }, []);

    async function fetchAllData() {
        setLoading(true);
        try {
            const [usersRes, bannedRes, statsRes] = await Promise.all([
                api.get('/moderation/all-users'),
                api.get('/moderation/banned-users'),
                api.get('/moderation/stats')
            ]);

            setAllUsers(usersRes.data.users || []);
            setBannedUsers(bannedRes.data.bannedUsers || []);
            setStats(statsRes.data.stats || {});
        } catch (e) {
            console.error('Failed to fetch data:', e);
            if (e.response?.status === 403) {
                alert('Akses ditolak.');
                navigate('/');
            }
        } finally {
            setLoading(false);
        }
    }

    async function handleHardDelete() {
        const { userId, username, confirmText } = deleteModal;

        if (confirmText !== `DELETE ${username}`) {
            alert('Konfirmasi tidak cocok!');
            return;
        }

        try {
            await api.delete(`/moderation/user/${userId}/hard-delete`);
            alert(`User @${username} dan semua datanya telah dihapus permanen`);
            setDeleteModal({ open: false, userId: null, username: null, confirmText: '' });
            fetchAllData();
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal hapus user');
        }
    }

    const filteredUsers = allUsers.filter(user =>
        user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (user.displayName && user.displayName.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    if (loading) {
        return <div className="center" style={{ padding: '40px' }}>Loading...</div>;
    }

    return (
        <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '24px'
            }}>
                <h1 style={{ margin: 0, fontSize: '24px' }}>🛡️ Moderation Panel</h1>
                <button onClick={fetchAllData} className="profile-btn" style={{ padding: '8px 16px' }}>
                    🔄 Refresh
                </button>
            </div>

            {/* Tabs */}
            <div style={{
                display: 'flex',
                gap: '8px',
                marginBottom: '24px',
                borderBottom: '2px solid var(--color-border)',
                paddingBottom: '8px'
            }}>
                {[
                    { id: 'overview', label: '📊 Overview' },
                    { id: 'users', label: '👥 All Users' },
                    { id: 'banned', label: '🚫 Banned' }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        style={{
                            padding: '10px 20px',
                            background: activeTab === tab.id ? 'var(--color-primary)' : 'transparent',
                            color: activeTab === tab.id ? 'white' : 'var(--color-text)',
                            border: 'none',
                            borderRadius: '8px',
                            cursor: 'pointer',
                            fontWeight: '600'
                        }}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Overview */}
            {activeTab === 'overview' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                    <div className="card" style={{ padding: '20px' }}>
                        <div style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>Total Users</div>
                        <div style={{ fontSize: '32px', fontWeight: '700' }}>{stats.totalUsers}</div>
                    </div>
                    <div className="card" style={{ padding: '20px' }}>
                        <div style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>Banned</div>
                        <div style={{ fontSize: '32px', fontWeight: '700', color: 'var(--color-danger)' }}>{stats.bannedUsers}</div>
                    </div>
                    <div className="card" style={{ padding: '20px' }}>
                        <div style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>Total Posts</div>
                        <div style={{ fontSize: '32px', fontWeight: '700', color: 'var(--color-success)' }}>{stats.totalPosts}</div>
                    </div>
                    <div className="card" style={{ padding: '20px' }}>
                        <div style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>Deleted Posts</div>
                        <div style={{ fontSize: '32px', fontWeight: '700', color: 'var(--color-warning)' }}>{stats.deletedPosts}</div>
                    </div>
                </div>
            )}

            {/* All Users */}
            {activeTab === 'users' && (
                <div className="card" style={{ padding: '20px' }}>
                    <input
                        type="text"
                        placeholder="🔍 Search users..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '12px',
                            borderRadius: '8px',
                            border: '1px solid var(--color-border)',
                            background: 'var(--color-surface-2)',
                            marginBottom: '16px'
                        }}
                    />
                    <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Username</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Role</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Posts</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Joined</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredUsers.map(user => (
                                    <tr key={user.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                        <td style={{ padding: '12px' }}>
                                            <div style={{ fontWeight: '600' }}>@{user.username}</div>
                                            {user.displayName && (
                                                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                                                    {user.displayName}
                                                </div>
                                            )}
                                        </td>
                                        <td style={{ padding: '12px' }}>
                                            <span style={{
                                                padding: '4px 8px',
                                                borderRadius: '4px',
                                                fontSize: '11px',
                                                fontWeight: '700',
                                                background: user.role === 'dev' ? 'var(--color-dev)' :
                                                    user.role === 'mod' ? 'var(--color-accent)' : 'var(--color-surface-2)',
                                                color: 'white'
                                            }}>
                                                {user.role.toUpperCase()}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px' }}>{user._count?.posts || 0}</td>
                                        <td style={{ padding: '12px' }}>
                                            {new Date(user.createdAt).toLocaleDateString()}
                                        </td>
                                        <td style={{ padding: '12px' }}>
                                            <div style={{ display: 'flex', gap: '8px' }}>
                                                <button
                                                    onClick={() => navigate(`/u/${user.username}`)}
                                                    className="profile-btn"
                                                    style={{ padding: '4px 12px', fontSize: '12px' }}
                                                >
                                                    👁️ View
                                                </button>
                                                {user.role !== 'dev' && user.role !== 'mod' && (
                                                    <button
                                                        onClick={() => setDeleteModal({
                                                            open: true,
                                                            userId: user.id,
                                                            username: user.username,
                                                            confirmText: ''
                                                        })}
                                                        style={{
                                                            padding: '4px 12px',
                                                            fontSize: '12px',
                                                            background: 'var(--color-danger)',
                                                            color: 'white',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            cursor: 'pointer'
                                                        }}
                                                    >
                                                        🗑️ Delete
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Banned Users */}
            {activeTab === 'banned' && (
                <div className="card" style={{ padding: '20px' }}>
                    <h2 style={{ marginBottom: '16px' }}>Banned Users ({bannedUsers.length})</h2>
                    {bannedUsers.length === 0 ? (
                        <p style={{ color: 'var(--color-text-secondary)' }}>Tidak ada user yang di-ban</p>
                    ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                            <thead>
                                <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Username</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Posts</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Banned At</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Reason</th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {bannedUsers.map(user => (
                                    <tr key={user.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                        <td style={{ padding: '12px' }}>@{user.username}</td>
                                        <td style={{ padding: '12px' }}>{user._count?.posts || 0}</td>
                                        <td style={{ padding: '12px' }}>
                                            {new Date(user.bannedAt).toLocaleString()}
                                        </td>
                                        <td style={{ padding: '12px', maxWidth: '300px' }}>
                                            {user.banReason || '-'}
                                        </td>
                                        <td style={{ padding: '12px' }}>
                                            <button
                                                onClick={() => setDeleteModal({
                                                    open: true,
                                                    userId: user.id,
                                                    username: user.username,
                                                    confirmText: ''
                                                })}
                                                style={{
                                                    padding: '6px 12px',
                                                    background: 'var(--color-danger)',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    fontSize: '12px'
                                                }}
                                            >
                                                🗑️ Hard Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteModal.open && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0,0,0,0.8)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 9999
                }}>
                    <div style={{
                        background: 'var(--color-surface)',
                        padding: '24px',
                        borderRadius: '12px',
                        maxWidth: '500px',
                        width: '90%'
                    }}>
                        <h2 style={{ color: 'var(--color-danger)', marginBottom: '16px' }}>
                            ⚠️ Hard Delete User
                        </h2>
                        <p style={{ marginBottom: '16px', lineHeight: '1.6' }}>
                            Anda akan menghapus <strong>PERMANEN</strong> user <strong>@{deleteModal.username}</strong> dan SEMUA datanya:
                        </p>
                        <ul style={{ marginBottom: '16px', paddingLeft: '20px', color: 'var(--color-text-secondary)' }}>
                            <li>Semua posts</li>
                            <li>Semua comments</li>
                            <li>Semua likes & reactions</li>
                            <li>Semua bookmarks</li>
                            <li>Semua follows</li>
                            <li>Semua notifications</li>
                        </ul>
                        <p style={{ marginBottom: '16px', color: 'var(--color-danger)', fontWeight: '600' }}>
                            ⚠️ Tindakan ini TIDAK BISA di-undo!
                        </p>
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                                Ketik <code style={{ background: 'var(--color-surface-2)', padding: '2px 6px', borderRadius: '4px' }}>DELETE {deleteModal.username}</code> untuk konfirmasi:
                            </label>
                            <input
                                type="text"
                                value={deleteModal.confirmText}
                                onChange={(e) => setDeleteModal({ ...deleteModal, confirmText: e.target.value })}
                                placeholder={`DELETE ${deleteModal.username}`}
                                style={{
                                    width: '100%',
                                    padding: '12px',
                                    borderRadius: '8px',
                                    border: '1px solid var(--color-border)',
                                    background: 'var(--color-surface-2)',
                                    fontFamily: 'monospace'
                                }}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                            <button
                                onClick={() => setDeleteModal({ open: false, userId: null, username: null, confirmText: '' })}
                                className="profile-btn"
                            >
                                Batal
                            </button>
                            <button
                                onClick={handleHardDelete}
                                disabled={deleteModal.confirmText !== `DELETE ${deleteModal.username}`}
                                style={{
                                    padding: '8px 16px',
                                    background: deleteModal.confirmText === `DELETE ${deleteModal.username}`
                                        ? 'var(--color-danger)'
                                        : 'var(--color-surface-2)',
                                    color: deleteModal.confirmText === `DELETE ${deleteModal.username}`
                                        ? 'white'
                                        : 'var(--color-text-secondary)',
                                    border: 'none',
                                    borderRadius: '6px',
                                    cursor: deleteModal.confirmText === `DELETE ${deleteModal.username}` ? 'pointer' : 'not-allowed',
                                    fontWeight: '600'
                                }}
                            >
                                🗑️ Hapus Permanen
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}