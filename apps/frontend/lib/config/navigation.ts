import {
  LayoutDashboard,
  GanttChart,
  ListTodo,
  Users,
  Calculator,
  Wrench,
  Droplet,
  TrendingUp,
  CalendarRange,
  DollarSign,
  BarChart3,
  GitBranch,
  GitCompare,
  FolderKanban,
  Building2,
  Tags,
  Layers,
  Database,
  Shield,
  Scale,
  User,
  BookOpen,
  History,
  FileText,
  FileBarChart,
  type LucideIcon,
  Sparkles,
  Activity,
} from 'lucide-react';

export type UserRole = 'owner' | 'admin' | 'member';

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  roles?: UserRole[];
  superAdminOnly?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const navigation: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { title: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    title: 'Scheduling',
    items: [
      { title: 'Gantt Chart', href: '/gantt', icon: GanttChart },
      { title: 'Task Sheet', href: '/tasks', icon: ListTodo },
      { title: 'Tracking', href: '/tracking', icon: BarChart3 },
    { title: 'Daily Target', href: '/tracking/daily', icon: CalendarRange },
      { title: 'Baseline', href: '/baseline', icon: GitBranch },
      { title: 'Baseline Compare', href: '/baseline/compare', icon: GitCompare },
    ],
  },
  {
    title: 'Resources',
    items: [
      { title: 'Resource Sheet', href: '/resources', icon: Users },
      { title: 'Resource Graph', href: '/resources/graph', icon: TrendingUp },
      { title: 'Density Material', href: '/resources/density', icon: Scale },
    ],
  },
  {
    title: 'Cost & Estimation',
    items: [
      { title: 'AHSP', href: '/calculator', icon: Calculator },
      { title: 'Kalkulator Alat', href: '/calculator/alat', icon: Wrench },
      { title: 'Daftar HSD', href: '/hsd', icon: DollarSign },
    ],
  },
  {
    title: 'Reports',
    items: [
      { title: 'S-Curve & Schedule', href: '/scurve', icon: TrendingUp },
      { title: 'RAB', href: '/reports/rab', icon: FileText },
      { title: 'Financial Report', href: '/reports/financial', icon: DollarSign },
      { title: 'Lookahead', href: '/lookahead', icon: CalendarRange },
      { title: 'EVM Dashboard', href: '/evm', icon: BarChart3 },
      { title: 'Simulator Pompa', href: '/reports/pompa', icon: Droplet },
      { title: 'IPMR Report', href: '/reports/ipmr', icon: FileBarChart },
      { title: 'Portfolio Report', href: '/reports/portfolio', icon: Building2, superAdminOnly: true },
      { title: 'Portfolio Resources', href: '/reports/portfolio/resources', icon: Users, superAdminOnly: true },
      { title: 'Liquidity Calendar', href: '/reports/portfolio/liquidity', icon: Droplet, superAdminOnly: true },
    ],
  },
  {
    title: 'Configuration',
    items: [
      { title: 'Design System', href: '/design-system', icon: Sparkles },
      { title: 'System Status', href: process.env.NEXT_PUBLIC_STATUS_PAGE_URL ?? 'https://promanage.betteruptime.com', icon: Activity },
      { title: 'Projects', href: '/settings/projects', icon: FolderKanban },
      { title: 'Profile', href: '/settings/profile', icon: User },
      { title: 'Kategori SDA', href: '/settings/kategori-sda', icon: Tags, superAdminOnly: true },
      { title: 'Faktor Referensi', href: '/settings/faktor-referensi', icon: BookOpen, superAdminOnly: true },
      { title: 'Master AHSP', href: '/settings/master-ahsp', icon: Layers, superAdminOnly: true },
      { title: 'Master HSD', href: '/settings/master-hsd', icon: Database, superAdminOnly: true },
      { title: 'Audit Log AHSP', href: '/settings/audit/ahsp', icon: History, superAdminOnly: true },
      { title: 'Super Admin Console', href: '/settings/super-admin', icon: Shield, superAdminOnly: true },
      { title: 'Organisasi', href: '/settings/organization', icon: Building2, roles: ['owner', 'admin'] },
    ],
  },
];
