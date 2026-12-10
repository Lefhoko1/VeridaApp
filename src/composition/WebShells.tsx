import { router, usePathname, type Href } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';

import { PageHeader, PageTitleProvider, TopBarUser, WebShell, type PageTitle, type ShellNavItem, type ShellNavSection } from '@/design-system';
import { useAccountAccess } from '@/modules/account';
import { usePlatformAccess } from '@/modules/administration';
import { useActiveBusiness, useBusinessContext } from '@/modules/business';
import { useUnreadCount } from '@/modules/notifications';

import { goBack } from './navigation';
import { platformEntries } from './platformEntries';

// The website's desktop layout for wide windows. The routes choose it with useWideLayout, so the
// app and the website on a phone keep their tabs and headers.

type HeaderProps = { options: { title?: string }; route: { name: string }; back?: unknown };

// The page title on the website, used as a navigator's header in place of the coloured app header.
export function webHeader(kicker?: string) {
  return function WebHeader({ options, route, back }: HeaderProps) {
    return <PageHeader title={options.title ?? route.name} kicker={kicker} onBack={back ? goBack : undefined} trailing={<SignedIn />} />;
  };
}

function SignedIn() {
  const account = useAccountAccess();
  return <TopBarUser name={account.displayName} onSignOut={account.signOut} signingOut={account.signingOut} />;
}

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
  import: 'records',
  insights: 'insights',
  plan: 'plan',
  tasks: 'plan',
  goals: 'plan',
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

export function PlatformWebShell({ children }: { children: ReactNode }) {
  const { can } = usePlatformAccess();
  const { status } = useBusinessContext();
  const pathname = usePathname();
  const entries = platformEntries(can);
  // The longest matching address wins, so /admin/users/123 highlights Users.
  const match = entries.filter((entry) => pathname.startsWith(String(entry.href))).sort((a, b) => String(b.href).length - String(a.href).length)[0];
  const active = pathname === '/platform' ? 'home' : (match?.key ?? '');

  const sections: ShellNavSection[] = [
    {
      items: [link('home', 'Overview', 'view-dashboard-outline', '/platform', active), ...entries.map((entry) => link(entry.key, entry.title, entry.icon, entry.href, active))],
    },
  ];
  if (status === 'ready') {
    sections.push({ title: 'My business', items: [link('workspace', 'Open my business', 'arrow-left', '/overview', active)] });
  }

  return (
    <WebShell heading="Verida platform" caption="Staff area" sections={sections}>
      {children}
    </WebShell>
  );
}
