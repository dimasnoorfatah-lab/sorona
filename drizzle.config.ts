import { defineConfig } from "drizzle-kit";

// `drizzle-kit generate` works offline from the schema file, so a connection
// string is only needed for commands that talk to the database (migrate, push).
const connectionString = process.env.DATABASE_URL;

export default defineConfig({
  schema: "./drizzle/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  ...(connectionString ? { dbCredentials: { url: connectionString } } : {}),
});
