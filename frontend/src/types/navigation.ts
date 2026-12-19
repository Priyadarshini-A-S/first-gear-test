import type { LucideIcon } from 'lucide-react';
import type { Permission } from './permissions';

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: Permission;
  children?: NavItem[];
}
