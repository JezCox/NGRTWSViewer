import '../../../test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LogPanel } from './log-panel.component';
import { WebSocketService } from '../../services/web-socket.service';
import { of } from 'rxjs';

describe('LogPanel', () => {
  let component: LogPanel;
  let fixture: ComponentFixture<LogPanel>;
  let mockWebSocketService: any;

  beforeEach(async () => {
    mockWebSocketService = {
      logs$: of([])
    };

    await TestBed.configureTestingModule({
      imports: [LogPanel],
      providers: [
        { provide: WebSocketService, useValue: mockWebSocketService }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LogPanel);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
