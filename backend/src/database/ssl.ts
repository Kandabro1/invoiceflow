export function databaseSsl():
  { minVersion: 'TLSv1.2'; rejectUnauthorized: boolean } | undefined {
  return process.env.DB_SSL === 'true'
    ? { minVersion: 'TLSv1.2', rejectUnauthorized: true }
    : undefined;
}
