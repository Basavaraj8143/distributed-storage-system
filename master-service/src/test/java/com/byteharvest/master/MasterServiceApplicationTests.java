package com.byteharvest.master;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

// The master refuses to start without a password and a node token, so the test supplies both.
// It also needs a database, so it runs against a PostgreSQL test container (Docker must be running).
@Import(PostgresTestConfig.class)
@SpringBootTest(properties = {
        "app.auth.password=test-password",
        "app.node.token=test-node-token-0123456789"})
class MasterServiceApplicationTests {

	@Test
	void contextLoads() {
	}

}
