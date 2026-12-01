import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { EmployeeFormComponent } from './employee-form.component';

describe('EmployeeFormComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations()]
  }));

  function passwordInput(id?: string): Element | null {
    const fixture = TestBed.createComponent(EmployeeFormComponent);
    if (id) fixture.componentRef.setInput('id', id); // the router binds inputs after construction
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('input[type="password"]');
  }

  it('asks for an initial password when creating', () => expect(passwordInput()).not.toBeNull());

  it('does not show the initial password field when editing', () => expect(passwordInput('123')).toBeNull());
});
