import { Component, computed, inject, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { InitialsPipe } from '../core/format';
import { ResponsiveService } from '../core/responsive.service';

interface NavItem { label: string; icon: string; link: string; }
interface NavSection { title: string; items: NavItem[]; }

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatIconModule, MatButtonModule, MatTooltipModule, InitialsPipe],
  template: `
    <mat-sidenav-container class="container">
      <mat-sidenav #nav [mode]="responsive.isMobile() ? 'over' : 'side'" [opened]="!responsive.isMobile()" class="sidenav">
        <div class="brand">
          <span class="logo"><mat-icon>badge</mat-icon></span>
          <span><strong>Employee Hub</strong><small>People &amp; attendance</small></span>
        </div>
        <nav aria-label="Main">
          @for (section of sections(); track section.title) {
            <p class="section">{{ section.title }}</p>
            @for (item of section.items; track item.link) {
              <a class="nav-link" [routerLink]="item.link" routerLinkActive="active" ariaCurrentWhenActive="page" (click)="closeOnMobile()">
                <mat-icon>{{ item.icon }}</mat-icon><span>{{ item.label }}</span>
              </a>
            }
          }
        </nav>
        <div class="account">
          <span class="avatar">{{ auth.user()?.fullName | initials }}</span>
          <span class="who"><strong>{{ auth.user()?.fullName }}</strong><small>{{ auth.user()?.role }}</small></span>
          <button mat-icon-button aria-label="Sign out" matTooltip="Sign out" (click)="auth.logout()"><mat-icon>logout</mat-icon></button>
        </div>
      </mat-sidenav>

      <mat-sidenav-content>
        <header class="topbar">
          @if (responsive.isMobile()) {
            <button mat-icon-button aria-label="Toggle navigation" (click)="nav.toggle()"><mat-icon>menu</mat-icon></button>
            <strong class="topbar-brand">Employee Hub</strong>
          }
          <span class="spacer"></span>
          <span class="date"><mat-icon>calendar_today</mat-icon>{{ today }}</span>
          <span class="avatar" [attr.title]="auth.user()?.fullName">{{ auth.user()?.fullName | initials }}</span>
        </header>
        <main class="content"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>`,
  styles: `
    .container { height: 100vh; height: 100dvh; background: var(--app-bg); }
    .sidenav {
      width: 256px; border: 0; border-radius: 0; background: var(--app-sidebar); color: #cbd5e1;
      --mat-sidenav-container-shape: 0;
    }
    .sidenav ::ng-deep .mat-drawer-inner-container { display: flex; flex-direction: column; padding: 18px 14px 14px; }
    .brand { display: flex; align-items: center; gap: 12px; padding: 2px 6px 18px; }
    .brand strong { display: block; color: #fff; font-size: 1.02rem; }
    .brand small { display: block; color: #94a3b8; font-size: .74rem; }
    .logo { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: linear-gradient(135deg, #6366f1, #4338ca); color: #fff; }
    nav { flex: 1; overflow-y: auto; }
    .section { margin: 16px 10px 6px; font-size: .68rem; font-weight: 600; letter-spacing: .09em; text-transform: uppercase; color: #64748b; }
    .nav-link {
      display: flex; align-items: center; gap: 12px; padding: 10px 12px; margin-bottom: 2px; border-radius: 10px;
      color: #cbd5e1; text-decoration: none; font-size: .9rem; font-weight: 500; transition: background .15s, color .15s;
    }
    .nav-link mat-icon { font-size: 20px; width: 20px; height: 20px; color: #94a3b8; }
    .nav-link:hover { background: rgba(148, 163, 184, .12); color: #fff; }
    .nav-link.active { background: var(--app-primary); color: #fff; box-shadow: 0 6px 16px rgba(79, 70, 229, .35); }
    .nav-link.active mat-icon { color: #fff; }
    .account { display: flex; align-items: center; gap: 10px; padding: 12px 6px 0; border-top: 1px solid rgba(148, 163, 184, .18); }
    .account .avatar { background: #1e293b; color: #c7d2fe; }
    .who { flex: 1; min-width: 0; }
    .who strong { display: block; color: #fff; font-size: .86rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who small { display: block; color: #94a3b8; font-size: .74rem; }
    .account button { color: #cbd5e1; }
    .topbar {
      position: sticky; top: 0; z-index: 10; display: flex; align-items: center; gap: 12px; height: 64px; padding: 0 28px;
      background: rgba(255, 255, 255, .88); backdrop-filter: blur(8px); border-bottom: 1px solid var(--app-border);
    }
    .spacer { flex: 1; }
    .date { display: flex; align-items: center; gap: 8px; color: var(--app-muted); font-size: .86rem; }
    .date mat-icon { font-size: 17px; width: 17px; height: 17px; }
    .content { padding: 28px; max-width: 1240px; margin: 0 auto; }
    @media (max-width: 600px) { .topbar { padding: 0 12px; gap: 6px; } .date { display: none; } .content { padding: 16px 12px 28px; } }`
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  protected readonly responsive = inject(ResponsiveService);
  private readonly sidenav = viewChild.required<MatSidenav>('nav');
  protected readonly today = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  protected readonly sections = computed<NavSection[]>(() => {
    const mine: NavSection = {
      title: 'My workspace',
      items: [
        { label: 'My attendance', icon: 'schedule', link: '/me/home' },
        { label: 'History', icon: 'history', link: '/me/history' },
        { label: 'My profile', icon: 'person', link: '/me/profile' }
      ]
    };
    return this.auth.isAdmin()
      ? [{
          title: 'Management',
          items: [
            { label: 'Dashboard', icon: 'space_dashboard', link: '/admin/dashboard' },
            { label: 'Employees', icon: 'groups', link: '/admin/employees' },
            { label: 'Attendance', icon: 'event_available', link: '/admin/attendance' },
            { label: 'Audit log', icon: 'fact_check', link: '/admin/audit' }
          ]
        }, mine]
      : [mine];
  });

  protected closeOnMobile(): void {
    if (this.responsive.isMobile()) this.sidenav().close();
  }
}
