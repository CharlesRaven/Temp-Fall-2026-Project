import { groupPlannedCourses, normalizeCourseCode } from './semester-plan';

describe('Semester plan grouping', () => {
	it('groups courses by term and year and sums planned credits', () => {
		const groups = groupPlannedCourses([
			{ code: 'A', name: 'A', creditHours: 3, term: 'Fall', year: 2027 },
			{ code: 'B', name: 'B', creditHours: 4, term: 'Spring', year: 2027 },
			{ code: 'C', name: 'C', creditHours: 3, term: 'Spring', year: 2027 },
			{ code: 'D', name: 'D', creditHours: 2, term: 'Spring', year: 2028 }
		]);
		expect(groups.map(group => group.label)).toEqual(['Spring 2027', 'Fall 2027', 'Spring 2028']);
		expect(groups.map(group => group.credits)).toEqual([7, 3, 2]);
	});

	it('normalizes course codes for comparison', () => {
		expect(normalizeCourseCode('cop 1000c')).toBe('COP1000C');
	});
});
