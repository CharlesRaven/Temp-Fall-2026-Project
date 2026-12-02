package edu.fscj.cen3024c.student;

import java.util.List;
import java.util.Map;
import java.util.Locale;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/professor-ratings")
public class ProfessorRatingController {
    private final JdbcTemplate database;

    public ProfessorRatingController(JdbcTemplate database) {
        this.database = database;
    }

    public record RatingRequest(Integer professorId, Integer rating) {}

    private String normalize(String code) {
        return code.replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
    }

    private boolean assigned(String code, int professorId) {
        long hash = Integer.toUnsignedLong(code.hashCode());
        int first = (int) (hash % 8);
        int second = (first + 1 + (int) ((hash >>> 8) % 7)) % 8;
        return professorId == first || professorId == second;
    }

    @GetMapping("/{courseCode}")
    public ResponseEntity<?> ratings(@PathVariable("courseCode") String courseCode,
                                      @AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) return ResponseEntity.status(401).build();
        String code = normalize(courseCode);
        int user = Integer.parseInt(jwt.getSubject());
        List<Map<String, Object>> averages = database.queryForList("""
            SELECT r.professor_id AS "professorId", AVG(r.rating) AS average, COUNT(*) AS count
            FROM professor_rating r JOIN course c ON c.course_id = r.course_id
            JOIN student_course_progress p ON p.user_id = r.user_id AND p.course_id = r.course_id
            WHERE c.course_code = ? AND p.status = 'COMPLETED'
            GROUP BY r.professor_id
            """, code);
        List<Map<String, Object>> own = database.queryForList("""
            SELECT r.professor_id AS "professorId", r.rating
            FROM professor_rating r JOIN course c ON c.course_id = r.course_id
            JOIN student_course_progress p ON p.user_id = r.user_id AND p.course_id = r.course_id
            WHERE c.course_code = ? AND r.user_id = ? AND p.status = 'COMPLETED'
            """, code, user);
        return ResponseEntity.ok(Map.of("averages", averages, "own", own));
    }

    @PutMapping("/{courseCode}")
    public ResponseEntity<?> rate(@PathVariable("courseCode") String courseCode,
                                   @RequestBody RatingRequest request,
                                   @AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) return ResponseEntity.status(401).build();
        String code = normalize(courseCode);
        if (request == null || request.professorId() == null || request.rating() == null
                || request.rating() < 1 || request.rating() > 5 || !assigned(code, request.professorId())) {
            return ResponseEntity.badRequest().body(Map.of("Message", "Select a professor and a rating from 1 to 5."));
        }
        int changed = database.update("""
            INSERT INTO professor_rating (user_id, course_id, professor_id, rating)
            SELECT p.user_id, p.course_id, ?, ? FROM student_course_progress p
            JOIN course c ON c.course_id = p.course_id
            WHERE p.user_id = ? AND c.course_code = ? AND p.status = 'COMPLETED'
            ON CONFLICT (user_id, course_id) DO UPDATE SET professor_id = EXCLUDED.professor_id,
                rating = EXCLUDED.rating
            """, request.professorId(), request.rating(), Integer.parseInt(jwt.getSubject()), code);
        if (changed == 0) return ResponseEntity.status(403).body(Map.of("Message", "Complete this course before rating a professor."));
        return ratings(courseCode, jwt);
    }
}
