import { Pipe, PipeTransform } from '@angular/core';

/** 510 -> "8h 30m" */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(minutes: number | null | undefined): string {
    if (minutes === null || minutes === undefined) return '—';
    return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
  }
}

/** Renders a UTC instant in the business time zone (not the browser's), e.g. "08:12". */
@Pipe({ name: 'businessTime' })
export class BusinessTimePipe implements PipeTransform {
  transform(utc: string | null | undefined, zone: string, withDate = false): string {
    if (!utc) return '—';
    const opts: Intl.DateTimeFormatOptions = { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false };
    if (withDate) Object.assign(opts, { year: 'numeric', month: 'short', day: '2-digit' });
    return new Intl.DateTimeFormat('en-GB', opts).format(new Date(utc));
  }
}

export const toIsoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "Sara Hassan" -> "SH", used for avatar circles. */
@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(name: string | null | undefined): string {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return '?';
    const letters = words.length === 1 ? words[0][0] : words[0][0] + words[words.length - 1][0];
    return letters.toUpperCase();
  }
}
