
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DegreeProgress {
  studentID: number;
  degreeName: string;
  totalCreditsRequired: number;
  totalCreditsCompleted: number;
  GPA: number | null;
  Status: string;
}

export interface DegreeCourse {
  courseCode: string;
  title: string;
  creditHours: number;
}

export interface CompletedCoursesResponse {
  studentID: number;
  completedCourses: string[];
}

export interface IncompleteCoursesResponse {
  studentID: number;
  incompleteCourses: DegreeCourse[];
}

@Injectable({
  providedIn: 'root'
})
export class DegreeProgressService {
  private http = inject(HttpClient);
  private apiUrl = '/api/students';

  getDegreeProgress(studentID: number): Observable<DegreeProgress> {
    return this.http.get<DegreeProgress>(
      `${this.apiUrl}/${studentID}/degreeProgress`
    );
  }

  getCompletedCourses(studentID: number): Observable<CompletedCoursesResponse> {
    return this.http.get<CompletedCoursesResponse>(
      `${this.apiUrl}/${studentID}/completedCourses`
    );
  }

  getIncompleteCourses(studentID: number): Observable<IncompleteCoursesResponse> {
    return this.http.get<IncompleteCoursesResponse>(
      `${this.apiUrl}/${studentID}/incompleteCourses`
    );
  }

  getAllCourses(): Observable<DegreeCourse[]> {
    return this.http.get<DegreeCourse[]>('/api/courses');
  }

  // Mark a course as completed
  markCourseCompleted(
    studentID: number,
    courseCode: string
  ): Observable<DegreeProgress> {
    return this.http.post<DegreeProgress>(
      `${this.apiUrl}/${studentID}/completedCourses/${encodeURIComponent(courseCode)}`,
      {}
    );
  }
  // Mark a course as incomplete
markCourseIncomplete(
  studentID: number,
  courseCode: string
): Observable<DegreeProgress> {
  return this.http.delete<DegreeProgress>(
    `${this.apiUrl}/${studentID}/completedCourses/${encodeURIComponent(courseCode)}`
  );
}
}
