CREATE POLICY "asset_files_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'asset-files');
CREATE POLICY "asset_files_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'asset-files' AND public.is_manager(auth.uid()));
CREATE POLICY "asset_files_update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'asset-files' AND public.is_manager(auth.uid()));
CREATE POLICY "asset_files_delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'asset-files' AND public.is_manager(auth.uid()));