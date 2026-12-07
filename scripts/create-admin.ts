import "dotenv/config";
import * as bcrypt from "bcrypt";
import dataSource from "../src/data-source";
import { User } from "../src/users/entities/user.entity";
import { UserRole } from "../src/common/enums/domain.enums";

async function main() {
  const {
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    ADMIN_FIRST_NAME,
    ADMIN_LAST_NAME,
    ADMIN_USERNAME,
  } = process.env;
  if (
    !ADMIN_EMAIL ||
    !ADMIN_PASSWORD ||
    !ADMIN_FIRST_NAME ||
    !ADMIN_LAST_NAME ||
    !ADMIN_USERNAME
  )
    throw new Error(
      "Set ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME, ADMIN_LAST_NAME and ADMIN_USERNAME",
    );
  if (ADMIN_PASSWORD.length < 12)
    throw new Error("ADMIN_PASSWORD must contain at least 12 characters");
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(ADMIN_USERNAME))
    throw new Error(
      'ADMIN_USERNAME must be 3-50 characters: letters, numbers, ".", "_" or "-"',
    );

  await dataSource.initialize();
  try {
    const repo = dataSource.getRepository(User);
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const username = ADMIN_USERNAME.trim().toLowerCase();
    if (await repo.exists({ where: { email } }))
      throw new Error("cette email exists deja ");
    if (await repo.exists({ where: { username } }))
      throw new Error("An account with this username already exists");
    await repo.save(
      repo.create({
        email,
        username,
        firstName: ADMIN_FIRST_NAME,
        lastName: ADMIN_LAST_NAME,
        role: UserRole.ADMIN,
        isActive: true,
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      }),
    );
    console.log("Administrator created.");
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
