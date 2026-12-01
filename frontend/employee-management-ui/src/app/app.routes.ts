import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { AuthService } from './core/auth.service';
import { adminGuard, authGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/login/login.component').then(m => m.LoginComponent) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then(m => m.ShellComponent),
    children: [
      {
        path: 'admin',
        canActivate: [adminGuard],
        children: [
          { path: 'dashboard', loadComponent: () => import('./features/admin/dashboard.component').then(m => m.DashboardComponent) },
          { path: 'employees', loadComponent: () => import('./features/admin/employee-list.component').then(m => m.EmployeeListComponent) },
          { path: 'employees/new', loadComponent: () => import('./features/admin/employee-form.component').then(m => m.EmployeeFormComponent) },
          { path: 'employees/:id', loadComponent: () => import('./features/admin/employee-detail.component').then(m => m.EmployeeDetailComponent) },
          { path: 'employees/:id/edit', loadComponent: () => import('./features/admin/employee-form.component').then(m => m.EmployeeFormComponent) },
          { path: 'attendance', loadComponent: () => import('./features/admin/attendance.component').then(m => m.AdminAttendanceComponent) },
          { path: 'audit', loadComponent: () => import('./features/admin/audit-log.component').then(m => m.AuditLogComponent) },
          { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
        ]
      },
      {
        path: 'me',
        children: [
          { path: 'home', loadComponent: () => import('./features/employee/home.component').then(m => m.HomeComponent) },
          { path: 'profile', loadComponent: () => import('./features/employee/profile.component').then(m => m.ProfileComponent) },
          { path: 'history', loadComponent: () => import('./features/employee/history.component').then(m => m.HistoryComponent) },
          { path: '', pathMatch: 'full', redirectTo: 'home' }
        ]
      },
      { path: '', pathMatch: 'full', redirectTo: () => inject(AuthService).homeUrl() }
    ]
  },
  { path: '**', redirectTo: '' }
];
