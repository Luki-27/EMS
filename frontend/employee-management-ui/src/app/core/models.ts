export type Role = 'Admin' | 'Employee';

export interface AuthUser { userId: string; employeeId: string | null; email: string; fullName: string; role: Role; }
export interface AuthResponse { accessToken: string; expiresAtUtc: string; user: AuthUser; businessTimeZone: string; }

export interface Paged<T> { items: T[]; page: number; pageSize: number; totalCount: number; }

export interface EmployeeListItem {
  id: string; employeeNumber: string; firstName: string; lastName: string; phoneNumber: string;
  maskedNationalId: string; age: number; isActive: boolean; email: string | null; role: Role | null; hasSignature: boolean;
}
export interface EmployeeDetails {
  id: string; employeeNumber: string; firstName: string; lastName: string; phoneNumber: string; nationalId: string;
  dateOfBirth: string; age: number; isActive: boolean; email: string | null; role: Role | null; hasSignature: boolean;
  createdAtUtc: string; updatedAtUtc: string | null; rowVersion: string;
}
export interface EmployeeProfile {
  id: string; employeeNumber: string; fullName: string; phoneNumber: string; maskedNationalId: string;
  age: number; email: string | null; role: Role | null; hasSignature: boolean;
}
export interface EmployeeForm {
  firstName: string; lastName: string; phoneNumber: string; nationalId: string; dateOfBirth: string;
  email: string; role: Role; password?: string; rowVersion?: string;
}
export interface EmployeeQuery { search?: string; isActive?: boolean | null; sortBy?: string; descending?: boolean; page: number; pageSize: number; }

export interface Attendance {
  id: string; employeeId: string; employeeName: string; attendanceDate: string; checkInAtUtc: string;
  checkOutAtUtc: string | null; workedMinutes: number | null; status: 'Present' | 'Late'; isMissingCheckOut: boolean;
}
export interface AttendanceQuery { from?: string; to?: string; employeeId?: string; status?: string; page: number; pageSize: number; }
export interface TodayAttendance { record: Attendance | null; businessDate: string; serverTime: string; windowStart: string; windowEnd: string; timeZone: string; }
export interface MyWeek { weekStart: string; weekEnd: string; totalMinutes: number; days: Attendance[]; }
export interface WeeklyRow { employeeId: string; employeeName: string; daysAttended: number; lateDays: number; missingCheckOuts: number; totalMinutes: number; }
export interface WeeklySummary { weekStart: string; weekEnd: string; rows: WeeklyRow[]; }
export interface Dashboard { activeEmployees: number; checkedInToday: number; notCheckedIn: number; lateToday: number; recordsThisWeek: number; averageWeeklyHours: number; }
export interface AuditLog { id: string; userId: string | null; action: string; entityName: string; entityId: string | null; oldValues: string | null; newValues: string | null; ipAddress: string | null; createdAtUtc: string; }

/** RFC 9457 problem details as returned by the API. */
export interface Problem { title?: string; detail?: string; status?: number; errors?: Record<string, string[]>; }
