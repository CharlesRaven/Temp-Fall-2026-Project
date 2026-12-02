
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CoursePrerequisitesService } from '../../services/course-prerequisites';
import { forkJoin, switchMap, of, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { DegreeProgressService } from '../../services/degree-progress';
import { SemesterPlanService, PlannedCourse, groupPlannedCourses, normalizeCourseCode } from '../../services/semester-plan';

interface Course {
  code: string;
  name: string;
  creditHours: number;
}

@Component({
  selector: 'app-semester-planner',
  imports: [],
  templateUrl: './semester-planner.html',
  styleUrl: './semester-planner.css'
})
export class SemesterPlanner implements OnInit {
  completedCourses: string[] = [];
  private prerequisitesService = inject(CoursePrerequisitesService);
  private cdr = inject(ChangeDetectorRef);
  private http = inject(HttpClient);
  private planService = inject(SemesterPlanService);
  private degreeService = inject(DegreeProgressService);
  studentID = 0;
  loading = true;
  saving = false;
  loadError = '';
  allPlannedCourses: PlannedCourse[] = [];
  selectedSemester = 'Spring 2027';
  readonly semesters = Array.from({ length: 5 }, (_, i) => 2027 + i)
    .flatMap(year => ['Spring', 'Summer', 'Fall'].map(term => `${term} ${year}`));

  get semesterOptions(): string[] {
    return [...new Set([...this.semesters, ...this.allPlannedCourses.map(c => `${c.term} ${c.year}`)])]
      .sort((a, b) => Number(a.split(' ')[1]) - Number(b.split(' ')[1]) ||
        ['Spring', 'Summer', 'Fall'].indexOf(a.split(' ')[0]) - ['Spring', 'Summer', 'Fall'].indexOf(b.split(' ')[0]));
  }

  get plannedCourses(): PlannedCourse[] {
    return this.allPlannedCourses.filter(c => `${c.term} ${c.year}` === this.selectedSemester);
  }

  get plannedTerms() { return groupPlannedCourses(this.allPlannedCourses); }
  get plannedCredits(): number { return this.plannedCourses.reduce((sum, c) => sum + c.creditHours, 0); }

  isCompleted(code: string): boolean {
    return this.completedCourses.includes(normalizeCourseCode(code));
  }

  plannedTerm(code: string): string {
    const course = this.allPlannedCourses.find(c => normalizeCourseCode(c.code) === normalizeCourseCode(code));
    return course ? `${course.term} ${course.year}` : '';
  }

  selectSemester(semester: string): void {
    this.selectedSemester = semester;
    this.clearMessages();
  }

  private clearMessages(): void {
    this.saveMessage = '';
    this.validationChecked = false;
    this.validationMessage = '';
  }
  saveMessage = '';
  validationMessage = '';
  validationChecked = false;

  availableCourses: Course[] = [];
  private prerequisiteGroups = new Map<string, string[][]>();

  private termIndex(semester: string): number {
    const [term, year] = semester.split(' ');
    return Number(year) * 3 + ['Spring', 'Summer', 'Fall'].indexOf(term);
  }

  missingPrerequisites(code: string): string[] {
    const groups = this.prerequisiteGroups.get(normalizeCourseCode(code));
    if (!groups) return ['Prerequisite rules unavailable'];
    const eligible = new Set(this.completedCourses);
    for (const planned of this.allPlannedCourses) {
      if (this.termIndex(`${planned.term} ${planned.year}`) < this.termIndex(this.selectedSemester)) {
        eligible.add(normalizeCourseCode(planned.code));
      }
    }
    return groups.filter(group => !group.some(code => eligible.has(normalizeCourseCode(code))))
      .map(group => group.length > 1 ? `(${group.join(' OR ')})` : group[0]);
  }

  canAddCourse(code: string): boolean {
    return !this.loading && !this.saving && !this.loadError && !this.isCompleted(code) &&
      !this.plannedTerm(code) && this.missingPrerequisites(code).length === 0;
  }

  courseButtonLabel(code: string): string {
    if (this.isCompleted(code)) return 'Completed';
    if (this.plannedTerm(code)) return 'Planned: ' + this.plannedTerm(code);
    return this.missingPrerequisites(code).length ? 'Prerequisites Not Met' : 'Add Course';
  }

  readonly courseCategories = [
  {
    name: 'General Education Coursework',
    codes: [
      'AMH2010', 'AMH2020', 'POS2041',
      'ENC1101', 'ENC1101C', 'ENC1102',
      'SPC2017', 'SPC2065', 'SPC2608',
      'STA2023', 'AST1002', 'BSC1005',
      'BSC2010C', 'CHM1020', 'MGF1130',
      'MUL2010', 'PHI2010', 'PHY1020C',
      'PHY2048C', 'PHY2053C', 'THE2000'
    ]
  },
  {
    name: 'Lower Division Coursework – 30 Credits',
    codes: [
      'CGS1100C', 'CIS2321C', 'CNT2001C',
      'CET2600C', 'COP1000C', 'COP2551C',
      'COP2360C', 'COP2800C', 'COP2842C',
      'CTS1120C', 'CTS1131C', 'CTS1133C',
      'CTS2437C', 'CEN2071C'
    ]
  },
  {
    name: 'Upper Division Coursework – 12 Credits',
    codes: [
      'GEB3213', 'ISM3113C',
      'ISM4117C', 'ISM4212C'
    ]
  },
  {
    name: 'Application Development – 27 Credits',
    codes: [
      'COP3330C', 'COP3813C', 'COP4655C',
      'COP4847C', 'CEN3024C', 'CEN3083C',
      'CEN4025C', 'CEN4802C', 'CEN4940'
    ]
  }
];

getCoursesByCategory(codes: string[]): Course[] {
  return this.availableCourses.filter(course =>
    codes.includes(
      course.code.replace(/\s+/g, '').toUpperCase()
    )
  );
}

get otherCourses(): Course[] {
  const assignedCodes = this.courseCategories.flatMap(
    category => category.codes
  );

  return this.availableCourses.filter(course =>
    !assignedCodes.includes(
      course.code.replace(/\s+/g, '').toUpperCase()
    )
  );
}

  ngOnInit(): void {
    this.http.get<{ userID: number }>('/api/v1/auth/me').pipe(
      switchMap(user => {
        this.studentID = user.userID;
        return forkJoin({
          catalog: this.degreeService.getAllCourses(),
          completed: this.degreeService.getCompletedCourses(user.userID),
          plan: this.planService.getPlan(user.userID)
        });
      }),
      switchMap(data => {
        const requests = data.catalog.map(c => this.prerequisitesService.getPrerequisites(normalizeCourseCode(c.courseCode)));
        return (requests.length ? forkJoin(requests) : of([])).pipe(
          map(rules => ({ ...data, rules }))
        );
      })
    ).subscribe({
      next: ({ catalog, completed, plan, rules }) => {
        this.prerequisiteGroups = new Map(rules.map(rule => [normalizeCourseCode(rule.courseID), rule.prerequisiteGroups]));
        this.availableCourses = catalog.map(c => ({ code: c.courseCode, name: c.title, creditHours: c.creditHours }));
        this.completedCourses = completed.completedCourses.map(normalizeCourseCode);
        this.allPlannedCourses = plan;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loadError = 'Unable to load courses or semester plans. Refresh the page to try again.';
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  addCourse(course: Course): void {
    if (!this.canAddCourse(course.code)) return;
    this.clearMessages();
    this.saving = true;
    this.planService.addCourse(this.studentID, this.selectedSemester, course.code).subscribe({
      next: plan => {
        this.allPlannedCourses = plan;
        this.saveMessage = `Course added to ${this.selectedSemester}.`;
        this.saving = false;
        this.cdr.detectChanges();
      },
      error: error => {
        this.saveMessage = error.error?.Message ?? 'Unable to add course. Refresh and try again.';
        this.saving = false;
        this.cdr.detectChanges();
      }
    });
  }

  completeCourse(course: PlannedCourse): void {
    if (this.loading || this.saving || this.loadError || this.isCompleted(course.code)) return;
    this.clearMessages();
    this.saving = true;
    this.degreeService.markCourseCompleted(this.studentID, course.code).subscribe({
      next: () => {
        const code = normalizeCourseCode(course.code);
        this.completedCourses = [...new Set([...this.completedCourses, code])];
        this.allPlannedCourses = this.allPlannedCourses.filter(c => normalizeCourseCode(c.code) !== code);
        this.saveMessage = 'Course marked as completed.';
        this.saving = false;
        this.cdr.detectChanges();
      },
      error: error => {
        this.saveMessage = error.error?.Message ?? 'Unable to complete course. Please try again.';
        this.saving = false;
        this.cdr.detectChanges();
      }
    });
  }

  removeCourse(course: Course): void {
    if (this.loading || this.saving || this.loadError) return;
    this.clearMessages();
    this.saving = true;
    this.planService.removeCourse(this.studentID, this.selectedSemester, course.code).subscribe({
      next: plan => {
        this.allPlannedCourses = plan;
        this.saveMessage = 'Course removed from plan.';
        this.saving = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.saveMessage = 'Unable to remove course. Please try again.';
        this.saving = false;
        this.cdr.detectChanges();
      }
    });
  }

  checkPrerequisites(): void {
    if (this.loading || this.saving || this.loadError) return;
    this.validationChecked = true;
    this.validationMessage = this.plannedCourses.length === 0
      ? 'Please add at least one course before checking prerequisites.'
      : this.plannedCourses.map(course => {
          const missing = this.missingPrerequisites(course.code);
          return missing.length
            ? `${course.code}: Prerequisites Not Met - Missing: ${missing.join(' AND ')}`
            : `${course.code}: Prerequisites Met`;
        }).join('\n');
  }
}
