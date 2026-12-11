import { router, usePathname, type Href } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { PageHeader, PageTitleProvider, TopBarUser, WebShell, type PageTitle, type ShellNavItem, type ShellNavSection } from '@/design-system';
import { useAccountAccess, useSession } from '@/modules/account';
import { usePlatformAccess } from '@/modules/administration';
import { useActiveBusiness, useBusinessContext } from '@/modules/business';
import { useUnreadCount } from '@/modules/notifications';

import { goBack } from './navigation';
import { platformEntries } from './platformEntries';

// The website's desktop layout for wide windows. The routes choose it with useWideLayout, so the
// app and the website on a phone keep their tabs and headers.

type HeaderProps = { options: { title?: string }; route: { name: string }; back?: unknown };

// The page title on the website, used as a navigator's header in place of the coloured app header.
// `showTitle` false leaves only the top bar, for a page whose first band carries its own heading.
export function webHeader(kicker?: string, showTitle = true) {
  return function WebHeader({ options, route, back }: HeaderProps) {
    return <PageHeader title={options.title ?? route.name} kicker={kicker} onBack={back ? goBack : undefined} trailing={<SignedIn />} showTitle={showTitle} />;
  };
}

function SignedIn() {
  const account = useAccountAccess();
  return <TopBarUser name={account.displayName} onSignOut={account.signOut} signingOut={account.signingOut} />;
}

// The Verida team's top bar names the person by email and role, as in the design.
function SignedInStaff() {
  const account = useAccountAccess();
  const { session } = useSession();
  const { roleLabel } = usePlatformAccess();
  return <TopBarUser name={[session?.email, roleLabel].filter(Boolean).join(' · ')} onSignOut={account.signOut} signingOut={account.signingOut} />;
}

export function platformPageHeader({ options, route }: HeaderProps) {
  return <PageHeader title={options.title ?? route.name} kicker="Verida platform" showTitle={false} trailing={<SignedInStaff />} />;
}

// The platform design's wording for each page's card.
const PLATFORM_HEADINGS: Record<string, PageTitle> = {
  platform: { eyebrow: 'Verida platform', title: 'Tools for the Verida team.' },
  'review/index': { eyebrow: 'Lessons', title: 'Learning review centre' },
  'review/[id]': { eyebrow: 'Lesson review', title: 'Review lesson' },
  'admin/users/index': { eyebrow: 'People', title: 'Users' },
  'admin/users/[id]': { eyebrow: 'User', title: 'User' },
  'admin/businesses/index': { eyebrow: 'Businesses', title: 'Businesses' },
  'admin/businesses/[id]': { eyebrow: 'Business', title: 'Business' },
  'admin/industries/index': { eyebrow: 'Configuration', title: 'Business categories and types' },
  'admin/industries/new': { eyebrow: 'Configuration', title: 'New business type' },
  'admin/industries/[code]': { eyebrow: 'Business type', title: 'Business type' },
  'admin/categories/new': { eyebrow: 'Configuration', title: 'New business category' },
  'admin/categories/[code]': { eyebrow: 'Configuration', title: 'Business category' },
  'admin/kpis/new': { eyebrow: 'Configuration', title: 'New KPI' },
  'admin/activity-groups': { eyebrow: 'Configuration', title: 'Activity groups' },
  'admin/activity-types/[id]': { eyebrow: 'Activity type', title: 'Form fields' },
  'admin/finance-categories/index': { eyebrow: 'Configuration', title: 'Sales and expense categories' },
  'admin/finance-categories/new': { eyebrow: 'Sales and expense categories', title: 'New category' },
  'admin/finance-categories/[code]': { eyebrow: 'Sales and expense categories', title: 'Category' },
  'admin/content/index': { eyebrow: 'Learning', title: 'Learning content' },
  'admin/content/new': { eyebrow: 'Learning', title: 'New content' },
  'admin/content/[id]/index': { eyebrow: 'Learning content', title: 'Learning content' },
  'admin/content/[id]/edit': { eyebrow: 'Learning', title: 'Edit content' },
  'admin/roles': { eyebrow: 'Governance', title: 'Roles and permissions' },
  'admin/staff/[id]': { eyebrow: 'Roles and permissions', title: 'Staff permissions' },
  'admin/business-members/[businessId]/[userId]': { eyebrow: 'Business', title: 'Member permissions' },
  'admin/deletions': { eyebrow: 'Governance', title: 'Deletion requests' },
  'admin/monitoring': { eyebrow: 'Governance', title: 'Monitoring' },
  'admin/audit': { eyebrow: 'Governance', title: 'Audit log' },
  'admin/ai': { eyebrow: 'Governance', title: 'AI usage' },
};

export const platformHeading = (routeName: string, title: string): PageTitle => PLATFORM_HEADINGS[routeName] ?? { eyebrow: 'Verida platform', title };

// The website's pages other than the tabs, as the web design draws them: the top bar says where the
// page sits, and the page names itself in its card, so there is no large title under the bar.
export function webPageHeader(section: (routeName: string) => string) {
  return function WebPageHeader({ options, route }: HeaderProps) {
    return <PageHeader title={options.title ?? route.name} kicker={section(route.name)} showTitle={false} trailing={<SignedIn />} />;
  };
}

// Gives each such page its section and title, for the card's heading.
export function webPageLayout(heading: (routeName: string, title: string) => PageTitle) {
  return function WebPageLayout({ children, route, options }: { children: ReactElement; route: { name: string }; options: { title?: string } }) {
    // The tabs keep their own large titles.
    if (route.name.startsWith('(')) return children;
    return <PageTitleProvider value={heading(route.name, options.title ?? route.name)}>{children}</PageTitleProvider>;
  };
}

const SECTION_LABELS: Record<string, string> = {
  overview: 'Overview',
  records: 'Records',
  insights: 'Insights',
  plan: 'Plan',
  learn: 'Learn',
  ask: 'Ask Verida',
  business: 'My business',
  account: 'My account',
  notifications: 'Notifications',
};

// The sidebar entry a workspace page belongs to, by name, for the top bar.
export const workspaceSection = (routeName: string) => SECTION_LABELS[WORKSPACE_SECTIONS[routeName.split('/')[0] ?? ''] ?? ''] ?? '';
// The web design's own wording for a page's card, where it differs from the app's header. A record's
// page names itself after the record, so its entry is the kind of record shown above that name.
const WORKSPACE_HEADINGS: Record<string, Partial<PageTitle>> = {
  'sales/new': { eyebrow: 'Records', title: 'Record a sale' },
  'sales/[id]/edit': { eyebrow: 'Records' },
  'expenses/new': { eyebrow: 'Records', title: 'Record an expense' },
  'expenses/[id]/edit': { eyebrow: 'Records' },
  'payments/new': { eyebrow: 'Payments' },
  'payments/methods': { eyebrow: 'Payments' },
  'products/index': { eyebrow: 'My business' },
  'products/new': { eyebrow: 'Products and services', title: 'Add to catalogue' },
  'products/[id]/index': { title: 'Product' },
  'products/[id]/edit': { eyebrow: 'Products and services' },
  'activities/new': { eyebrow: 'Records', title: 'Record an activity' },
  'activities/settings': { eyebrow: 'Records · Activity' },
  'flocks/index': { eyebrow: 'Operations', title: 'Flocks' },
  'flocks/new': { eyebrow: 'Operations', title: 'Register flock' },
  'flocks/[id]/edit': { eyebrow: 'Operations' },
  'flocks/[id]/index': { title: 'Flock' },
  'goals/new': { title: 'New goal' },
  'tasks/new': { title: 'Add task' },
  'events/new': { title: 'Add to schedule' },
  'series/[id]/edit': { title: 'Edit the series' },
  'reviews/[week]/edit': { eyebrow: 'Weekly review', title: 'Write the review' },
  'learning-preferences': { title: 'My learning preferences' },
  'conversations/index': { title: 'Previous conversations' },
  'account/index': { title: 'Account' },
  'account/security': { title: 'Security' },
  'business/edit': { title: 'Update your business.' },
};

export const workspaceHeading = (routeName: string, title: string): PageTitle => ({ eyebrow: workspaceSection(routeName), title, ...WORKSPACE_HEADINGS[routeName] });

const link = (key: string, label: string, icon: string, href: Href, active: string, badge?: number): ShellNavItem => ({
  key,
  label,
  icon,
  active: key === active,
  onPress: () => router.navigate(href),
  badge,
});

// Which sidebar entry a workspace address belongs to, so a sale's page keeps Records highlighted.
const WORKSPACE_SECTIONS: Record<string, string> = {
  overview: 'overview',
  records: 'records',
  sales: 'records',
  expenses: 'records',
  payments: 'records',
  activities: 'records',
  products: 'records',
  flocks: 'records',
  customers: 'records',
  suppliers: 'records',
  staff: 'records',
  assets: 'records',
  import: 'records',
  insights: 'insights',
  plan: 'plan',
  tasks: 'plan',
  goals: 'plan',
  projects: 'plan',
  events: 'plan',
  series: 'plan',
  reviews: 'plan',
  assist: 'plan',
  suggestions: 'plan',
  'plan-settings': 'plan',
  learn: 'learn',
  lessons: 'learn',
  'learning-preferences': 'learn',
  ask: 'ask',
  conversations: 'ask',
  business: 'business',
  account: 'account',
  notifications: 'notifications',
};

const ROLE_NAMES = { owner: 'Owner', manager: 'Manager', staff: 'Staff', viewer: 'Viewer' } as const;

export function WorkspaceWebShell({ children }: { children: ReactNode }) {
  const { business } = useActiveBusiness();
  const { hasPlatformRole } = usePlatformAccess();
  const unread = useUnreadCount();
  const active = WORKSPACE_SECTIONS[usePathname().split('/')[1] ?? ''] ?? '';

  const sections: ShellNavSection[] = [
    {
      items: [
        link('overview', 'Overview', 'view-dashboard-outline', '/overview', active),
        link('records', 'Records', 'notebook-edit-outline', '/records', active),
        link('insights', 'Insights', 'chart-box-outline', '/insights', active),
        link('plan', 'Plan', 'calendar-check-outline', '/plan', active),
        link('learn', 'Learn', 'school-outline', '/learn', active),
        link('ask', 'Ask Verida', 'creation-outline', '/ask', active),
      ],
    },
    {
      title: 'Settings',
      items: [
        link('business', 'My business', 'domain', '/business', active),
        link('account', 'My account', 'account-circle-outline', '/account', active),
        link('notifications', 'Notifications', 'bell-outline', '/notifications', active, unread),
        ...(hasPlatformRole ? [link('platform', 'Verida platform', 'shield-account-outline', '/platform', active)] : []),
      ],
    },
  ];

  return (
    <WebShell heading={business.name} caption={`${ROLE_NAMES[business.myRole]} · Switch business`} onHeadingPress={() => router.navigate('/business')} sections={sections}>
      {children}
    </WebShell>
  );
}

const PLATFORM_NAV: [string, string][] = [
  ['review', 'Lesson review'],
  ['users', 'Users'],
  ['businesses', 'Businesses'],
  ['industries', 'Business types'],
  ['finance-categories', 'Finance categories'],
  ['activity-groups', 'Activity setup'],
  ['content', 'Learning content'],
  ['roles', 'Roles'],
  ['ai', 'AI usage'],
  ['audit', 'Audit log'],
  ['deletions', 'Deletions'],
  ['monitoring', 'Monitoring'],
];

export function PlatformWebShell({ children }: { children: ReactNode }) {
  const { can } = usePlatformAccess();
  const { status } = useBusinessContext();
  const pathname = usePathname();
  const entries = platformEntries(can);
  // The longest matching address wins, so /admin/users/123 highlights Users.
  const match = entries.filter((entry) => pathname.startsWith(String(entry.href))).sort((a, b) => String(b.href).length - String(a.href).length)[0];
  const active = pathname === '/platform' ? 'home' : (match?.key ?? '');

  // The design's shorter names and order for the sidebar.
  const byKey = new Map(entries.map((entry) => [entry.key, entry]));
  const items = PLATFORM_NAV.filter(([key]) => byKey.has(key)).map(([key, label]) => {
    const entry = byKey.get(key)!;
    return link(entry.key, label, entry.icon, entry.href, active);
  });
  const sections: ShellNavSection[] = [{ items: [link('home', 'Platform hub', 'view-dashboard-outline', '/platform', active), ...items] }];
  const foot = status === 'ready' ? link('workspace', 'Open my business workspace', 'arrow-left', '/overview', active) : null;

  return (
    <WebShell heading="Verida platform" brandCaption="Verida team" foot={foot} sections={sections}>
      {children}
    </WebShell>
  );
}
