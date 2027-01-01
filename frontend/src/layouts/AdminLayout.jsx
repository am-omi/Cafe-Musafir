import { BarChart3, Bell, ClipboardList, ClipboardPlus, LayoutDashboard, QrCode, Table2, UtensilsCrossed } from 'lucide-react';
import { formatToday } from '../utils/format';
import { getSession } from '../utils/session';
import PortalLayout from './PortalLayout';

const LINKS = [
  { path: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { path: '/admin/orders', icon: ClipboardList, label: 'Orders' },
  { path: '/admin/proxy-orders', icon: ClipboardPlus, label: 'Proxy orders' },
  { path: '/admin/tables', icon: Table2, label: 'Tables & QR' },
  { path: '/admin/products', icon: UtensilsCrossed, label: 'Menu' },
  { path: '/admin/review', icon: QrCode, label: 'Reviews & QR' },
  { path: '/admin/reports', icon: BarChart3, label: 'Reports' }
];

export default function AdminLayout() {
  return (
    <PortalLayout links={LINKS}>
      <div><small>{getSession().name || 'Administrator'}</small><strong>{formatToday()}</strong></div>
      <Bell size={20} />
    </PortalLayout>
  );
}
