ALTER POLICY "staff read images" ON storage.objects TO authenticated USING (
 bucket_id = 'products' AND public.is_staff((SELECT auth.uid()))
 AND (storage.allow_only_operation('object.delete') OR storage.allow_only_operation('object.delete_many'))
);