import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AuditLog, Attendance, AttendanceQuery, Dashboard, EmployeeDetails, EmployeeForm, EmployeeListItem, EmployeeProfile,
  EmployeeQuery, MyWeek, Paged, TodayAttendance, WeeklySummary
} from './models';

function params(obj: object): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
  return p;
}

/** Thin typed wrapper over the REST API. All business rules stay on the server. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Employees (admin)
  employees(q: EmployeeQuery): Observable<Paged<EmployeeListItem>> { return this.http.get<Paged<EmployeeListItem>>('/api/employees', { params: params(q) }); }
  employee(id: string) { return this.http.get<EmployeeDetails>(`/api/employees/${id}`); }
  createEmployee(body: EmployeeForm) { return this.http.post<EmployeeDetails>('/api/employees', body); }
  updateEmployee(id: string, body: EmployeeForm) { return this.http.put<EmployeeDetails>(`/api/employees/${id}`, body); }
  deleteEmployee(id: string) { return this.http.delete<void>(`/api/employees/${id}`); }
  setStatus(id: string, isActive: boolean) { return this.http.patch<void>(`/api/employees/${id}/status`, { isActive }); }
  resetPassword(id: string, newPassword: string) { return this.http.post<void>(`/api/employees/${id}/reset-password`, { newPassword }); }
  uploadEmployeeSignature(id: string, file: Blob, name: string) { return this.http.post<void>(`/api/employees/${id}/signature`, form(file, name)); }
  employeeSignature(id: string) { return this.http.get(`/api/employees/${id}/signature`, { responseType: 'blob' }); }

  // Self-service
  profile() { return this.http.get<EmployeeProfile>('/api/me/profile'); }
  myWeek(weekOf?: string): Observable<MyWeek> { return this.http.get<MyWeek>('/api/me/attendance', { params: params({ weekOf }) }); }
  uploadMySignature(file: Blob, name: string) { return this.http.post<void>('/api/me/signature', form(file, name)); }
  mySignature() { return this.http.get('/api/me/signature', { responseType: 'blob' }); }
  changePassword(currentPassword: string, newPassword: string) { return this.http.post<void>('/api/auth/change-password', { currentPassword, newPassword }); }

  // Attendance
  today() { return this.http.get<TodayAttendance>('/api/attendance/today'); }
  checkIn() { return this.http.post<Attendance>('/api/attendance/check-in', {}); }
  checkOut() { return this.http.post<Attendance>('/api/attendance/check-out', {}); }
  history(q: AttendanceQuery): Observable<Paged<Attendance>> { return this.http.get<Paged<Attendance>>('/api/attendance/history', { params: params(q) }); }
  weeklySummary(weekOf?: string, employeeId?: string) { return this.http.get<WeeklySummary>('/api/attendance/weekly-summary', { params: params({ weekOf, employeeId }) }); }
  exportAttendance(q: Omit<AttendanceQuery, 'page' | 'pageSize'>) { return this.http.get('/api/attendance/export', { params: params(q), responseType: 'blob' }); }

  // Admin
  dashboard() { return this.http.get<Dashboard>('/api/dashboard'); }
  auditLogs(page: number, pageSize: number, entityName?: string): Observable<Paged<AuditLog>> {
    return this.http.get<Paged<AuditLog>>('/api/audit-logs', { params: params({ page, pageSize, entityName }) });
  }
}

function form(file: Blob, name: string): FormData {
  const data = new FormData();
  data.append('file', file, name);
  return data;
}
