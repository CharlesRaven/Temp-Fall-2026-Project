import { FormsModule } from '@angular/forms';
import { ProfessorRatingsService, demoInstructors } from '../../services/professor-ratings';

import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { RouterLink } from '@angular/router';
import { SemesterPlanService, PlannedCourse, groupPlannedCourses, normalizeCourseCode } from '../../services/semester-plan';

import {
  DegreeProgress,
  DegreeProgressService
} from '../../services/degree-progress';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private ratingService = inject(ProfessorRatingsService);
  demoInstructors = demoInstructors;
  ratingCourse = '';
  professorId = -1;
  stars = 5;
  ratingBusy = false;
  ratingMessage = '';

  openRating(code: string): void {
    this.ratingCourse = code;
    this.professorId = -1;
    this.stars = 5;
    this.ratingMessage = '';
    this.ratingBusy = true;
    this.ratingService.get(code).subscribe({
      next: result => {
        this.professorId = result.own[0]?.professorId ?? -1;
        this.stars = result.own[0]?.rating ?? 5;
        this.ratingBusy = false;
        this.cdr.detectChanges();
      },
      error: () => { this.ratingBusy = false; this.ratingMessage = 'Unable to load rating.'; this.cdr.detectChanges(); }
    });
  }

  saveRating(): void {
    if (!this.ratingCourse || this.ratingBusy || this.professorId < 0) return;
    this.ratingBusy = true;
    this.ratingMessage = '';
    this.ratingService.save(this.ratingCourse, this.professorId, this.stars).subscribe({
      next: () => { this.ratingBusy = false; this.ratingMessage = 'Rating saved!'; this.cdr.detectChanges(); },
      error: error => { this.ratingBusy = false; this.ratingMessage = error.error?.Message || 'Unable to save rating.'; this.cdr.detectChanges(); }
    });
  }

  private degreeService = inject(DegreeProgressService);
  private cdr = inject(ChangeDetectorRef);
  private http = inject(HttpClient);

  private planService = inject(SemesterPlanService);
  plannedCourses: PlannedCourse[] = [];
  plansLoading = true;
  plansError = '';
  planActionError = '';
  get plannedTerms() { return groupPlannedCourses(this.plannedCourses); }
  progress: DegreeProgress | null = null;

  studentID: number = 0;
  updatingCourse = false;

  completedCourses: {
    courseCode: string;
    title: string;
  }[] = [];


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
    this.loadPlans(user.userID);
    },
        error: (error) => {
          console.error('Student authentication error:', error);

          this.errorMessage =
            'Unable to load student information. Please log in again.';

          this.loading = false;
          this.coursesLoading = false;
          this.plansLoading = false;
          this.plansError = this.errorMessage;
          this.cdr.detectChanges();
        }
      });
  }

  private loadPlans(studentID: number): void {
    this.plansLoading = true;
    this.plansError = '';
    this.planService.getPlan(studentID).subscribe({
      next: plan => {
        this.plannedCourses = plan;
        this.plansLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.plansError = 'Unable to load planned courses.';
        this.plansLoading = false;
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
      catalog: this.degreeService.getAllCourses()
    }).subscribe({
      next: ({ completed, catalog }) => {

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


        this.coursesLoading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading courses:', error);

        this.coursesErrorMessage =
          'Course information is unavailable. Refresh the dashboard to retry.';

        this.coursesLoading = false;
        this.cdr.detectChanges();
      }
    });
  }
  removePlannedCourse(course: PlannedCourse): void {
    if (!this.studentID || this.updatingCourse || this.plansLoading) return;
    this.updatingCourse = true;
    this.planActionError = '';
    this.planService.removeCourse(this.studentID, `${course.term} ${course.year}`, course.code).subscribe({
      next: plan => {
        this.plannedCourses = plan;
        this.updatingCourse = false;
        this.cdr.detectChanges();
      },
      error: error => {
        this.planActionError = error.error?.Message ?? 'Unable to remove planned course.';
        this.updatingCourse = false;
        this.cdr.detectChanges();
      }
    });
  }

  markCourseCompleted(courseCode: string): void {
  if (!this.studentID || this.updatingCourse || this.coursesLoading || this.loading || this.plansLoading) {
    return;
  }

  this.updatingCourse = true;
  this.planActionError = '';

  this.degreeService
    .markCourseCompleted(this.studentID, courseCode)
    .subscribe({
      next: (data) => {
        this.progress = data;
        this.plannedCourses = this.plannedCourses.filter(c => normalizeCourseCode(c.code) !== normalizeCourseCode(courseCode));
        this.loadPlans(this.studentID);
        this.coursesLoading = true;
        this.loadCourses(this.studentID);
        this.updatingCourse = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Course completion error:', error);

        this.planActionError = error.error?.Message ?? 'Unable to mark course as completed.';

        this.updatingCourse = false;
        this.cdr.detectChanges();
      }
    });
}
  markCourseIncomplete(courseCode: string): void {
  if (this.ratingCourse === courseCode) this.ratingCourse = '';
  if (!this.studentID || this.updatingCourse || this.coursesLoading || this.loading) {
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
