import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useSelector } from 'react-redux';

export default function BottomNavbar() {
  const { userId } = useSelector(state => state.user);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadNotifications = async () => {
    if (!userId) return;
    try {
      const res = await window.api.getNotifications(userId);
      if (res.success) {
        const unread = res.notifications.filter(n => n.is_read === 0).length;
        setUnreadCount(unread);
      }
    } catch (e) {
      console.error('Failed to query notifications in bottom nav:', e);
    }
  };

  useEffect(() => {
    fetchUnreadNotifications();
    const interval = setInterval(fetchUnreadNotifications, 5000);
    return () => clearInterval(interval);
  }, [userId]);

  return (
    <div className="bottom-navbar">
      <NavLink to="/" className="bottom-nav-link" end>
        <i className="bi bi-house-door-fill"></i>
        <span>الرئيسية</span>
      </NavLink>
      <NavLink to="/daily" className="bottom-nav-link">
        <i className="bi bi-cash-stack"></i>
        <span>يومي</span>
      </NavLink>
      <NavLink to="/fixed-expenses" className="bottom-nav-link">
        <i className="bi bi-calculator"></i>
        <span>ثابت</span>
      </NavLink>
      <NavLink to="/savings" className="bottom-nav-link">
        <i className="bi bi-piggy-bank"></i>
        <span>الادخار</span>
      </NavLink>
      <NavLink to="/analysis-advice" className="bottom-nav-link">
        <i className="bi bi-bar-chart-line"></i>
        <span>تحليل</span>
      </NavLink>
      <NavLink to="/debts" className="bottom-nav-link">
        <i className="bi bi-journal-bookmark-fill"></i>
        <span>الديون</span>
      </NavLink>
      <NavLink to="/settings" className="bottom-nav-link position-relative">
        <i className="bi bi-gear"></i>
        <span>الإعدادات</span>
        {unreadCount > 0 && (
          <span 
            className="position-absolute bg-danger rounded-circle" 
            style={{ 
              width: '8px', 
              height: '8px', 
              top: '6px', 
              right: '30%' 
            }}
          ></span>
        )}
      </NavLink>
    </div>
  );
}
