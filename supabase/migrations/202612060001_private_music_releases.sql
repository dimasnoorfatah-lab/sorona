-- Example Supabase policy migration for a Supabase-hosted releases table.
-- The attached project currently uses MySQL/Drizzle and has no Supabase project
-- configuration; do not apply until the Supabase table uses these column names.
ALTER TABLE public.music_releases ENABLE ROW LEVEL SECURITY;

-- Remove every existing policy. PostgreSQL combines permissive policies with OR,
-- so leaving an old public policy in place would defeat private access.
DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'music_releases'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.music_releases', p.policyname);
  END LOOP;
END $$;

-- All rows are private: only the owning authenticated user can read them.
CREATE POLICY "Read own releases" ON public.music_releases
  FOR SELECT USING (auth.uid() IS NOT NULL AND creator_user_id = auth.uid());
CREATE POLICY "Create own releases" ON public.music_releases
  FOR INSERT WITH CHECK (creator_user_id = auth.uid());
CREATE POLICY "Update own releases" ON public.music_releases
  FOR UPDATE USING (creator_user_id = auth.uid())
  WITH CHECK (creator_user_id = auth.uid());
CREATE POLICY "Delete own releases" ON public.music_releases
  FOR DELETE USING (creator_user_id = auth.uid());
