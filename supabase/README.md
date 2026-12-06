# Supabase RLS notes

The attached Sonora project currently uses MySQL via Drizzle (`DATABASE_URL`), not Supabase. The SQL migration here is a **template** for a Supabase table with `creator_user_id` (UUID) and `status` fields; it is not applied to any live database. Review column names and existing policies before running it in Supabase SQL Editor. Never expose a `service_role` key in browser code. For private drafts, object storage must also enforce private access; database RLS alone does not secure audio objects.
