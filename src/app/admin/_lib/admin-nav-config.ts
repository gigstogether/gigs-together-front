import {
  MapPin,
  BookA,
  UserRoundGroup,
  UserRoundShield,
  Languages,
  ListCheck,
  ListClock,
  Gauge,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Route } from 'next';

import { ADMIN_GIGS_ROUTE } from '@/lib/admin-gig-paths';
import { ADMIN_GIG_CANDIDATES_ROUTE } from '@/lib/admin-gig-candidate-paths';

export interface AdminNavItem {
  readonly href: Route;
  readonly label: string;
  readonly description: string;
  readonly isEnabled: boolean;
  readonly icon?: LucideIcon;
}

const ADMIN_DASHBOARD_ROUTE: Route = '/admin';
const ADMIN_TRANSLATIONS_ROUTE: Route = '/admin/translations';
const ADMIN_LOCALES_ROUTE: Route = '/admin/locales';
const ADMIN_LOCATIONS_ROUTE: Route = '/admin/locations';
const ADMIN_COMMUNITIES_ROUTE: Route = '/admin/communities';
const ADMIN_ADMINS_ROUTE: Route = '/admin/admins';

export const adminNavItems: readonly AdminNavItem[] = [
  {
    href: ADMIN_DASHBOARD_ROUTE,
    label: 'Dashboard',
    description: 'Overview and quick links',
    isEnabled: true,
    icon: Gauge,
  },
  {
    href: ADMIN_GIGS_ROUTE,
    label: 'Gigs',
    description: 'Review, edit, and manage gig visibility',
    isEnabled: true,
    icon: ListCheck,
  },
  {
    href: ADMIN_GIG_CANDIDATES_ROUTE,
    label: 'Gig candidates',
    description: 'Review user-submitted gig candidates',
    isEnabled: true,
    icon: ListClock,
  },
  {
    href: ADMIN_LOCATIONS_ROUTE,
    label: 'Locations',
    description: 'Countries and location catalogs',
    isEnabled: true,
    icon: MapPin,
  },
  {
    href: ADMIN_COMMUNITIES_ROUTE,
    label: 'Communities',
    description: 'Manage communities',
    isEnabled: true,
    icon: UserRoundGroup,
  },
  {
    href: ADMIN_TRANSLATIONS_ROUTE,
    label: 'Text content',
    description: 'UI text and Telegram post strings',
    isEnabled: true,
    icon: BookA,
  },
  {
    href: ADMIN_LOCALES_ROUTE,
    label: 'Locales',
    description: 'Active locales and ordering',
    isEnabled: true,
    icon: Languages,
  },
  {
    href: ADMIN_ADMINS_ROUTE,
    label: 'Admins',
    description: 'Moderator access',
    isEnabled: true,
    icon: UserRoundShield,
  },
];
