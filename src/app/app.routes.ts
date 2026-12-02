
import { Register } from './pages/register/register';
import { Routes, CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { Dashboard } from './pages/dashboard/dashboard';
import { CourseSearch } from './pages/course-search/course-search';
import { SemesterPlanner } from './pages/semester-planner/semester-planner';
import { Login } from './pages/login/login';

const authGuard: CanActivateFn = () =>
	sessionStorage.getItem('authToken') ? true : inject(Router).createUrlTree(['/login']);

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'dashboard', component: Dashboard, canActivate: [authGuard] },
  { path: 'courses', component: CourseSearch, canActivate: [authGuard] },
  { path: 'planner', component: SemesterPlanner, canActivate: [authGuard] },
  { path: 'login', component: Login },
  { path: 'register', component: Register }
];
