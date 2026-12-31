import { FileDown, LayoutDashboard } from 'lucide-react';
import { getSession } from '../utils/session';
import PortalLayout from './PortalLayout';

const LINKS = [
  { path: '/owner', icon: LayoutDashboard, label: 'My dashboard', end: true },
  { path: '/owner/reports', icon: FileDown, label: 'Sales report' }
];

export default function OwnerLayout() {
  return (
    <PortalLayout links={LINKS}>
      <div><small>Owner portal</small><strong>{getSession().name || 'Owner'}</strong></div>
    </PortalLayout>
  );
}
