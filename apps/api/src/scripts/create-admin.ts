// Creates the first admin. Usage (inside the api container):
//   node src/scripts/create-admin.ts --email you@firma.rs --name "Your Name" --password "a long password"
import { createUserInput } from '@tt/shared';
import { parseArgs } from 'node:util';
import { hashPassword } from '../auth/password.ts';
import { createDb } from '../db/client.ts';
import { users } from '../db/schema/index.ts';
import { requireEnv } from '../env.ts';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    password: { type: 'string' },
  },
});
// Same validation as the API: a bad email or short password fails here with a clear message.
const { password, ...input } = createUserInput.parse({ ...values, role: 'admin' });

const { sqlClient, db } = createDb(requireEnv('DATABASE_URL'));
try {
  await db.insert(users).values({ ...input, passwordHash: await hashPassword(password) });
  console.log(`Admin ${input.email} created. Log in at http://localhost:8080`);
} finally {
  await sqlClient.end();
}
