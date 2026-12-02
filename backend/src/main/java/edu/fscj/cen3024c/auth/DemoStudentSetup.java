package edu.fscj.cen3024c.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "app.demo-student.enabled", havingValue = "true")
public class DemoStudentSetup implements CommandLineRunner {

    private final UserRepository users;
    private final PasswordEncoder passwords;
    private final String password;

    public DemoStudentSetup(UserRepository users, PasswordEncoder passwords,
            @Value("${app.demo-student.password}") String password) {
        this.users = users;
        this.passwords = passwords;
        this.password = password;
    }

    @Override
    public void run(String... args) {
        String email = "demo.student@example.com";

        Integer programId = users.findDefaultProgramId()
                .orElseThrow(() -> new IllegalStateException(
                        "Default degree program not found"));

        AppUser demoStudent = users.findByEmail(email)
                .orElseGet(() -> new AppUser(
                        "Demo Student",
                        email,
                        passwords.encode(password)));

        if ("STUDENT".equals(demoStudent.getRole())
                && demoStudent.getProgramId() == null) {
            demoStudent.setProgramId(programId);
            users.save(demoStudent);
        }
    }
}