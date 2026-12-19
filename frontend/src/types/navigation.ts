import type { LucideIcon } from 'lucide-react';
import type { Permission } from './permissions';

export interface NavItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  permission?: Permission;
  /** Short explanation shown as a tooltip and used by the guided walkthrough. */
  description?: string;
  children?: NavItem[];
}
