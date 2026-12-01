import { Component, computed, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ResponsiveService } from '../core/responsive.service';

interface NavItem { label: string; icon: string; link: string; }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatToolbarModule, MatListModule, MatIconModule, MatButtonModule],
  template: `
    <mat-sidenav-container class="container">
      <mat-sidenav #nav [mode]="responsive.isMobile() ? 'over' : 'side'" [opened]="!responsive.isMobile()" class="sidenav">
        <div class="brand"><mat-icon>badge</mat-icon> Employee Hub</div>
        <mat-nav-list>
          @for (item of items(); track item.link) {
            <a mat-list-item [routerLink]="item.link" routerLinkActive="active" (click)="closeOnMobile()">
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content>
        <mat-toolbar color="primary">
          @if (responsive.isMobile()) {
            <button mat-icon-button aria-label="Toggle navigation" (click)="nav.toggle()"><mat-icon>menu</mat-icon></button>
          }
          <span class="spacer"></span>
          <span class="who">{{ auth.user()?.fullName }} · {{ auth.user()?.role }}</span>
          <button mat-icon-button aria-label="Sign out" (click)="auth.logout()"><mat-icon>logout</mat-icon></button>
        </mat-toolbar>
        <main class="content"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>`,
  styles: `
    .container { height: 100vh; }
    .sidenav { width: 250px; }
    .brand { display: flex; align-items: center; gap: 8px; padding: 20px 16px; font-weight: 600; font-size: 1.1rem; }
    .active { background: rgba(0, 102, 161, .12); }
    .spacer { flex: 1; }
    .who { font-size: .9rem; margin-right: 4px; }
    .content { padding: 20px; max-width: 1200px; margin: 0 auto; }
    @media (max-width: 600px) { .who { display: none; } .content { padding: 12px; } }`
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly responsive = inject(ResponsiveService);
  private readonly sidenav = viewChild.required<MatSidenav>('nav');

  protected readonly items = computed<NavItem[]>(() => {
    const mine: NavItem[] = [
      { label: 'My attendance', icon: 'schedule', link: '/me/home' },
      { label: 'History', icon: 'history', link: '/me/history' },
      { label: 'My profile', icon: 'person', link: '/me/profile' }
    ];
    return this.auth.isAdmin()
      ? [
          { label: 'Dashboard', icon: 'dashboard', link: '/admin/dashboard' },
          { label: 'Employees', icon: 'groups', link: '/admin/employees' },
          { label: 'Attendance', icon: 'event_available', link: '/admin/attendance' },
          { label: 'Audit log', icon: 'fact_check', link: '/admin/audit' },
          ...mine
        ]
      : mine;
  });

  protected closeOnMobile(): void {
    if (this.responsive.isMobile()) this.sidenav().close();
  }
}
