import {
  IconLayoutDashboard,
  IconSchool,
  IconUsersGroup,
  IconCalendarEvent,
  IconSteeringWheel,
  IconFileAlert,
  IconChecklist,
  IconArchive,
  IconBuildingCommunity,
  IconUserShield,
  IconHome,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';

export interface NavItem {
  key: string;
  label: string;
  /** Mobil pastki menyudagi qisqa nom */
  short?: string;
  path: string;
  icon: Icon;
  /** Mobil pastki menyuda ko'rinadimi (qolganlari «Ko'proq» ichida) */
  tab?: boolean;
}

export const NAV: Record<string, NavItem[]> = {
  superadmin: [
    { key: 'dashboard', label: 'Umumiy hisobot', short: 'Hisobot', path: '/superadmin/dashboard', icon: IconLayoutDashboard, tab: true },
    { key: 'branches', label: 'Filiallar', path: '/superadmin/branches', icon: IconBuildingCommunity, tab: true },
    { key: 'admins', label: 'Adminlar', path: '/superadmin/admins', icon: IconUserShield, tab: true },
    { key: 'reports', label: 'Davomat', path: '/superadmin/reports', icon: IconChecklist, tab: true },
    { key: 'instructors', label: 'Instruktorlar', path: '/superadmin/instructors', icon: IconSteeringWheel },
    { key: 'documents', label: 'Hujjatlar', path: '/superadmin/documents', icon: IconFileAlert },
    { key: 'archive', label: 'Arxiv', path: '/superadmin/archive', icon: IconArchive },
  ],
  admin: [
    { key: 'dashboard', label: 'Bosh sahifa', short: 'Bosh', path: '/admin/dashboard', icon: IconLayoutDashboard, tab: true },
    { key: 'students', label: "O'quvchilar", path: '/admin/students', icon: IconSchool, tab: true },
    { key: 'groups', label: 'Guruhlar', path: '/admin/groups', icon: IconUsersGroup, tab: true },
    { key: 'schedule', label: 'Jadval', path: '/admin/schedule', icon: IconCalendarEvent, tab: true },
    { key: 'instructors', label: 'Amaliyot', path: '/admin/instructors', icon: IconSteeringWheel },
    { key: 'documents', label: 'Hujjatlar', path: '/admin/documents', icon: IconFileAlert },
    { key: 'reports', label: 'Davomat', path: '/admin/reports', icon: IconChecklist },
    { key: 'archive', label: 'Arxiv', path: '/admin/archive', icon: IconArchive },
  ],
  teacher: [
    { key: 'dashboard', label: 'Bosh sahifa', short: 'Bosh', path: '/teacher/dashboard', icon: IconHome, tab: true },
    { key: 'groups', label: 'Mening guruhlarim', short: 'Guruhlar', path: '/teacher/groups', icon: IconUsersGroup, tab: true },
    { key: 'schedule', label: 'Mening jadvalim', short: 'Jadval', path: '/teacher/schedule', icon: IconCalendarEvent, tab: true },
  ],
  instructor: [
    { key: 'dashboard', label: 'Bugun', path: '/instructor/dashboard', icon: IconHome, tab: true },
    { key: 'students', label: "Mening o'quvchilarim", short: "O'quvchilar", path: '/instructor/students', icon: IconUsers, tab: true },
    { key: 'lessons', label: 'Haydash darslari', short: 'Darslar', path: '/instructor/lessons', icon: IconSteeringWheel, tab: true },
  ],
};

export const ROLE_LABEL: Record<string, string> = {
  superadmin: 'Superadmin',
  admin: 'Filial admini',
  teacher: "O'qituvchi",
  instructor: 'Instruktor',
};

export const initials = (name?: string) =>
  (name || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
