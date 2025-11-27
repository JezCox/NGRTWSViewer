import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubscriptionPane } from './subscription-pane';

describe('SubscriptionPane', () => {
  let component: SubscriptionPane;
  let fixture: ComponentFixture<SubscriptionPane>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubscriptionPane]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SubscriptionPane);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
