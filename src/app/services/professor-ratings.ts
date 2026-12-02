import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { normalizeCourseCode } from './semester-plan';

const names = [
  'Dr. Avery Northbridge', 'Prof. Morgan Valehurst', 'Dr. Riley Ashford',
  'Prof. Jordan Cedarwick', 'Dr. Cameron Bellgrove', 'Prof. Quinn Westhaven',
  'Dr. Taylor Stonebrook', 'Prof. Casey Fairbourne'
];
const sample = [4.8, 4.2, 4.6, 3.9, 4.9, 4.3, 4.5, 4.1];
export function demoInstructors(code: string) {
  const hash = [...normalizeCourseCode(code)].reduce((sum, char) =>
    (sum * 31 + char.charCodeAt(0)) >>> 0, 0);
  const first = hash % names.length;
  const second = (first + 1 + ((hash >>> 8) % (names.length - 1))) % names.length;
  return [first, second].map(id => ({ id, name: names[id], rating: sample[id].toFixed(1) }));
}
export interface RatingResult {
  averages: { professorId: number; average: number; count: number }[];
  own: { professorId: number; rating: number }[];
}
@Injectable({ providedIn: 'root' })
export class ProfessorRatingsService {
  private http = inject(HttpClient);
  private url(code: string) { return '/api/professor-ratings/' + encodeURIComponent(normalizeCourseCode(code)); }
  get(code: string) { return this.http.get<RatingResult>(this.url(code)); }
  save(code: string, professorId: number, rating: number) {
    return this.http.put<RatingResult>(this.url(code), { professorId, rating });
  }
}
