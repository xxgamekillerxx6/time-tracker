import { z } from 'zod';

// URL parameters are user input too: an invalid id is a 400, not a database error.
export const idParams = z.object({ id: z.uuid() });
export const memberParams = z.object({ id: z.uuid(), userId: z.uuid() });
