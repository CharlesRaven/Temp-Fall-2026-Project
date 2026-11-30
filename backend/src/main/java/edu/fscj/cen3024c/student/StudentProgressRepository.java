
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
        JOIN course
            ON course.course_id = progress.course_id
        JOIN app_user student
            ON student.user_id = progress.user_id
        JOIN degree_program_course requirement
            ON requirement.course_id = course.course_id
            AND requirement.program_id = student.program_id
        WHERE progress.user_id = ?
          AND progress.status = 'COMPLETED'
          AND requirement.requirement_type = 'APP_DEVELOPMENT'
        ORDER BY course.course_code
        """, String.class, studentID);
}

    public List<Map<String, Object>> findIncompleteCourses(
            int studentID, int programID) {

        return database.queryForList("""
            SELECT DISTINCT
                course.course_code AS "courseCode",
                course.title AS "title",
                course.credit_hours AS "creditHours"
            FROM degree_program_course requirement
JOIN course
    ON course.course_id = requirement.course_id
JOIN degree_program program
    ON program.program_id = requirement.program_id
WHERE requirement.program_id = ?
  AND requirement.requirement_type = 'APP_DEVELOPMENT'
              AND NOT EXISTS (
                  SELECT 1
                  FROM student_course_progress progress
                  WHERE progress.user_id = ?
                    AND progress.course_id = course.course_id
                    AND progress.status = 'COMPLETED'
              )
            ORDER BY course.course_code
            """, programID, studentID);
    }
        public int markCourseCompleted(int studentID, String courseCode) {
        return database.update("""
            INSERT INTO student_course_progress
                (user_id, course_id, status, completed_at)
            SELECT ?, course.course_id, 'COMPLETED', CURRENT_DATE
            FROM course
            JOIN degree_program_course requirement
                ON requirement.course_id = course.course_id
            JOIN app_user student
                ON student.program_id = requirement.program_id
            WHERE student.user_id = ?
              AND course.course_code = ?
            ON CONFLICT (user_id, course_id)
            DO UPDATE SET
                status = 'COMPLETED',
                completed_at = CURRENT_DATE
            """, studentID, studentID, courseCode);
    }
        public int markCourseIncomplete(int studentID, String courseCode) {
        return database.update("""
            DELETE FROM student_course_progress
            WHERE user_id = ?
              AND status = 'COMPLETED'
              AND course_id IN (
                  SELECT course.course_id
                  FROM course
                  JOIN degree_program_course requirement
                      ON requirement.course_id = course.course_id
                  JOIN app_user student
                      ON student.program_id = requirement.program_id
                  WHERE student.user_id = ?
                    AND course.course_code = ?
                    AND requirement.requirement_type = 'APP_DEVELOPMENT'
              )
            """, studentID, studentID, courseCode);
    }
}
