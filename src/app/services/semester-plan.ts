import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface PlannedCourse {
	code: string;
	name: string;
	creditHours: number;
	term: string;
	year: number;
}

export interface PlannedTerm {
	label: string;
	courses: PlannedCourse[];
	credits: number;
}

export function normalizeCourseCode(code: string): string {
	return code.replace(/\s+/g, '').toUpperCase();
}

export function groupPlannedCourses(courses: PlannedCourse[]): PlannedTerm[] {
	const groups = new Map<string, PlannedTerm>();
	for (const course of courses) {
		const label = `${course.term} ${course.year}`;
		const group = groups.get(label) ?? { label, courses: [], credits: 0 };
		group.courses.push(course);
		group.credits += course.creditHours;
		groups.set(label, group);
	}
	const termOrder = ['Spring', 'Summer', 'Fall'];
	return [...groups.values()].sort((a, b) => {
		const [termA, yearA] = a.label.split(' ');
		const [termB, yearB] = b.label.split(' ');
		return Number(yearA) - Number(yearB) || termOrder.indexOf(termA) - termOrder.indexOf(termB);
	});
}

@Injectable({ providedIn: 'root' })
export class SemesterPlanService {
	private http = inject(HttpClient);

	getPlan(studentID: number) {
		return this.http.get<PlannedCourse[]>(`/api/students/${studentID}/plannedCourses`);
	}

	addCourse(studentID: number, semester: string, code: string) {
		return this.http.post<PlannedCourse[]>(this.courseUrl(studentID, semester, code), {});
	}

	removeCourse(studentID: number, semester: string, code: string) {
		return this.http.delete<PlannedCourse[]>(this.courseUrl(studentID, semester, code));
	}

	private courseUrl(studentID: number, semester: string, code: string): string {
		const [term, year] = semester.split(' ');
		return `/api/students/${studentID}/plannedCourses/${term}/${year}/${encodeURIComponent(normalizeCourseCode(code))}`;
	}
}
