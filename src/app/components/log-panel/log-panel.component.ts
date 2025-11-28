import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener } from '@angular/core';
import { WebSocketService, LogEntry } from '../../services/web-socket.service';
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-log-panel',
  standalone: true,
  imports: [CommonModule, MatListModule, MatTooltipModule, MatButtonModule, MatIconModule],
  templateUrl: './log-panel.component.html',
  styleUrl: './log-panel.component.scss',
})
export class LogPanel implements OnInit, OnDestroy {
  logs: LogEntry[] = [];
  private sub: Subscription | null = null;
  
  hoveredLog: LogEntry | null = null;
  tooltipPosition = { x: 0, y: 0 };
  private hideTimeout: any;

  constructor(private wsService: WebSocketService, private cdr: ChangeDetectorRef) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    if (this.hoveredLog) {
      const target = event.target as HTMLElement;
      const tooltip = document.querySelector('.custom-tooltip');
      // Close if click is outside the tooltip
      if (tooltip && !tooltip.contains(target)) {
        this.hoveredLog = null;
        this.cdr.detectChanges();
      }
    }
  }

  getTooltipText(log: LogEntry): string {
    try {
      return JSON.stringify(log.payload, null, 2);
    } catch (e) {
      return String(log.payload);
    }
  }

  clearLogs() {
    this.logs = [];
    this.cdr.detectChanges();
  }

  onMouseEnter(log: LogEntry, event: MouseEvent) {
    clearTimeout(this.hideTimeout);
    this.hoveredLog = log;
    
    // Simple positioning: 20px below and right of cursor
    // We can improve this to detect screen edges if needed
    const x = event.clientX + 20;
    const y = event.clientY + 20;
    
    // Adjust if going off screen (basic check)
    const winWidth = window.innerWidth;
    const winHeight = window.innerHeight;
    
    this.tooltipPosition = {
      x: x + 600 > winWidth ? winWidth - 620 : x,
      y: y + 400 > winHeight ? winHeight - 420 : y
    };
  }

  onMouseLeave() {
    this.hideTimeout = setTimeout(() => {
      this.hoveredLog = null;
      this.cdr.detectChanges();
    }, 300); // 300ms delay to allow moving into tooltip
  }

  onTooltipMouseEnter() {
    clearTimeout(this.hideTimeout);
  }

  onTooltipMouseLeave() {
    this.hideTimeout = setTimeout(() => {
      this.hoveredLog = null;
      this.cdr.detectChanges();
    }, 300);
  }

  ngOnInit() {
    this.sub = this.wsService.logs$.subscribe(log => {
      // Create a new array reference to ensure change detection picks it up
      this.logs = [log, ...this.logs];
      if (this.logs.length > 100) {
        this.logs = this.logs.slice(0, 100);
      }
      this.cdr.detectChanges(); // Force change detection
    });
  }

  ngOnDestroy() {
    if (this.sub) {
      this.sub.unsubscribe();
    }
  }
}
