CREATE TABLE professor_rating (
    user_id INTEGER NOT NULL,
    course_id INTEGER NOT NULL,
    professor_id INTEGER NOT NULL CHECK (professor_id BETWEEN 0 AND 7),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    PRIMARY KEY (user_id, course_id),
    FOREIGN KEY (user_id, course_id) REFERENCES student_course_progress(user_id, course_id) ON DELETE CASCADE
);
