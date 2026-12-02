
package edu.fscj.cen3024c.student;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;

@Repository
public class StudentProgressRepository {
    private final JdbcTemplate database;

    public StudentProgressRepository(JdbcTemplate database) {
        this.database = database;
    }

    public List<Map<String, Object>> findStudent(int studentID) {
        return database.queryForList("""
            SELECT student.program_id, program.name, program.required_credits
            FROM app_user student
            LEFT JOIN degree_program program ON program.program_id = student.program_id
            WHERE student.user_id = ? AND student.role = 'STUDENT'
            """, studentID);
    }

    public List<Integer> findCompletedCreditHours(int studentID, int programID) {
        return database.queryForList("""
            SELECT course.credit_hours
            FROM student_course_progress progress
            JOIN degree_program_course requirement ON requirement.course_id = progress.course_id
            JOIN course ON course.course_id = progress.course_id
            WHERE progress.user_id = ? AND requirement.program_id = ?
              AND progress.status = 'COMPLETED'
            """, Integer.class, studentID, programID);
    }

    public List<String> findCompletedCourseCodes(int studentID) {
        return database.queryForList("""
            SELECT DISTINCT course.course_code
            FROM student_course_progress progress
            JOIN course ON course.course_id = progress.course_id
            WHERE progress.user_id = ? AND progress.status = 'COMPLETED'
            ORDER BY course.course_code
            """, String.class, studentID);
    }

    public List<Map<String, Object>> findIncompleteCourses(int studentID, int programID) {
        return database.queryForList("""
            SELECT DISTINCT course.course_code AS "courseCode",
                course.title AS "title", course.credit_hours AS "creditHours"
            FROM degree_program_course requirement
            JOIN course ON course.course_id = requirement.course_id
            WHERE requirement.program_id = ? AND NOT EXISTS (
                SELECT 1 FROM student_course_progress progress
                WHERE progress.user_id = ? AND progress.course_id = course.course_id
                  AND progress.status = 'COMPLETED')
            ORDER BY course.course_code
            """, programID, studentID);
    }

    public int markCourseCompleted(int studentID, String courseCode) {
        return database.update("""
            INSERT INTO student_course_progress (user_id, course_id, status, completed_at)
            SELECT ?, course.course_id, 'COMPLETED', CURRENT_DATE
            FROM course
            JOIN degree_program_course requirement ON requirement.course_id = course.course_id
            JOIN app_user student ON student.program_id = requirement.program_id
            WHERE student.user_id = ? AND course.course_code = ?
            ON CONFLICT (user_id, course_id) DO UPDATE SET
                status = 'COMPLETED', completed_at = CURRENT_DATE
            """, studentID, studentID, courseCode);
    }

    public int markCourseIncomplete(int studentID, String courseCode) {
        return database.update("""
            DELETE FROM student_course_progress progress USING course
            WHERE progress.course_id = course.course_id AND progress.user_id = ?
              AND progress.status = 'COMPLETED' AND course.course_code = ?
            """, studentID, courseCode);
    }

    public void lockStudent(int studentID) {
        database.queryForList("SELECT user_id FROM app_user WHERE user_id = ? FOR UPDATE", studentID);
    }

    public List<Map<String, Object>> findPlannedCourses(int studentID) {
        return database.queryForList("""
            SELECT plan.term, plan.year, course.course_code AS "code",
                   course.title AS "name", course.credit_hours AS "creditHours"
            FROM semester_plan plan
            JOIN semester_plan_course item ON item.semester_plan_id = plan.semester_plan_id
            JOIN course ON course.course_id = item.course_id
            WHERE plan.user_id = ? AND NOT EXISTS (
                SELECT 1 FROM student_course_progress progress
                WHERE progress.user_id = plan.user_id AND progress.course_id = course.course_id
                  AND progress.status = 'COMPLETED')
            ORDER BY plan.year, CASE plan.term WHEN 'Spring' THEN 1 WHEN 'Summer' THEN 2 ELSE 3 END,
                     course.course_code
            """, studentID);
    }

    public int addPlannedCourse(int studentID, String term, int year, String code) {
        database.update("""
            INSERT INTO semester_plan (user_id, term, year) VALUES (?, ?, ?)
            ON CONFLICT (user_id, term, year) DO NOTHING
            """, studentID, term, year);
        return database.update("""
            INSERT INTO semester_plan_course (semester_plan_id, course_id)
            SELECT plan.semester_plan_id, course.course_id FROM semester_plan plan CROSS JOIN course
            WHERE plan.user_id = ? AND plan.term = ? AND plan.year = ? AND course.course_code = ?
              AND NOT EXISTS (SELECT 1 FROM student_course_progress progress
                  WHERE progress.user_id = plan.user_id AND progress.course_id = course.course_id
                    AND progress.status = 'COMPLETED')
              AND NOT EXISTS (SELECT 1 FROM semester_plan_course item
                  JOIN semester_plan existing ON existing.semester_plan_id = item.semester_plan_id
                  WHERE existing.user_id = plan.user_id AND item.course_id = course.course_id)
            ON CONFLICT DO NOTHING
            """, studentID, term, year, code);
    }

    public void removePlannedCourse(int studentID, String term, int year, String code) {
        database.update("""
            DELETE FROM semester_plan_course item USING semester_plan plan, course
            WHERE item.semester_plan_id = plan.semester_plan_id AND item.course_id = course.course_id
              AND plan.user_id = ? AND plan.term = ? AND plan.year = ? AND course.course_code = ?
            """, studentID, term, year, code);
    }

    public void removeCompletedFromPlans(int studentID, String code) {
        database.update("""
            DELETE FROM semester_plan_course item USING semester_plan plan, course
            WHERE item.semester_plan_id = plan.semester_plan_id AND item.course_id = course.course_id
              AND plan.user_id = ? AND course.course_code = ?
            """, studentID, code);
    }
}
