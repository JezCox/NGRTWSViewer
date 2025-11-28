import '../../../test-setup';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionPane } from './subscription-pane.component';
import { WebSocketService } from '../../services/web-socket.service';
import { of } from 'rxjs';

describe('SubscriptionPane', () => {
  let component: SubscriptionPane;
  let fixture: ComponentFixture<SubscriptionPane>;
  let mockWebSocketService: any;

  beforeEach(async () => {
    mockWebSocketService = {
      messages$: of([]),
      subscribe: vi.fn().mockReturnValue(1),
      closeStream: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [SubscriptionPane],
      providers: [
        { provide: WebSocketService, useValue: mockWebSocketService }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SubscriptionPane);
    component = fixture.componentInstance;
    // Set inputs
    component.symbol = 'TEST';
    component.provider = 'TEST_PROV';
    component.subscriptionType = 6;
    
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
