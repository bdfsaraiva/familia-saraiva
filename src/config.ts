/**
 * Public addresses of the Neon project. They are not secrets: the database only answers
 * the functions in db/api.sql, and changing the tree requires the PIN.
 * When they are empty, the site only shows public/data/tree.json and hides the button to add people.
 */
export const DATABASE = {
  dataApiUrl: import.meta.env.VITE_NEON_DATA_API_URL ?? 'https://ep-autumn-term-bh3valna.apirest.c-10.eu-central-1.aws.neon.tech/neondb/rest/v1',
  authUrl: import.meta.env.VITE_NEON_AUTH_URL ?? 'https://ep-autumn-term-bh3valna.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth',
};
