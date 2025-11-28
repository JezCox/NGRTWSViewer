import '../test-setup';
import { TestBed } from '@angular/core/testing';
import { App } from './app.component';
import { WebSocketService } from './services/web-socket.service';
import { of } from 'rxjs';

describe('App', () => {
  let mockWebSocketService: any;

  beforeEach(async () => {
    mockWebSocketService = {
      providers$: of([]),
      logs$: of([]),
      messages$: of([]),
      connect: vi.fn().mockResolvedValue(undefined),
      disconnect: vi.fn(),
      subscribe: vi.fn().mockReturnValue(1),
      closeStream: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: WebSocketService, useValue: mockWebSocketService }
      ]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const titleSpan = compiled.querySelector('mat-toolbar span');
    expect(titleSpan?.textContent).toContain('NGRT WS Viewer');
  });
});
