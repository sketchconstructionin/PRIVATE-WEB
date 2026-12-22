-- One-time setup for Sketch Construction Private Site Photo Manager
-- Paste and run this entire script in Supabase Dashboard -> SQL Editor.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'sketch-private-site-photos',
  'sketch-private-site-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'application/json']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Owner can read site photos" ON storage.objects;
CREATE POLICY "Owner can read site photos"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'sketch-private-site-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'sketchconstruction.in@gmail.com'
  );

DROP POLICY IF EXISTS "Owner can upload site photos" ON storage.objects;
CREATE POLICY "Owner can upload site photos"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'sketch-private-site-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'sketchconstruction.in@gmail.com'
  );

DROP POLICY IF EXISTS "Owner can delete site photos" ON storage.objects;
CREATE POLICY "Owner can delete site photos"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'sketch-private-site-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'sketchconstruction.in@gmail.com'
  );
