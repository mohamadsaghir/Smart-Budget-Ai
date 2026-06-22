import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../store/slices/userSlice';

export default function Sidebar({ collapsed, setCollapsed }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  
  const { username, userId } = useSelector(state => state.user);
  const { theme } = useSelector(state => state.settings);
  const [unreadCount, setUnreadCount] = useState(0);

  // Poll for notifications unread count every 5 seconds
  const fetchUnreadNotifications = async () => {
    if (!userId) return;
    try {
      const res = await window.api.getNotifications(userId);
      if (res.success) {
        const unread = res.notifications.filter(n => n.is_read === 0).length;
        setUnreadCount(unread);
      }
    } catch (e) {
      console.error('Failed to query notifications in sidebar:', e);
    }
  };

  useEffect(() => {
    fetchUnreadNotifications();
    const interval = setInterval(fetchUnreadNotifications, 5000);
    return () => clearInterval(interval);
  }, [userId]);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  return (
    <div className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-logo">
        <i className="bi bi-wallet2 text-info" style={{ fontSize: '1.5rem' }}></i>
        <span className="text-white fw-bold">Smart Budget AI</span>
      </div>

      <ul className="sidebar-menu">
        <li className="sidebar-item">
          <NavLink to="/" className="sidebar-link" end>
            <i className="bi bi-house-door-fill"></i>
            <span>الرئيسية</span>
          </NavLink>
        </li>
        <li className="sidebar-item">
          <NavLink to="/daily" className="sidebar-link">
            <i className="bi bi-cash-stack"></i>
            <span>مصاريف وأموال يومية</span>
          </NavLink>
        </li>
        <li className="sidebar-item">
          <NavLink to="/fixed-expenses" className="sidebar-link">
            <i className="bi bi-calculator"></i>
            <span>المصاريف الثابتة</span>
          </NavLink>
        </li>
        <li className="sidebar-item">
          <NavLink to="/savings" className="sidebar-link">
            <i className="bi bi-piggy-bank"></i>
            <span>الادخار الشهري</span>
          </NavLink>
        </li>
        <li className="sidebar-item">
          <NavLink to="/analysis-advice" className="sidebar-link">
            <i className="bi bi-bar-chart-line"></i>
            <span>تحليل ونصائح</span>
          </NavLink>
        </li>
        <li className="sidebar-item">
          <NavLink to="/debts" className="sidebar-link">
            <i className="bi bi-journal-bookmark-fill"></i>
            <span>إدارة الديون</span>
          </NavLink>
        </li>
        <li className="sidebar-item">
          <NavLink to="/settings" className="sidebar-link">
            <i className="bi bi-gear"></i>
            <span>الإعدادات</span>
            {unreadCount > 0 && (
              <span className="badge bg-danger rounded-pill ms-auto px-2 py-1" style={{ fontSize: '0.75rem' }}>
                {unreadCount}
              </span>
            )}
          </NavLink>
        </li>
      </ul>

      {/* Collapse Toggle Trigger */}
      <div className="p-3 text-center d-none d-md-block">
        <button 
          className="btn btn-sm btn-outline-secondary border-0" 
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Expand Menu' : 'Collapse Menu'}
        >
          <i className={`bi bi-chevron-${collapsed ? 'right' : 'left'}`}></i>
        </button>
      </div>

      <div className="sidebar-user">
        <div className="avatar bg-info text-dark rounded-circle d-flex align-items-center justify-content-center fw-bold" style={{ width: '40px', height: '40px', minWidth: '40px' }}>
          {username ? username.substring(0, 2).toUpperCase() : 'U'}
        </div>
        <div className="user-info text-truncate">
          <span className="text-white fw-medium text-truncate">{username}</span>
          <span className="text-muted small text-truncate">Local User</span>
        </div>
        <button 
          onClick={handleLogout} 
          className="btn btn-link text-danger p-0 ms-auto sidebar-logout-btn"
          title="Sign Out"
        >
          <i className="bi bi-box-arrow-right fs-5"></i>
        </button>
      </div>
    </div>
  );
}
