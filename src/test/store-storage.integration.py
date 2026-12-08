"""Run with a temporary admin test session; fixtures are always removed."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

OUTPUT = Path("/tmp/browser/store-security")
OUTPUT.mkdir(parents=True, exist_ok=True)


async def main():
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        await page.goto("http://localhost:8080/admin/configuracoes")
        await page.get_by_role("heading", name="Configurações", exact=True).wait_for()
        fixture = await page.evaluate("""async () => {
          const { supabase: sb } = await import('/src/integrations/supabase/client.ts');
          const { data: session } = await sb.auth.getSession();
          if (!session.session) throw new Error('Signed-in session required');
          const staff = await sb.rpc('is_staff', { _user_id: session.session.user.id });
          if (staff.data !== true) throw new Error('Staff session required');
          const id = crypto.randomUUID();
          const slug = 'teste-seguranca-' + id;
          const path = id + '/security-test.png';
          const product = await sb.from('products').insert({ id, slug,
            name: 'TESTE TEMPORÁRIO DE SEGURANÇA', status: 'hidden', price: 0 });
          if (product.error) throw new Error('Could not create hidden test fixture');
          try {
            const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1cAAAAASUVORK5CYII='), c => c.charCodeAt(0));
            const uploaded = await sb.storage.from('products').upload(path, new Blob([bytes], { type: 'image/png' }));
            if (uploaded.error) throw new Error('Could not upload test fixture');
            const image = await sb.from('product_images').insert({ product_id: id, path, url: path });
            if (image.error) throw new Error('Could not link test fixture');
            return { id, path, slug };
          } catch (error) {
            await sb.storage.from('products').remove([path]);
            await sb.from('products').delete().eq('id', id);
            throw error;
          }
        }""")
        try:
            result = await page.evaluate("""async ({ id, path }) => {
              const { supabase: sb } = await import('/src/integrations/supabase/client.ts');
              const signAsVisitor = async () => {
                const response = await fetch(sb.supabaseUrl + '/storage/v1/object/sign/products/' + path,
                  { method: 'POST', headers: { apikey: sb.supabaseKey, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ expiresIn: 60 }) });
                const body = await response.json();
                return response.ok && typeof body.signedURL === 'string';
              };
              const hiddenAllowed = await signAsVisitor();
              const staff = await sb.storage.from('products').createSignedUrl(path, 60);
              const staffAllowed = !staff.error && !!staff.data?.signedUrl;
              const changed = await sb.from('products').update({ status: 'available' }).eq('id', id);
              if (changed.error) throw new Error('Could not publish test fixture');
              const visibleAllowed = await signAsVisitor();
              const unlink = await sb.from('product_images').delete().eq('product_id', id);
              if (unlink.error) throw new Error('Could not unlink test fixture');
              const orphanAllowed = await signAsVisitor();
              const relink = await sb.from('product_images').insert({ product_id: id, path, url: path });
              if (relink.error) throw new Error('Could not restore test image link');
              return { hiddenAllowed, staffAllowed, visibleAllowed, orphanAllowed };
            }""", fixture)
            assert result["hiddenAllowed"] is False, "Visitors must not sign hidden photos"
            assert result["staffAllowed"] is False, "Staff must not issue revocation-bypassing bearer links"
            assert result["visibleAllowed"] is False, "Visitors must not directly sign even visible photos"
            assert result["orphanAllowed"] is False, "Visitors must not sign unlinked files"
            print("PASS: direct visitor and staff bearer signing denied")

            await page.goto("http://localhost:8080/admin/produtos/" + fixture["id"])
            admin_image = page.locator("img[src^='data:image/']").last
            await admin_image.wait_for()
            await page.wait_for_function("document.querySelector('img')?.naturalWidth > 0")
            await admin_image.screenshot(path=str(OUTPUT / "staff-photo.png"))

            visitor = await browser.new_context()
            public_page = await visitor.new_page()
            await public_page.goto("http://localhost:8080/produto/" + fixture["slug"])
            await public_page.get_by_role("heading", name="TESTE TEMPORÁRIO DE SEGURANÇA", exact=True).wait_for()
            await public_page.wait_for_function("Array.from(document.images).some(i => i.naturalWidth > 0 && i.src.includes('/api/public/catalog-image'))")
            source = await public_page.get_by_role("img", name="TESTE TEMPORÁRIO DE SEGURANÇA", exact=True).get_attribute("src")
            assert source
            first = await public_page.request.get("http://localhost:8080" + source)
            assert first.ok
            assert "no-store" in first.headers.get("cache-control", "")
            await page.evaluate("""async ({ id }) => {
              const { supabase: sb } = await import('/src/integrations/supabase/client.ts');
              const {error} = await sb.from('products').update({status:'hidden'}).eq('id',id);
              if(error) throw new Error('Could not hide fixture');
            }""", fixture)
            withdrawn = await public_page.request.get("http://localhost:8080" + source)
            assert withdrawn.status == 404, "Previously issued URL must stop serving after hide"
            await public_page.screenshot(path=str(OUTPUT / "public-product.png"))
            sitemap = await public_page.request.get("http://localhost:8080/sitemap.xml")
            assert sitemap.ok
            assert fixture["slug"] not in await sitemap.text()
            print("PASS: staff and visitor photo rendering; sitemap remains available")
            await visitor.close()
        finally:
            cleaned = await page.evaluate("""async ({ id, path }) => {
              const { supabase: sb } = await import('/src/integrations/supabase/client.ts');
              const image = await sb.from('product_images').delete().eq('product_id', id);
              const storage = await sb.storage.from('products').remove([path]);
              const product = await sb.from('products').delete().eq('id', id);
              return !image.error && !storage.error && !product.error;
            }""", fixture)
            assert cleaned, "Temporary security fixtures must be removed"
            print("PASS: temporary data and file removed")
            await browser.close()


asyncio.run(main())