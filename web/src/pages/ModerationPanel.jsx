import React, { useState, useEffect, useMemo } from 'react';
import { IconAlert, IconArrowDown, IconArrowUp, IconBan, IconCheck, IconChevronLeft, IconChevronRight, IconEye, IconMask, IconRefreshCw, IconSearch, IconShield, IconSort, IconTrash, IconUsers, IconVote } from '../components/Icons.jsx';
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
    const [roleFilter, setRoleFilter] = useState('all');
    const [sortField, setSortField] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState('desc');
    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 15;

    // Selection state
    const [selectedUsers, setSelectedUsers] = useState(new Set());

    // Modals
    const [deleteModal, setDeleteModal] = useState({
        open: false,
        userId: null,
        username: null,
        confirmText: ''
    });
    const [bulkModal, setBulkModal] = useState({
        open: false,
        action: null, // 'delete' | 'ban' | 'role'
        confirmText: '',
        reason: '',
        role: 'user'
    });
    const [banModal, setBanModal] = useState({
        open: false,
        userId: null,
        username: null,
        reason: ''
    });
    const [roleModal, setRoleModal] = useState({
        open: false,
        userId: null,
        username: null,
        currentRole: null,
        newRole: 'user'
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
            setSelectedUsers(new Set());
            fetchAllData();
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal hapus user');
        }
    }

    async function handleBulkAction() {
        const { action, confirmText, reason, role } = bulkModal;
        const userIds = Array.from(selectedUsers);
        if (userIds.length === 0) return;

        if (action === 'delete' && confirmText !== `DELETE ${userIds.length} USERS`) {
            alert('Konfirmasi tidak cocok!');
            return;
        }

        try {
            if (action === 'delete') {
                await api.post('/moderation/bulk-delete', { userIds });
                alert(`${userIds.length} user berhasil dihapus permanen`);
            } else if (action === 'ban') {
                await api.post('/moderation/bulk-ban', { userIds, reason });
                alert(`${userIds.length} user berhasil di-ban`);
            } else if (action === 'role') {
                await api.post('/moderation/bulk-role', { userIds, role });
                alert(`${userIds.length} user rolenya diubah menjadi ${role.toUpperCase()}`);
            }
            setBulkModal({ open: false, action: null, confirmText: '', reason: '', role: 'user' });
            setSelectedUsers(new Set());
            fetchAllData();
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal melakukan bulk action');
        }
    }

    async function handleBan() {
        const { userId, username, reason } = banModal;
        if (!reason.trim()) {
            alert('Alasan ban wajib diisi');
            return;
        }
        try {
            await api.post(`/moderation/user/${userId}/ban`, { reason });
            alert(`User @${username} berhasil di-ban`);
            setBanModal({ open: false, userId: null, username: null, reason: '' });
            fetchAllData();
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal ban user');
        }
    }

    async function handleUnban(userId, username) {
        if (!confirm(`Unban user @${username}?`)) return;
        try {
            await api.post(`/moderation/user/${userId}/unban`);
            alert(`User @${username} berhasil di-unban`);
            fetchAllData();
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal unban user');
        }
    }

    async function handleRoleChange() {
        const { userId, username, newRole } = roleModal;
        try {
            await api.patch(`/moderation/user/${userId}/role`, { role: newRole });
            alert(`Role @${username} diubah menjadi ${newRole.toUpperCase()}`);
            setRoleModal({ open: false, userId: null, username: null, currentRole: null, newRole: 'user' });
            fetchAllData();
        } catch (e) {
            alert(e.response?.data?.error || 'Gagal ubah role');
        }
    }

    // Selection handlers
    function toggleSelect(userId) {
        setSelectedUsers(prev => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    }

    function toggleSelectAll(list) {
        const allIds = list.map(u => u.id);
        const allSelected = allIds.every(id => selectedUsers.has(id));
        setSelectedUsers(prev => {
            const next = new Set(prev);
            if (allSelected) {
                allIds.forEach(id => next.delete(id));
            } else {
                allIds.forEach(id => next.add(id));
            }
            return next;
        });
    }

    function clearSelection() {
        setSelectedUsers(new Set());
    }

    // Sorting
    function handleSort(field) {
        if (sortField === field) {
            setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortOrder('asc');
        }
        setCurrentPage(1);
    }

    // Filtered + sorted + paginated users
    const filteredUsers = useMemo(() => {
        let list = allUsers.filter(user =>
            user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (user.displayName && user.displayName.toLowerCase().includes(searchQuery.toLowerCase()))
        );
        if (roleFilter !== 'all') {
            list = list.filter(u => u.role === roleFilter);
        }
        list = [...list].sort((a, b) => {
            let aVal = a[sortField];
            let bVal = b[sortField];
            if (sortField === 'posts') {
                aVal = a._count?.posts || 0;
                bVal = b._count?.posts || 0;
            }
            if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
            if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
            return 0;
        });
        return list;
    }, [allUsers, searchQuery, roleFilter, sortField, sortOrder]);

    const totalPages = Math.ceil(filteredUsers.length / pageSize) || 1;
    const paginatedUsers = filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const selectedCount = selectedUsers.size;
    const allOnPageSelected = paginatedUsers.length > 0 && paginatedUsers.every(u => selectedUsers.has(u.id));

    function SortIcon({ field }) {
        if (sortField !== field) return <span style={{ opacity: 0.4, marginLeft: '4px' }}><IconSort size={12}/></span>;
        return <span style={{ marginLeft: '4px' }}>{sortOrder === 'asc' ? <IconArrowUp size={12}/> : <IconArrowDown size={12}/>}</span>;
    }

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
                <h1 style={{ margin: 0, fontSize: '24px' }}><IconShield size={20}/> Moderation Panel</h1>
                <button onClick={fetchAllData} className="profile-btn" style={{ padding: '8px 16px' }}>
                    <IconRefreshCw size={15}/> Refresh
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
                    { id: 'overview', label: <><IconVote size={14}/> Overview</> },
                    { id: 'users', label: <><IconUsers size={14}/> All Users</> },
                    { id: 'banned', label: <><IconBan size={14}/> Banned</> }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => { setActiveTab(tab.id); setSelectedUsers(new Set()); }}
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
                    {/* Search + Filter Row */}
                    <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
                        <input
                            type="text"
                            placeholder="Search users..."
                            value={searchQuery}
                            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                            style={{
                                flex: 1, minWidth: '200px',
                                padding: '12px',
                                borderRadius: '8px',
                                border: '1px solid var(--color-border)',
                                background: 'var(--color-surface-2)'
                            }}
                        />
                        <select
                            value={roleFilter}
                            onChange={(e) => { setRoleFilter(e.target.value); setCurrentPage(1); }}
                            style={{
                                padding: '12px',
                                borderRadius: '8px',
                                border: '1px solid var(--color-border)',
                                background: 'var(--color-surface-2)',
                                cursor: 'pointer'
                            }}
                        >
                            <option value="all">All Roles</option>
                            <option value="user">User</option>
                            <option value="mod">Mod</option>
                            <option value="dev">Dev</option>
                        </select>
                    </div>

                    {/* Bulk Action Toolbar */}
                    {selectedCount > 0 && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                            padding: '12px 16px',
                            marginBottom: '16px',
                            background: 'var(--color-surface-2)',
                            borderRadius: '8px',
                            border: '1px solid var(--color-border)',
                            flexWrap: 'wrap'
                        }}>
                            <strong style={{ fontSize: '14px' }}>
                                <IconCheck size={16}/> {selectedCount} user dipilih
                            </strong>
                            <button
                                onClick={() => setBulkModal({ open: true, action: 'ban', confirmText: '', reason: '', role: 'user' })}
                                style={bulkBtnStyle('var(--color-warning)')}
                            >
                                <IconBan size={14}/> Bulk Ban
                            </button>
                            <button
                                onClick={() => setBulkModal({ open: true, action: 'role', confirmText: '', reason: '', role: 'user' })}
                                style={bulkBtnStyle('var(--color-accent)')}
                            >
                                <IconMask size={18}/> Bulk Change Role
                            </button>
                            <button
                                onClick={() => setBulkModal({ open: true, action: 'delete', confirmText: '', reason: '', role: 'user' })}
                                style={bulkBtnStyle('var(--color-danger)')}
                            >
                                <IconTrash size={16}/> Bulk Delete
                            </button>
                            <button onClick={clearSelection} className="profile-btn" style={{ padding: '6px 12px', fontSize: '12px' }}>
                                Clear Selection
                            </button>
                        </div>
                    )}

                    <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                            <thead style={{ position: 'sticky', top: 0, background: 'var(--color-surface)', zIndex: 1 }}>
                                <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                                    <th style={{ padding: '12px', textAlign: 'left', width: '40px' }}>
                                        <input
                                            type="checkbox"
                                            checked={allOnPageSelected}
                                            onChange={() => toggleSelectAll(paginatedUsers)}
                                            style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                                        />
                                    </th>
                                    <th style={{ padding: '12px', textAlign: 'left', cursor: 'pointer' }} onClick={() => handleSort('username')}>
                                        Username <SortIcon field="username" />
                                    </th>
                                    <th style={{ padding: '12px', textAlign: 'left', cursor: 'pointer' }} onClick={() => handleSort('role')}>
                                        Role <SortIcon field="role" />
                                    </th>
                                    <th style={{ padding: '12px', textAlign: 'left', cursor: 'pointer' }} onClick={() => handleSort('posts')}>
                                        Posts <SortIcon field="posts" />
                                    </th>
                                    <th style={{ padding: '12px', textAlign: 'left', cursor: 'pointer' }} onClick={() => handleSort('createdAt')}>
                                        Joined <SortIcon field="createdAt" />
                                    </th>
                                    <th style={{ padding: '12px', textAlign: 'left' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paginatedUsers.map(user => (
                                    <tr key={user.id} style={{
                                        borderBottom: '1px solid var(--color-border)',
                                        background: selectedUsers.has(user.id) ? 'var(--color-surface-2)' : 'transparent'
                                    }}>
                                        <td style={{ padding: '12px' }}>
                                            <input
                                                type="checkbox"
                                                checked={selectedUsers.has(user.id)}
                                                onChange={() => toggleSelect(user.id)}
                                                style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                                            />
                                        </td>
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
                                                color: user.role === 'user' ? 'var(--color-text)' : 'white'
                                            }}>
                                                {user.role.toUpperCase()}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px' }}>{user._count?.posts || 0}</td>
                                        <td style={{ padding: '12px' }}>
                                            {new Date(user.createdAt).toLocaleDateString()}
                                        </td>
                                        <td style={{ padding: '12px' }}>
                                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                <button
                                                    onClick={() => navigate(`/u/${user.username}`)}
                                                    className="profile-btn"
                                                    style={{ padding: '4px 10px', fontSize: '12px' }}
                                                >
                                                    <IconEye size={16}/> View
                                                </button>
                                                {user.role !== 'dev' && (
                                                    <button
                                                        onClick={() => setRoleModal({
                                                            open: true,
                                                            userId: user.id,
                                                            username: user.username,
                                                            currentRole: user.role,
                                                            newRole: user.role === 'mod' ? 'user' : 'mod'
                                                        })}
                                                        style={{
                                                            padding: '4px 10px', fontSize: '12px',
                                                            background: 'var(--color-accent)', color: 'white',
                                                            border: 'none', borderRadius: '6px', cursor: 'pointer'
                                                        }}
                                                    >
                                                        <IconMask size={18}/> Role
                                                    </button>
                                                )}
                                                {user.role !== 'dev' && user.role !== 'mod' && (
                                                    <>
                                                        <button
                                                            onClick={() => setBanModal({
                                                                open: true,
                                                                userId: user.id,
                                                                username: user.username,
                                                                reason: ''
                                                            })}
                                                            style={{
                                                                padding: '4px 10px', fontSize: '12px',
                                                                background: 'var(--color-warning)', color: 'white',
                                                                border: 'none', borderRadius: '6px', cursor: 'pointer'
                                                            }}
                                                        >
                                                            <IconBan size={14}/> Ban
                                                        </button>
                                                        <button
                                                            onClick={() => setDeleteModal({
                                                                open: true,
                                                                userId: user.id,
                                                                username: user.username,
                                                                confirmText: ''
                                                            })}
                                                            style={{
                                                                padding: '4px 10px', fontSize: '12px',
                                                                background: 'var(--color-danger)', color: 'white',
                                                                border: 'none', borderRadius: '6px', cursor: 'pointer'
                                                            }}
                                                        >
                                                            <IconTrash size={16}/> Delete
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {paginatedUsers.length === 0 && (
                                    <tr>
                                        <td colSpan="6" style={{ padding: '24px', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                                            Tidak ada user ditemukan
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                            Menampilkan {paginatedUsers.length} dari {filteredUsers.length} user
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                style={pageBtnStyle(currentPage === 1)}
                            >
                                <IconChevronLeft size={12}/> Prev
                            </button>
                            <span style={{ padding: '6px 12px', fontSize: '13px' }}>
                                Hal {currentPage} / {totalPages}
                            </span>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                style={pageBtnStyle(currentPage === totalPages)}
                            >
                                Next <IconChevronRight size={12}/>
                            </button>
                        </div>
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
                        <>
                            {selectedCount > 0 && (
                                <div style={{
                                    display: 'flex', alignItems: 'center', gap: '12px',
                                    padding: '12px 16px', marginBottom: '16px',
                                    background: 'var(--color-surface-2)', borderRadius: '8px',
                                    border: '1px solid var(--color-border)', flexWrap: 'wrap'
                                }}>
                                    <strong style={{ fontSize: '14px' }}><IconCheck size={16}/> {selectedCount} user dipilih</strong>
                                    <button
                                        onClick={() => setBulkModal({ open: true, action: 'delete', confirmText: '', reason: '', role: 'user' })}
                                        style={bulkBtnStyle('var(--color-danger)')}
                                    >
                                        <IconTrash size={16}/> Bulk Hard Delete
                                    </button>
                                    <button onClick={clearSelection} className="profile-btn" style={{ padding: '6px 12px', fontSize: '12px' }}>
                                        Clear Selection
                                    </button>
                                </div>
                            )}
                            <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                                    <thead style={{ position: 'sticky', top: 0, background: 'var(--color-surface)', zIndex: 1 }}>
                                        <tr style={{ borderBottom: '2px solid var(--color-border)' }}>
                                            <th style={{ padding: '12px', textAlign: 'left', width: '40px' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={bannedUsers.length > 0 && bannedUsers.every(u => selectedUsers.has(u.id))}
                                                    onChange={() => toggleSelectAll(bannedUsers)}
                                                    style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                                                />
                                            </th>
                                            <th style={{ padding: '12px', textAlign: 'left' }}>Username</th>
                                            <th style={{ padding: '12px', textAlign: 'left' }}>Posts</th>
                                            <th style={{ padding: '12px', textAlign: 'left' }}>Banned At</th>
                                            <th style={{ padding: '12px', textAlign: 'left' }}>Reason</th>
                                            <th style={{ padding: '12px', textAlign: 'left' }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {bannedUsers.map(user => (
                                            <tr key={user.id} style={{
                                                borderBottom: '1px solid var(--color-border)',
                                                background: selectedUsers.has(user.id) ? 'var(--color-surface-2)' : 'transparent'
                                            }}>
                                                <td style={{ padding: '12px' }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedUsers.has(user.id)}
                                                        onChange={() => toggleSelect(user.id)}
                                                        style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                                                    />
                                                </td>
                                                <td style={{ padding: '12px' }}>@{user.username}</td>
                                                <td style={{ padding: '12px' }}>{user._count?.posts || 0}</td>
                                                <td style={{ padding: '12px' }}>
                                                    {new Date(user.bannedAt).toLocaleString()}
                                                </td>
                                                <td style={{ padding: '12px', maxWidth: '300px' }}>
                                                    {user.banReason || '-'}
                                                </td>
                                                <td style={{ padding: '12px' }}>
                                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                        <button
                                                            onClick={() => handleUnban(user.id, user.username)}
                                                            style={{
                                                                padding: '6px 12px',
                                                                background: 'var(--color-success)', color: 'white',
                                                                border: 'none', borderRadius: '6px',
                                                                cursor: 'pointer', fontSize: '12px'
                                                            }}
                                                        >
                                                            <IconCheck size={16}/> Unban
                                                        </button>
                                                        <button
                                                            onClick={() => setDeleteModal({
                                                                open: true,
                                                                userId: user.id,
                                                                username: user.username,
                                                                confirmText: ''
                                                            })}
                                                            style={{
                                                                padding: '6px 12px',
                                                                background: 'var(--color-danger)', color: 'white',
                                                                border: 'none', borderRadius: '6px',
                                                                cursor: 'pointer', fontSize: '12px'
                                                            }}
                                                        >
                                                            <IconTrash size={16}/> Hard Delete
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteModal.open && (
                <ModalWrapper>
                    <h2 style={{ color: 'var(--color-danger)', marginBottom: '16px' }}>
                        <IconAlert size={19}/> Hard Delete User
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
                        <IconAlert size={19}/> Tindakan ini TIDAK BISA di-undo!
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
                            style={inputStyle}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                        <button onClick={() => setDeleteModal({ open: false, userId: null, username: null, confirmText: '' })} className="profile-btn">
                            Batal
                        </button>
                        <button
                            onClick={handleHardDelete}
                            disabled={deleteModal.confirmText !== `DELETE ${deleteModal.username}`}
                            style={dangerBtnStyle(deleteModal.confirmText === `DELETE ${deleteModal.username}`)}
                        >
                            <IconTrash size={16}/> Hapus Permanen
                        </button>
                    </div>
                </ModalWrapper>
            )}

            {/* Ban Modal */}
            {banModal.open && (
                <ModalWrapper>
                    <h2 style={{ color: 'var(--color-warning)', marginBottom: '16px' }}><IconBan size={14}/> Ban User</h2>
                    <p style={{ marginBottom: '16px' }}>
                        Ban user <strong>@{banModal.username}</strong>? User tidak bisa login/membuat post sampai di-unban.
                    </p>
                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Alasan Ban:</label>
                        <textarea
                            value={banModal.reason}
                            onChange={(e) => setBanModal({ ...banModal, reason: e.target.value })}
                            placeholder="Tulis alasan ban..."
                            rows={4}
                            style={{ ...inputStyle, resize: 'vertical' }}
                        />
                    </div>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                        <button onClick={() => setBanModal({ open: false, userId: null, username: null, reason: '' })} className="profile-btn">
                            Batal
                        </button>
                        <button
                            onClick={handleBan}
                            disabled={!banModal.reason.trim()}
                            style={{
                                padding: '8px 16px',
                                background: banModal.reason.trim() ? 'var(--color-warning)' : 'var(--color-surface-2)',
                                color: banModal.reason.trim() ? 'white' : 'var(--color-text-secondary)',
                                border: 'none', borderRadius: '6px',
                                cursor: banModal.reason.trim() ? 'pointer' : 'not-allowed',
                                fontWeight: '600'
                            }}
                        >
                            <IconBan size={14}/> Ban User
                        </button>
                    </div>
                </ModalWrapper>
            )}

            {/* Role Change Modal */}
            {roleModal.open && (
                <ModalWrapper>
                    <h2 style={{ marginBottom: '16px' }}><IconMask size={18}/> Ubah Role User</h2>
                    <p style={{ marginBottom: '16px' }}>
                        Ubah role <strong>@{roleModal.username}</strong> (current: <strong>{roleModal.currentRole?.toUpperCase()}</strong>)
                    </p>
                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Role Baru:</label>
                        <select
                            value={roleModal.newRole}
                            onChange={(e) => setRoleModal({ ...roleModal, newRole: e.target.value })}
                            style={inputStyle}
                        >
                            <option value="user">USER</option>
                            <option value="mod">MOD</option>
                        </select>
                    </div>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                        <button onClick={() => setRoleModal({ open: false, userId: null, username: null, currentRole: null, newRole: 'user' })} className="profile-btn">
                            Batal
                        </button>
                        <button
                            onClick={handleRoleChange}
                            style={{
                                padding: '8px 16px',
                                background: 'var(--color-accent)', color: 'white',
                                border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600'
                            }}
                        >
                            <IconMask size={18}/> Update Role
                        </button>
                    </div>
                </ModalWrapper>
            )}

            {/* Bulk Action Modal */}
            {bulkModal.open && (
                <ModalWrapper>
                    <h2 style={{ color: bulkModal.action === 'delete' ? 'var(--color-danger)' : bulkModal.action === 'ban' ? 'var(--color-warning)' : 'var(--color-accent)', marginBottom: '16px' }}>
                        {bulkModal.action === 'delete' && <><IconTrash size={16}/> Bulk Hard Delete</>}
                        {bulkModal.action === 'ban' && <><IconBan size={14}/> Bulk Ban</>}
                        {bulkModal.action === 'role' && <><IconMask size={18}/> Bulk Change Role</>}
                    </h2>
                    <p style={{ marginBottom: '16px' }}>
                        Tindakan ini akan mempengaruhi <strong>{selectedCount} user</strong> terpilih.
                    </p>

                    {bulkModal.action === 'ban' && (
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Alasan Ban:</label>
                            <textarea
                                value={bulkModal.reason}
                                onChange={(e) => setBulkModal({ ...bulkModal, reason: e.target.value })}
                                placeholder="Tulis alasan ban..."
                                rows={3}
                                style={{ ...inputStyle, resize: 'vertical' }}
                            />
                        </div>
                    )}

                    {bulkModal.action === 'role' && (
                        <div style={{ marginBottom: '16px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>Role Baru:</label>
                            <select
                                value={bulkModal.role}
                                onChange={(e) => setBulkModal({ ...bulkModal, role: e.target.value })}
                                style={inputStyle}
                            >
                                <option value="user">USER</option>
                                <option value="mod">MOD</option>
                            </select>
                        </div>
                    )}

                    {bulkModal.action === 'delete' && (
                        <>
                            <ul style={{ marginBottom: '16px', paddingLeft: '20px', color: 'var(--color-text-secondary)' }}>
                                <li>Semua posts, comments, likes, bookmarks</li>
                                <li>Semua follows & notifications</li>
                                <li>Akun secara permanen dihapus</li>
                            </ul>
                            <p style={{ marginBottom: '16px', color: 'var(--color-danger)', fontWeight: '600' }}>
                                <IconAlert size={19}/> Tindakan ini TIDAK BISA di-undo!
                            </p>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                                    Ketik <code style={{ background: 'var(--color-surface-2)', padding: '2px 6px', borderRadius: '4px' }}>DELETE {selectedCount} USERS</code> untuk konfirmasi:
                                </label>
                                <input
                                    type="text"
                                    value={bulkModal.confirmText}
                                    onChange={(e) => setBulkModal({ ...bulkModal, confirmText: e.target.value })}
                                    placeholder={`DELETE ${selectedCount} USERS`}
                                    style={{ ...inputStyle, fontFamily: 'monospace' }}
                                />
                            </div>
                        </>
                    )}

                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                        <button onClick={() => setBulkModal({ open: false, action: null, confirmText: '', reason: '', role: 'user' })} className="profile-btn">
                            Batal
                        </button>
                        <button
                            onClick={handleBulkAction}
                            disabled={
                                (bulkModal.action === 'delete' && bulkModal.confirmText !== `DELETE ${selectedCount} USERS`) ||
                                (bulkModal.action === 'ban' && !bulkModal.reason.trim())
                            }
                            style={dangerBtnStyle(
                                !((bulkModal.action === 'delete' && bulkModal.confirmText !== `DELETE ${selectedCount} USERS`) ||
                                    (bulkModal.action === 'ban' && !bulkModal.reason.trim())),
                                bulkModal.action === 'ban' ? 'var(--color-warning)' : bulkModal.action === 'role' ? 'var(--color-accent)' : 'var(--color-danger)'
                            )}
                        >
                            {bulkModal.action === 'delete' && <><IconTrash size={16}/> Hapus Permanen</>}
                            {bulkModal.action === 'ban' && <><IconBan size={14}/> Ban Sekarang</>}
                            {bulkModal.action === 'role' && <><IconMask size={18}/> Update Role</>}
                        </button>
                    </div>
                </ModalWrapper>
            )}
        </div>
    );
}

/* ---------- Helper components & styles ---------- */

function ModalWrapper({ children }) {
    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999, padding: '16px'
        }}>
            <div style={{
                background: 'var(--color-surface)',
                padding: '24px',
                borderRadius: '12px',
                maxWidth: '500px',
                width: '100%',
                maxHeight: '90vh',
                overflowY: 'auto'
            }}>
                {children}
            </div>
        </div>
    );
}

const inputStyle = {
    width: '100%',
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid var(--color-border)',
    background: 'var(--color-surface-2)',
    boxSizing: 'border-box'
};

function bulkBtnStyle(bg) {
    return {
        padding: '6px 12px',
        fontSize: '12px',
        background: bg,
        color: 'white',
        border: 'none',
        borderRadius: '6px',
        cursor: 'pointer',
        fontWeight: '600'
    };
}

function pageBtnStyle(disabled) {
    return {
        padding: '6px 12px',
        fontSize: '13px',
        background: disabled ? 'var(--color-surface-2)' : 'var(--color-primary)',
        color: disabled ? 'var(--color-text-secondary)' : 'white',
        border: 'none',
        borderRadius: '6px',
        cursor: disabled ? 'not-allowed' : 'pointer'
    };
}

function dangerBtnStyle(enabled, bg = 'var(--color-danger)') {
    return {
        padding: '8px 16px',
        background: enabled ? bg : 'var(--color-surface-2)',
        color: enabled ? 'white' : 'var(--color-text-secondary)',
        border: 'none',
        borderRadius: '6px',
        cursor: enabled ? 'pointer' : 'not-allowed',
        fontWeight: '600'
    };
}
