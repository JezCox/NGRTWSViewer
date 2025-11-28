import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { WebSocketService, MMT_TYPES } from '../../services/web-socket.service';
import { Subscription } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { CommonModule, KeyValue } from '@angular/common';

@Component({
  selector: 'app-subscription-pane',
  standalone: true,
  imports: [MatCardModule, CommonModule, MatButtonModule, MatIconModule],
  templateUrl: './subscription-pane.component.html',
  styleUrl: './subscription-pane.component.scss',
})
export class SubscriptionPane implements OnInit, OnDestroy {
  @Input() symbol!: string;
  @Input() provider!: string;
  @Input() subscriptionType!: any;
  @Output() close = new EventEmitter<void>();

  fields: { [key: string]: any } = {};
  flashingFields: { [key: string]: boolean } = {};
  error: string | null = null;
  private sub: Subscription | null = null;
  private streamId: number | null = null;
  private flashTimeouts: { [key: string]: any } = {};

  constructor(private wsService: WebSocketService, private cdr: ChangeDetectorRef) {}

  // Comparator to disable sorting (preserve insertion order)
  unsorted = (a: KeyValue<string, any>, b: KeyValue<string, any>): number => {
    return 0;
  }

  get typeLabel(): string {
    if (typeof this.subscriptionType === 'number') {
      return MMT_TYPES[this.subscriptionType] || String(this.subscriptionType);
    }
    return this.subscriptionType;
  }

  ngOnInit() {
    this.streamId = this.wsService.subscribe(this.symbol, this.provider, this.subscriptionType);
    
    this.sub = this.wsService.messages$.subscribe(msg => {
      // Filter by Stream ID
      if (msg.ID === this.streamId) {
        // Handle Refresh or Update
        if (msg.Type === 'Refresh') {
          if (msg.Fields) {
            if (msg.ClearCache) {
               this.fields = {};
            }
            this.fields = { ...this.fields, ...msg.Fields };
            this.cdr.detectChanges();
          }
        } else if (msg.Type === 'Update') {
          if (msg.Fields) {
            // Update merges into current state
            this.fields = { ...this.fields, ...msg.Fields };
            this.triggerFlash(Object.keys(msg.Fields));
            this.cdr.detectChanges();
          }
        } else if (msg.Type === 'Status') {
          if (msg.State && (msg.State.Stream === 'Closed' || msg.State.Stream === 'ClosedRecover')) {
            this.error = msg.State.Text || `Stream ${msg.State.Stream}: ${msg.State.Code}`;
            this.cdr.detectChanges();
          }
        }
      }
    });
  }

  triggerFlash(keys: string[]) {
    keys.forEach(key => {
      this.flashingFields[key] = true;
      
      if (this.flashTimeouts[key]) {
        clearTimeout(this.flashTimeouts[key]);
      }

      this.flashTimeouts[key] = setTimeout(() => {
        this.flashingFields[key] = false;
        this.cdr.detectChanges();
        delete this.flashTimeouts[key];
      }, 500);
    });
  }

  onClose() {
    if (this.streamId !== null) {
      this.wsService.closeStream(this.streamId, this.subscriptionType);
    }
    this.close.emit();
  }

  ngOnDestroy() {
    if (this.sub) {
      this.sub.unsubscribe();
    }
    // We don't automatically close the stream on destroy because the parent might be moving it,
    // but in this app, destroying the component means closing the subscription.
    // However, we handle the close message explicitly in onClose.
    // If the component is destroyed by other means (e.g. app close), we might want to ensure cleanup,
    // but for now explicit close is fine.
  }
}
