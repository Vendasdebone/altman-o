"""Public catalog UI checks using temporary, explicitly labeled catalog fixtures."""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

async def main():
    out=Path('/tmp/browser/catalog')
    out.mkdir(parents=True,exist_ok=True)
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        page=await browser.new_page()
        page.on('pageerror', lambda e: print('Browser error:', str(e)))
        start='http://localhost:8080/loja?q=9B1E'
        async def open_all():
            await page.goto(start, wait_until='networkidle')
            await page.get_by_text('TESTE_FILTROS_9B1E Promo',exact=True).wait_for()
            await page.get_by_text('TESTE_FILTROS_9B1E Em breve',exact=True).wait_for()
        await open_all()
        await page.get_by_label('Preço mínimo',exact=True).fill('79')
        await page.get_by_label('Preço máximo',exact=True).fill('81')
        await page.get_by_role('button',name='Aplicar preço',exact=True).click()
        await page.wait_for_url('**minimo=79**')
        await page.get_by_text('1 produto',exact=True).wait_for()
        assert await page.get_by_text('TESTE_FILTROS_9B1E Em breve',exact=True).count()==0
        assert await page.get_by_text('TESTE_FILTROS_9B1E Promo',exact=True).count()==1
        await page.get_by_label('Preço mínimo',exact=True).fill('90')
        await page.get_by_role('button',name='Aplicar preço',exact=True).click()
        await page.get_by_role('alert').wait_for()
        assert 'minimo=79' in page.url
        await open_all()
        await page.get_by_role('checkbox',name='Somente promoções',exact=True).click()
        await page.get_by_text('1 produto',exact=True).wait_for()
        assert await page.get_by_text('TESTE_FILTROS_9B1E Promo',exact=True).count()==1
        await page.screenshot(path=str(out/'promotion-filter.png'))
        for value,label in [('em-estoque','Promo'),('em-breve','Em breve'),('esgotado','Esgotado')]:
            await open_all()
            await page.get_by_label('Disponibilidade',exact=True).select_option(value)
            await page.get_by_text('1 produto',exact=True).wait_for()
            assert await page.get_by_text('TESTE_FILTROS_9B1E '+label,exact=True).count()==1
        await page.set_viewport_size({'width':390,'height':844})
        await page.locator('aside').screenshot(path=str(out/'mobile-filters.png'))
        assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
        print('PASS: effective sale-price range, reversed bounds, promotions, all three availability states, mobile width')
        await browser.close()

asyncio.run(main())
