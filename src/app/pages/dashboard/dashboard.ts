
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';

import {
  DegreeProgress,
  DegreeCourse,
  DegreeProgressService
} from '../../services/degree-progress';

@Component({
  selector: 'app-dashboard',
  imports: [],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private degreeService = inject(DegreeProgressService);
  private cdr = inject(ChangeDetectorRef);
  private http = inject(HttpClient);

  progress: DegreeProgress | null = null;

  studentID: number = 0;
  updatingCourse = false;

  completedCourses: {
    courseCode: string;
    title: string;
  }[] = [];

  incompleteCourses: DegreeCourse[] = [];

  loading = true;
  coursesLoading = true;
  errorMessage = '';
  coursesErrorMessage = '';

  ngOnInit(): void {
    this.http.get<{ userID: number }>('/api/v1/auth/me')
      .subscribe({
        next: (user) => {
    this.studentID = user.userID;
    this.loadDegreeProgress(user.userID);
    this.loadCourses(user.userID);
    },
        error: (error) => {
          console.error('Student authentication error:', error);

          this.errorMessage =
            'Unable to load student information. Please log in again.';

          this.loading = false;
          this.coursesLoading = false;
          this.cdr.detectChanges();
        }
      });
  }

  private loadDegreeProgress(studentID: number): void {
    this.degreeService.getDegreeProgress(studentID)
      .subscribe({
        next: (data) => {
          this.progress = data;
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (error) => {
          console.error('Degree progress error:', error);

          this.errorMessage =
            error.error?.Message ||
            'Unable to load degree progress. Please try again.';

          this.loading = false;
          this.cdr.detectChanges();
        }
      });
  }

  private loadCourses(studentID: number): void {
    forkJoin({
      completed: this.degreeService.getCompletedCourses(studentID),
      incomplete: this.degreeService.getIncompleteCourses(studentID),
      catalog: this.degreeService.getAllCourses()
    }).subscribe({
      next: ({ completed, incomplete, catalog }) => {

        this.completedCourses = completed.completedCourses.map(code => {
          const course = catalog.find(item =>
            this.normalizeCode(item.courseCode) ===
            this.normalizeCode(code)
          );

          return {
            courseCode: code,
            title: course?.title ?? 'Course title unavailable'
          };
        });

        this.incompleteCourses = incomplete.incompleteCourses;

        this.coursesLoading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading courses:', error);

        this.coursesErrorMessage =
          'Unable to load completed or incomplete courses.';

        this.coursesLoading = false;
        this.cdr.detectChanges();
      }
    });
  }
  markCourseCompleted(courseCode: string): void {
  if (!this.studentID || this.updatingCourse) {
    return;
  }

  this.updatingCourse = true;
  this.coursesErrorMessage = '';

  this.degreeService
    .markCourseCompleted(this.studentID, courseCode)
    .subscribe({
      next: (data) => {
        this.progress = data;
        this.coursesLoading = true;
        this.loadCourses(this.studentID);
        this.updatingCourse = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Course completion error:', error);

        this.coursesErrorMessage =
          'Unable to mark course as completed.';

        this.updatingCourse = false;
        this.cdr.detectChanges();
      }
    });
}
  markCourseIncomplete(courseCode: string): void {
  if (!this.studentID || this.updatingCourse) {
    return;
  }

  this.updatingCourse = true;
  this.coursesErrorMessage = '';

  this.degreeService
    .markCourseIncomplete(this.studentID, courseCode)
    .subscribe({
      next: (data) => {
        this.progress = data;
        this.coursesLoading = true;
        this.loadCourses(this.studentID);
        this.updatingCourse = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Course update error:', error);

        this.coursesErrorMessage =
          'Unable to mark course as incomplete.';

        this.updatingCourse = false;
        this.cdr.detectChanges();
      }
    });
}
  private normalizeCode(code: string): string {
    return code.replace(/\s+/g, '').toUpperCase();
  }

  get completionPercentage(): number {
    if (!this.progress?.totalCreditsRequired) {
      return 0;
    }

    return Math.min(100, Math.round(
      (this.progress.totalCreditsCompleted /
        this.progress.totalCreditsRequired) * 100
    ));
  }

  get remainingCredits(): number {
    if (!this.progress) {
      return 0;
    }

    return Math.max(
      0,
      this.progress.totalCreditsRequired -
      this.progress.totalCreditsCompleted
    );
  }
}
