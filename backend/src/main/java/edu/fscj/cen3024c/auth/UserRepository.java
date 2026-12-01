package edu.fscj.cen3024c.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Integer> {

    Optional<AppUser> findByEmail(String email);

    @Query(value = """
        SELECT program_id
        FROM degree_program
        WHERE degree_type = 'BAS'
        AND name IN (
            'Information Systems Technology',
            'Information Systems Technology - Application Development'
        )
        """, nativeQuery = true)
    Optional<Integer> findDefaultProgramId();
}