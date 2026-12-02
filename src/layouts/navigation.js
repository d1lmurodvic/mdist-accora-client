import {
  Calculator, FileText, FileScan, LayoutDashboard, Lightbulb, LineChart, Receipt, Settings, ShieldCheck, Sparkles, UserCheck,
} from 'lucide-react';

/** Shared navigation for desktop and mobile (mobile: primary items in the bottom bar, the rest in "More"). */
export const NAV_GROUPS = [
  { id: 'overview', label: null, items: [
    { to: '/app/dashboard', label: 'Overview', short: 'Home', icon: LayoutDashboard },
    { to: '/app/assistant', label: 'AI Assistant', icon: Sparkles },
  ] },
  { id: 'manage', label: 'Workspace', items: [
    { to: '/app/documents', label: 'Documents', short: 'Docs', icon: FileScan },
    { to: '/app/transactions', label: 'Transactions', short: 'Txns', icon: Receipt },
    { to: '/app/invoices', label: 'Invoices', icon: FileText },
    { to: '/app/reports', label: 'Reports', icon: LineChart },
  ] },
  { id: 'insight', label: 'Insights', items: [
    { to: '/app/intelligence', label: 'Intelligence', icon: Lightbulb },
    { to: '/app/tax', label: 'Tax', icon: Calculator },
    { to: '/app/accountant', label: 'Accountant', icon: UserCheck },
  ] },
  { id: 'account', label: 'Account', items: [
    { to: '/app/settings', label: 'Settings', icon: Settings },
    { to: '/app/owner', label: 'Owner panel', icon: ShieldCheck, ownerOnly: true },
  ] },
];
export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

/** The menu for a role: owner-only entries are hidden from members (the API also refuses them). */
export function navGroupsFor(role) {
  return NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => !item.ownerOnly || role === 'owner') }));
}
export function navItemsFor(role) {
  return navGroupsFor(role).flatMap((group) => group.items);
}
export const MOBILE_PRIMARY = ['/app/dashboard', '/app/documents', '/app/transactions', '/app/invoices'];

/** Pages outside the menu that still get a real header title. */
const EXTRA_TITLES = [{ to: '/app/notifications', label: 'Notifications' }];

export function titleFor(pathname) {
  if (/^\/app\/documents\/[^/]+/.test(pathname)) return 'Review document';
  return [...NAV_ITEMS, ...EXTRA_TITLES].find((item) => pathname === item.to || pathname.startsWith(item.to + '/'))?.label ?? 'Accora IFRSmart';
}
