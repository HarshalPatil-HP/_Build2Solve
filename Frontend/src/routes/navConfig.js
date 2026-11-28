import { DEMO_AUTH_SCAN_ONLY } from '../config/demoMode.js';
// Five-screen navigation; visibility does not grant authorization.
const fullScanLinks = [
  { label: 'Scan a Product', to: '/scan', icon: 'scan' },
  { label: 'History', to: '/history', icon: 'clock' },
];
const scanLinks = DEMO_AUTH_SCAN_ONLY ? fullScanLinks.filter(link => link.to === '/scan') : fullScanLinks;
export const NAV_CONFIG = {
  user: scanLinks, company: scanLinks, inspector: scanLinks,
  admin: DEMO_AUTH_SCAN_ONLY ? [] : [{ label: 'Dashboard', to: '/admin/dashboard', icon: 'home' }],
};
