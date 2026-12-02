package edu.fscj.cen3024c.auth;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Integer> {

    Optional<AppUser> findByEmail(String email);

    @Query(value = """
		SELECT program_id
		FROM degree_program
		WHERE program_id = 1
		""", nativeQuery = true)
    Optional<Integer> findDefaultProgramId();
}