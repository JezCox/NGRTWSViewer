import { Component, OnInit, ChangeDetectorRef, NgZone } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { LoginDialog } from './components/login-dialog/login-dialog.component';
import { WebSocketService, ServiceProvider, MMT_TYPES } from './services/web-socket.service';
import { SubscriptionPane } from './components/subscription-pane/subscription-pane.component';
import { LogPanel } from './components/log-panel/log-panel.component';
import { CommonModule } from '@angular/common';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { FormsModule } from '@angular/forms';

interface SubscriptionConfig {
  symbol: string;
  provider: string;
  subscriptionType: number | string;
}

interface SubscriptionTypeOption {
  label: string;
  value: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    FormsModule,
    SubscriptionPane,
    LogPanel
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class App implements OnInit {
  connected = false;
  connectionError: string | null = null;
  subscriptions: SubscriptionConfig[] = [];

  // New subscription form model
  newSymbol = '';
  newProvider = '';
  newType: number | null = null;

  providers: ServiceProvider[] = []; 
  subscriptionTypes: SubscriptionTypeOption[] = [];

  constructor(
    private dialog: MatDialog, 
    private wsService: WebSocketService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone
  ) {}

  ngOnInit() {
    this.openLoginDialog();

    this.wsService.connectionStatus$.subscribe(isConnected => {
      this.ngZone.run(() => {
        if (this.connected && !isConnected) {
           this.connectionError = 'Connection lost. Please reconnect.';
        } else if (isConnected) {
           this.connectionError = null;
        }
        this.connected = isConnected;
        
        if (!isConnected) {
            this.providers = [];
            this.subscriptions = [];
        }
        this.cdr.detectChanges();
      });
    });

    this.wsService.providers$.subscribe(services => {
      this.ngZone.run(() => {
        this.providers = services;
        if (this.providers.length > 0 && !this.newProvider) {
          this.newProvider = this.providers[0].name;
          this.updateSubscriptionTypes();
        }
        this.cdr.detectChanges();
      });
    });
  }

  onProviderChange() {
    this.updateSubscriptionTypes();
  }

  updateSubscriptionTypes() {
    const selectedProvider = this.providers.find(p => p.name === this.newProvider);
    if (selectedProvider) {
      this.subscriptionTypes = selectedProvider.capabilities
        .map(cap => ({
          label: MMT_TYPES[cap] || `Unknown (${cap})`,
          value: cap
        }))
        .sort((a, b) => a.label.localeCompare(b.label));
      
      // Default to Market Price (6) if available
      const marketPrice = this.subscriptionTypes.find(t => t.value === 6);
      if (marketPrice) {
        this.newType = 6;
      } else if (this.subscriptionTypes.length > 0) {
        this.newType = this.subscriptionTypes[0].value;
      } else {
        this.newType = null;
      }
    } else {
      this.subscriptionTypes = [];
      this.newType = null;
    }
  }

  openLoginDialog() {
    const dialogRef = this.dialog.open(LoginDialog, {
      disableClose: true,
      width: '400px'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.connect(result.host, result.port, result.username);
      }
    });
  }

  connect(host: string, port: number, username: string) {
    this.wsService.connect(host, port, username)
      .then(() => {
        console.log('Connection promise resolved');
        // Explicitly set connected state to ensure UI updates, 
        // in case the subscription update was missed or delayed.
        this.ngZone.run(() => {
          this.connected = true;
          this.connectionError = null;
          this.cdr.detectChanges();
        });
      })
      .catch(err => {
        console.error('Connection failed', err);
        this.ngZone.run(() => {
          alert('Connection failed: ' + err);
          this.openLoginDialog();
        });
      });
  }

  addSubscription() {
    if (this.newSymbol && this.newProvider && this.newType !== null) {
      this.subscriptions.push({
        symbol: this.newSymbol,
        provider: this.newProvider,
        subscriptionType: this.newType
      });
      // Reset form
      this.newSymbol = '';
      // Keep provider/type maybe?
    }
  }

  removeSubscription(sub: SubscriptionConfig) {
    const index = this.subscriptions.indexOf(sub);
    if (index > -1) {
      this.subscriptions.splice(index, 1);
    }
  }

  disconnect() {
    // Clear subscriptions (this will trigger ngOnDestroy in panes, but we want to force close)
    // Actually, simply clearing the array removes the components, and their ngOnDestroy
    // will be called. However, we are disconnecting the socket anyway, so individual
    // close messages might not be sent or needed if the socket is closed immediately.
    // But let's clear the list first.
    this.subscriptions = [];
    this.wsService.disconnect();
    // Status update handled by subscription
  }

  reconnect() {
    this.openLoginDialog();
  }
}
