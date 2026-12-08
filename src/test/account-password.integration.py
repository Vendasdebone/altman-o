"""Changes only the current temporary test user's password; never use a real account."""
import asyncio
import secrets
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def main():
    out = Path('/tmp/browser/account-password')
    out.mkdir(parents=True, exist_ok=True)
    current = secrets.token_urlsafe(24)
    new = secrets.token_urlsafe(24)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080/conta')
        await page.get_by_role('heading', name='Minha conta', exact=True).wait_for()
        await page.evaluate('''async (password) => {
          const {supabase: sb}=await import('/src/integrations/supabase/client.ts');
          const user=(await sb.auth.getUser()).data.user;
          if (!user?.email?.startsWith('agent-test+')) throw new Error('Only a temporary test user is allowed');
          const changed=await sb.auth.updateUser({password});
          if(changed.error) throw new Error('Temporary password initialization: '+changed.error.code+' '+changed.error.status+' '+changed.error.message);
        }''', current)
        await page.get_by_label('Senha atual', exact=True).fill('senha-incorreta')
        await page.get_by_label('Nova senha', exact=True).fill(new)
        await page.get_by_label('Confirmar nova senha', exact=True).fill(new)
        await page.get_by_role('button', name='Alterar senha', exact=True).click()
        await page.get_by_role('alert').filter(has_text='Senha atual incorreta.').wait_for()
        await page.get_by_label('Senha atual', exact=True).fill(current)
        await page.get_by_label('Confirmar nova senha', exact=True).fill('confirmacao-incorreta')
        await page.get_by_role('button', name='Alterar senha', exact=True).click()
        await page.get_by_role('alert').filter(has_text='A confirmação não corresponde à nova senha.').wait_for()
        await page.get_by_label('Confirmar nova senha', exact=True).fill(new)
        await page.get_by_role('button', name='Alterar senha', exact=True).click()
        await page.get_by_text('Senha alterada.',exact=True).wait_for()
        assert await page.get_by_label('Senha atual',exact=True).input_value()==''
        valid = await page.evaluate('''async (password) => {
          const {supabase:sb}=await import('/src/integrations/supabase/client.ts');
          const user=(await sb.auth.getUser()).data.user;
          if(!user?.email) return false;
          const result=await sb.auth.signInWithPassword({email:user.email,password});
          return !result.error && result.data.user?.id===user.id;
        }''', new)
        assert valid, 'The new password must authenticate the same test user'
        await page.reload()
        await page.get_by_role('heading', name='Minha conta', exact=True).wait_for()
        section=page.locator('section').filter(has=page.get_by_role('heading',name='Alterar senha',exact=True))
        await section.screenshot(path=str(out/'desktop-password.png'))
        await page.set_viewport_size({'width':390,'height':844})
        await section.screenshot(path=str(out/'mobile-password.png'))
        assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        print('PASS: wrong current password and mismatch rejected; changed password signs in; mobile fits')
        await browser.close()

asyncio.run(main())
