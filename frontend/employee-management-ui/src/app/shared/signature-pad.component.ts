import { AfterViewInit, Component, ElementRef, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

/** Canvas signature capture (mouse, touch and pen). Emits a PNG blob when the user confirms. */
@Component({
  selector: 'app-signature-pad',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <canvas #canvas width="480" height="180" aria-label="Signature drawing area"
            (pointerdown)="start($event)" (pointermove)="move($event)" (pointerup)="end()" (pointerleave)="end()"></canvas>
    <div class="actions">
      <button mat-stroked-button type="button" (click)="clear()"><mat-icon>backspace</mat-icon> Clear</button>
      <button mat-flat-button color="primary" type="button" [disabled]="!hasInk()" (click)="save()"><mat-icon>check</mat-icon> Use this signature</button>
    </div>`,
  styles: `
    canvas { width: 100%; max-width: 480px; aspect-ratio: 8 / 3; border: 1.5px dashed #c7d2fe; border-radius: 12px; background: #fcfcff; touch-action: none; cursor: crosshair; display: block; }
    .actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }`
})
export class SignaturePadComponent implements AfterViewInit {
  readonly signed = output<Blob>();
  readonly hasInk = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private drawing = false;
  private ctx!: CanvasRenderingContext2D;

  ngAfterViewInit(): void {
    this.ctx = this.canvas().nativeElement.getContext('2d')!;
    this.ctx.lineWidth = 2.5;
    this.ctx.lineCap = 'round';
    this.ctx.strokeStyle = '#111';
  }

  start(e: PointerEvent): void {
    this.drawing = true;
    this.canvas().nativeElement.setPointerCapture(e.pointerId);
    const { x, y } = this.point(e);
    this.ctx.beginPath();
    this.ctx.moveTo(x, y);
  }

  move(e: PointerEvent): void {
    if (!this.drawing) return;
    const { x, y } = this.point(e);
    this.ctx.lineTo(x, y);
    this.ctx.stroke();
    this.hasInk.set(true);
  }

  end(): void { this.drawing = false; }

  clear(): void {
    const c = this.canvas().nativeElement;
    this.ctx.clearRect(0, 0, c.width, c.height);
    this.hasInk.set(false);
  }

  save(): void {
    this.canvas().nativeElement.toBlob(blob => blob && this.signed.emit(blob), 'image/png');
  }

  // Map CSS pixels to canvas pixels (the canvas is scaled by CSS).
  private point(e: PointerEvent) {
    const c = this.canvas().nativeElement;
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  }
}
