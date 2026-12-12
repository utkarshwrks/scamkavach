// Load server/.env for local development (Render sets real env vars instead).
// Imported first by index.js so every other module sees the variables.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  // no .env file: fine
}
