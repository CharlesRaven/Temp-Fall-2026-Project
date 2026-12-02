package edu.fscj.cen3024c.student;

import edu.fscj.cen3024c.course.CourseService;
import edu.fscj.cen3024c.course.PrerequisiteValidationResponse;
import edu.fscj.cen3024c.course.PrerequisitesResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.Locale;
import java.util.HashSet;
import java.util.Set;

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
    @Transactional
    public DegreeProgressResponse markCourseCompleted(
            int studentID, String courseCode) {

        findStudent(studentID);

        students.lockStudent(studentID);
        int updated = students.markCourseCompleted(
            studentID, courseCode);

        if (updated == 0) {
            throw new StudentProgressNotFoundException(
                "Course not found in student's degree program");
        }

        students.removeCompletedFromPlans(studentID, courseCode);
        return getDegreeProgress(studentID);
    }
    @Transactional
    public DegreeProgressResponse markCourseIncomplete(
        int studentID, String courseCode) {

    findStudent(studentID);

    students.lockStudent(studentID);
    int updated = students.markCourseIncomplete(
        studentID, courseCode);

    if (updated == 0) {
        throw new StudentProgressNotFoundException(
            "Completed course not found");
    }

    return getDegreeProgress(studentID);
}
    public List<Map<String, Object>> getPlannedCourses(int studentID) {
        findStudent(studentID);
        return students.findPlannedCourses(studentID);
    }

    @Transactional
    public List<Map<String, Object>> addPlannedCourse(int studentID, String term, int year, String code) {
        findStudent(studentID);
        validateTerm(term, year);
        students.lockStudent(studentID);
        String normalizedCode = normalizeCode(code);
        Set<String> eligible = new HashSet<>();
        students.findCompletedCourseCodes(studentID).forEach(c -> eligible.add(normalizeCode(c)));
        for (Map<String, Object> planned : students.findPlannedCourses(studentID)) {
            int plannedYear = ((Number) planned.get("year")).intValue();
            String plannedTerm = (String) planned.get("term");
            if (plannedYear < year || (plannedYear == year && termOrder(plannedTerm) < termOrder(term))) {
                eligible.add(normalizeCode((String) planned.get("code")));
            }
        }
        PrerequisitesResponse prerequisites;
        try {
            prerequisites = courses.getPrerequisites(normalizedCode);
        } catch (edu.fscj.cen3024c.course.CourseNotFoundException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found");
        }
        List<String> missing = prerequisites.getPrerequisiteGroups().stream()
            .filter(group -> group.stream().map(this::normalizeCode).noneMatch(eligible::contains))
            .map(group -> String.join(" OR ", group)).toList();
        if (!missing.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Missing prerequisites: " + String.join(" AND ", missing));
        }
        if (students.addPlannedCourse(studentID, term, year, normalizedCode) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Course is completed, already planned, or not in the catalog");
        }
        return students.findPlannedCourses(studentID);
    }

    @Transactional
    public List<Map<String, Object>> removePlannedCourse(int studentID, String term, int year, String code) {
        findStudent(studentID);
        validateTerm(term, year);
        students.lockStudent(studentID);
        students.removePlannedCourse(studentID, term, year, normalizeCode(code));
        return students.findPlannedCourses(studentID);
    }

    private int termOrder(String term) {
        return List.of("Spring", "Summer", "Fall").indexOf(term);
    }

    private void validateTerm(String term, int year) {
        if (!List.of("Spring", "Summer", "Fall").contains(term) || year < 2000 || year > 2100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid semester");
        }
    }

    private String normalizeCode(String code) {
        return code.replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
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