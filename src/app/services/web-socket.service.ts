import { Injectable } from '@angular/core';
import { Subject, Observable, ReplaySubject } from 'rxjs';

export interface LogEntry {
  timestamp: Date;
  direction: 'sent' | 'received';
  payload: any;
}

export interface ServiceProvider {
  name: string;
  capabilities: number[];
}

export const MMT_TYPES: { [key: number]: string } = {
  1: 'Login',
  4: 'Directory',
  5: 'Dictionary',
  6: 'Market Price',
  7: 'Market by Order',
  8: 'Market by Price',
  9: 'Market Maker',
  10: 'Symbol List',
  11: 'Service Provider Status',
  12: 'History',
  13: 'Headline',
  14: 'Story',
  15: 'Replay Headline',
  16: 'Replay Story',
  17: 'Transaction',
  22: 'Yield Curve',
  27: 'Contribution',
  29: 'Provider Admin',
  30: 'Analytics',
  31: 'Reference',
  33: 'News Text Analytics',
  127: 'System'
};

@Injectable({
  providedIn: 'root',
})
export class WebSocketService {
  private socket: WebSocket | null = null;
  private messageSubject = new Subject<any>();
  private logSubject = new ReplaySubject<LogEntry>(100); // Keep last 100 logs
  private providersSubject = new Subject<ServiceProvider[]>();
  private connectionStatusSubject = new Subject<boolean>();
  private nextStreamId = 2; // ID 1 is reserved for Login

  public messages$ = this.messageSubject.asObservable();
  public logs$ = this.logSubject.asObservable();
  public providers$ = this.providersSubject.asObservable();
  public connectionStatus$ = this.connectionStatusSubject.asObservable();

  constructor() {}

  connect(host: string, port: number, username: string): Promise<void> {
    return new Promise((resolve, reject) => {
      // Based on the provided logs, the server expects the path /WebSocket
      const wsUrl = `ws://${host}:${port}/WebSocket`; 
      console.log(`Attempting to connect to ${wsUrl} with protocol tr_json2`);

      try {
        this.socket = new WebSocket(wsUrl, 'tr_json2');
      } catch (e) {
        console.error('Error creating WebSocket:', e);
        reject(e);
        return;
      }

      this.socket.onopen = () => {
        console.log('WebSocket connection opened');
        // OMM Login Message
        const loginMsg = {
          ID: 1,
          Domain: 'Login',
          Key: {
            Name: username,
            Elements: {
              ApplicationId: '256',
              Position: '127.0.0.1'
            }
          }
        };
        console.log('Sending login message:', loginMsg);
        this.send(loginMsg);
        // We don't resolve here anymore. We wait for the login response.
      };

      this.socket.onmessage = (event) => {
        // console.log('WebSocket message received:', event.data); // Verbose logging
        try {
          const rawData = JSON.parse(event.data);
          // RTDS sends an array of messages
          const messages = Array.isArray(rawData) ? rawData : [rawData];
          
          messages.forEach(msg => {
             this.logSubject.next({ timestamp: new Date(), direction: 'received', payload: msg });
             this.messageSubject.next(msg);
             
             // Check for Login response
             if (msg.Domain === 'Login' && msg.ID === 1) {
                 if (msg.Type === 'Refresh' || msg.Type === 'Status') {
                     if (msg.State && msg.State.Stream === 'Open' && msg.State.Data === 'Ok') {
                         console.log('Login successful');
                         this.requestDirectory();
                         this.connectionStatusSubject.next(true);
                         resolve();
                     } else if (msg.State && (msg.State.Stream === 'Closed' || msg.State.Stream === 'ClosedRecover')) {
                         console.error('Login failed:', msg.State);
                         reject(new Error(`Login failed: ${msg.State.Text}`));
                     } else {
                         // It might be just a refresh with Open/Ok
                         console.log('Login response received:', msg);
                         // If it's open/ok, we can assume success if we haven't resolved yet, 
                         // but usually the first Refresh is the one.
                         if (msg.State && msg.State.Stream === 'Open' && msg.State.Data === 'Ok') {
                            this.requestDirectory();
                            this.connectionStatusSubject.next(true);
                            resolve();
                         }
                     }
                 }
             }

             if (msg.Domain === 'Source') {
                 this.handleDirectoryResponse(msg);
             }

             // Handle Login Ping/Pong if needed (Ping is usually handled by browser, but OMM has its own)
             if (msg.Type === 'Ping') {
               this.send({ Type: 'Pong' });
             }
          });

        } catch (e) {
          console.error('Error parsing message:', e);
          this.logSubject.next({ timestamp: new Date(), direction: 'received', payload: event.data });
        }
      };

      this.socket.onerror = (error) => {
        console.error('WebSocket error event:', error);
        // If the socket is not open yet, reject the promise
        if (this.socket?.readyState !== WebSocket.OPEN) {
            reject(new Error('WebSocket connection failed. Check console for details.'));
        }
      };

      this.socket.onclose = (event) => {
        console.log('WebSocket closed:', event.code, event.reason);
        this.connectionStatusSubject.next(false);
        if (!event.wasClean) {
             // If closed uncleanly during connection
             // reject(new Error(`WebSocket closed with code ${event.code}`));
             // We can't reject a promise twice, but if it's pending it will help.
        }
      };
    });
  }

  requestDirectory() {
    const streamId = this.nextStreamId++;
    const msg = {
      ID: streamId,
      Streaming: true,
      Domain: 'Source',
      Key: {
        Filter: 1
      }
    };
    console.log('Sending directory request:', msg);
    this.send(msg);
  }

  private handleDirectoryResponse(msg: any) {
      if (msg.Map && msg.Map.Entries) {
          const services: ServiceProvider[] = [];
          msg.Map.Entries.forEach((entry: any) => {
              // The structure is Map -> Entries -> [ { Action, Key, FilterList: { Entries: [ { Elements: { Name: ... } } ] } } ]
              // The service name is inside the FilterList -> Entries -> Elements -> Name
              if (entry.FilterList && entry.FilterList.Entries) {
                  entry.FilterList.Entries.forEach((filterEntry: any) => {
                      if (filterEntry.Elements && filterEntry.Elements.Name) {
                          console.log(`Service found: ${filterEntry.Elements.Name}`, filterEntry.Elements);
                          
                          let caps: number[] = [];
                          const rawCaps = filterEntry.Elements.Capabilities;

                          if (Array.isArray(rawCaps)) {
                              caps = rawCaps;
                          } else if (rawCaps && rawCaps.Data) {
                              // Handle OMM Array type structure
                              if (Array.isArray(rawCaps.Data)) {
                                  caps = rawCaps.Data;
                              } else if (rawCaps.Data.Data && Array.isArray(rawCaps.Data.Data)) {
                                  // Nested Data structure (e.g. { Type: 'Array', Data: { Type: 'UInt', Data: [...] } })
                                  caps = rawCaps.Data.Data;
                              }
                          }

                          services.push({
                            name: filterEntry.Elements.Name,
                            capabilities: caps
                          });
                      }
                  });
              }
          });
          if (services.length > 0) {
              console.log('Services found:', services);
              this.providersSubject.next(services);
          }
      }
  }

  send(data: any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      const payload = JSON.stringify(data);
      this.socket.send(payload);
      this.logSubject.next({ timestamp: new Date(), direction: 'sent', payload: data });
    } else {
      console.error('Socket not open');
    }
  }

  subscribe(symbol: string, provider: string, domain: number | string) {
    const streamId = this.nextStreamId++;
    const msg = {
      ID: streamId,
      Streaming: true,
      Domain: domain,
      Key: {
        Name: symbol,
        Service: provider
      }
    };
    this.send(msg);
    return streamId;
  }

  closeStream(streamId: number, domain: number | string) {
    const msg = {
      ID: streamId,
      Streaming: true,
      Type: 'Close',
      Domain: domain
    };
    this.send(msg);
  }

  disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.connectionStatusSubject.next(false);
    // Reset state if needed
    this.nextStreamId = 2;
  }
}
