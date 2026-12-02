import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet, NavigationEnd } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';

@Component({
	selector: 'app-root',
	imports: [RouterLink, RouterOutlet],
	templateUrl: './app.html',
	styleUrl: './app.css'
})
export class App {
	private router = inject(Router);
	readonly loggedIn = toSignal(this.router.events.pipe(
		filter(event => event instanceof NavigationEnd),
		map(() => !!sessionStorage.getItem('authToken'))
	), { initialValue: !!sessionStorage.getItem('authToken') });

	logout(): void {
		sessionStorage.removeItem('authToken');
		void this.router.navigate(['/login'], { replaceUrl: true });
	}
}
