export type Permission =
  | 'modules:view_all'
  | 'learners:manage'
  | 'instructors:manage'
  | 'courses:manage'
  | 'bookings:manage'
  | 'vehicles:manage'
  | 'payments:manage'
  | 'licences:manage'
  | 'users:manage'
  | 'roles:assign'
  | 'users:toggle_status'
  | 'settings:access';
