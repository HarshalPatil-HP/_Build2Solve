// Role-based navigation; visibility does not grant authorization.
const scanLinks = [
  { label: 'Scan a Product', to: '/scan', icon: 'scan' },
  { label: 'History', to: '/history', icon: 'clock' },
];
const complaints = { label: 'My complaints', to: '/complaints', icon: 'flag' };
export const NAV_CONFIG = {
  user: [...scanLinks, complaints], company: scanLinks,
  inspector: [...scanLinks, { label: 'Inspections', to: '/inspections', icon: 'folder' }, complaints],
  admin: [{ label: 'Dashboard', to: '/admin/dashboard', icon: 'home' },
    { label: 'Complaints', to: '/admin/complaints', icon: 'flag' },
    { label: 'Inspectors', to: '/admin/inspectors', icon: 'users' }],
};
