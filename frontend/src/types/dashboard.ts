export interface DashboardStat {
  id: string;
  label: string;
  value: string | number;
  detail: string;
  iconKey:
    | 'learners'
    | 'instructors'
    | 'bookings'
    | 'payments'
    | 'vehicles'
    | 'licences';
}

export interface RecentActivityItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  category: 'learner' | 'booking' | 'payment' | 'vehicle';
}

export interface UpcomingLessonItem {
  id: string;
  time: string;
  learnerName: string;
  instructorName: string;
  vehicleLabel: string;
  lessonType: string;
  status: 'Confirmed' | 'Pending';
}

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  severity: 'warning' | 'info' | 'urgent';
}
