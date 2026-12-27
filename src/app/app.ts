import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppLogoService } from './shared/services/app-logo';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  // styleUrls: ['./app.scss']
})
export class AppComponent {
  title = 'Fortnite Brasil';

  constructor() { inject(AppLogoService).load(); }
}