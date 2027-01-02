import { FileDown, LayoutDashboard, UtensilsCrossed } from 'lucide-react';
import { getSession } from '../utils/session';
import PortalLayout from './PortalLayout';

const LINKS = [
  { path: '/owner', icon: LayoutDashboard, label: 'My Dashboard', end: true },
  { path: '/owner/menu', icon: UtensilsCrossed, label: 'My Menu' },
  { path: '/owner/reports', icon: FileDown, label: 'Sales Report' }
];

export default function OwnerLayout() {
  return (
    <PortalLayout links={LINKS}>
      <div><small>Owner portal</small><strong>{getSession().name || 'Owner'}</strong></div>
    </PortalLayout>
  );
}
