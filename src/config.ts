/**
 * Public addresses of the Neon project. They are not secrets: the database only answers
 * the functions in db/api.sql, and changing the tree requires the PIN.
 * While they are empty, the site shows public/data/tree.json and hides the button to add people.
 */
export const DATABASE = {
  dataApiUrl: import.meta.env.VITE_NEON_DATA_API_URL ?? '',
  authUrl: import.meta.env.VITE_NEON_AUTH_URL ?? '',
};
