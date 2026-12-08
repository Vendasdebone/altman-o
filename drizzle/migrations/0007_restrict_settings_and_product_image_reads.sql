CREATE FUNCTION public.public_store_settings()
RETURNS TABLE (
  id boolean, whatsapp text, instagram text, contact_email text, announcement text,
  pix_key text, pix_key_type text, pix_name text, pix_city text,
  shipping_mode text, shipping_fixed numeric, free_shipping_min numeric,
  about text, exchange_policy text, privacy_policy text,
  updated_at timestamptz, auto_cancel_hours integer
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, s.whatsapp, s.instagram, s.contact_email, s.announcement,
    s.pix_key, s.pix_key_type, s.pix_name, s.pix_city,
    s.shipping_mode, s.shipping_fixed, s.free_shipping_min,
    s.about, s.exchange_policy, s.privacy_policy,
    s.updated_at, s.auto_cancel_hours
  FROM public.store_settings s WHERE s.id = true;
$$;
REVOKE ALL ON FUNCTION public.public_store_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_store_settings() TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.public_store_settings() IS 'Public storefront allowlist: store contact, Pix receiver, shipping, policy texts, and displayed cancellation deadline. New settings columns are private unless explicitly added here.';
DROP POLICY "public read" ON public.store_settings;
CREATE POLICY "staff read settings" ON public.store_settings
  FOR SELECT TO authenticated
  USING (public.is_staff((SELECT auth.uid())));

DROP POLICY "staff read images" ON storage.objects;
CREATE POLICY "staff read images" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'products' AND public.is_staff((SELECT auth.uid())));
CREATE POLICY "visible catalog images" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1 FROM public.product_images i
      JOIN public.products p ON p.id = i.product_id
      WHERE i.path = storage.objects.name
        AND p.status <> 'hidden'::public.product_status
    )
  );