package edu.fscj.cen3024c.student;

import edu.fscj.cen3024c.course.CourseService;
import edu.fscj.cen3024c.course.PrerequisiteValidationResponse;
import edu.fscj.cen3024c.course.PrerequisitesResponse;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class StudentService {

    private final StudentProgressRepository students;
    private final CourseService courses;

    public StudentService(
            StudentProgressRepository students,
            CourseService courses) {
        this.students = students;
        this.courses = courses;
    }

    public DegreeProgressResponse getDegreeProgress(int studentID) {

        Map<String, Object> student = findStudent(studentID);
        Integer programID = (Integer) student.get("program_id");

        if (programID == null) {
            throw new StudentProgressNotFoundException(
                "No degree program assigned to this student");
        }

        long completedCredits = 0;

        for (int creditHours :
                students.findCompletedCreditHours(studentID, programID)) {
            completedCredits += creditHours;
        }

        return new DegreeProgressResponse(
            studentID,
            (String) student.get("name"),
            (int) student.get("required_credits"),
            completedCredits
        );
    }

    public PrerequisiteValidationResponse validatePrerequisites(
            int studentID, String courseCode) {

        findStudent(studentID);

        PrerequisitesResponse prerequisites =
            courses.getPrerequisites(courseCode);

        List<String> completedCourses =
            students.findCompletedCourseCodes(studentID);

        List<String> missingPrerequisites = new ArrayList<>();

        for (List<String> group :
                prerequisites.getPrerequisiteGroups()) {

            boolean groupMet = group.stream()
                .anyMatch(completedCourses::contains);

            if (!groupMet) {
                missingPrerequisites.add(
                    String.join(" OR ", group)
                );
            }
        }

        return new PrerequisiteValidationResponse(
            studentID,
            prerequisites.getCourseID(),
            missingPrerequisites
        );
    }

    public List<String> getCompletedCourses(int studentID) {
        findStudent(studentID);
        return students.findCompletedCourseCodes(studentID);
    }
    public List<Map<String, Object>> getIncompleteCourses(int studentID) {

    Map<String, Object> student = findStudent(studentID);
    Integer programID = (Integer) student.get("program_id");

    if (programID == null) {
        throw new StudentProgressNotFoundException(
            "No degree program assigned to this student");
    }

    return students.findIncompleteCourses(studentID, programID);
}
    public DegreeProgressResponse markCourseCompleted(
            int studentID, String courseCode) {

        findStudent(studentID);

        int updated = students.markCourseCompleted(
            studentID, courseCode);

        if (updated == 0) {
            throw new StudentProgressNotFoundException(
                "Course not found in student's degree program");
        }

        return getDegreeProgress(studentID);
    }
    public DegreeProgressResponse markCourseIncomplete(
        int studentID, String courseCode) {

    findStudent(studentID);

    int updated = students.markCourseIncomplete(
        studentID, courseCode);

    if (updated == 0) {
        throw new StudentProgressNotFoundException(
            "Completed Application Development course not found");
    }

    return getDegreeProgress(studentID);
}
    private Map<String, Object> findStudent(int studentID) {

        List<Map<String, Object>> results =
            students.findStudent(studentID);

        if (results.isEmpty()) {
            throw new StudentProgressNotFoundException(
                "Student not found");
        }

        return results.get(0);
    }

    public static class StudentProgressNotFoundException
            extends RuntimeException {

        public StudentProgressNotFoundException(String message) {
            super(message);
        }
    }
}