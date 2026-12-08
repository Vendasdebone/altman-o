"""Live security regression checks; pass temporary product, own-order and other-order IDs."""
import argparse
import asyncio
from datetime import datetime, timezone
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context

async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=['employee', 'admin'])
    parser.add_argument('product')
    parser.add_argument('own_order')
    parser.add_argument('other_order')
    args = parser.parse_args()
    output = Path('/tmp/browser/commercial-security')
    output.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080/admin/produtos/' + args.product)
        await page.get_by_role('heading', name='Preços', exact=True).wait_for()
        result = await page.evaluate('''async ({mode,product,own,other}) => {
          const {supabase: sb} = await import('/src/integrations/supabase/client.ts');
          const must = (value, message) => { if (!value) throw new Error(message); };
          const uid = (await sb.auth.getUser()).data.user?.id;
          must(uid, 'Authenticated test user required');
          const checks = [];
          const denied = async (name, action) => { const r = await action(); must(r.error, name + ' must fail'); checks.push(name); };
          if (mode === 'admin') {
            const changed = await sb.from('products').update({price:90,promo_price:80,cost:30}).eq('id',product).select('price,promo_price,cost').single();
            must(!changed.error && changed.data.price===90 && changed.data.promo_price===80 && changed.data.cost===30,'Admin price change');
            const code = 'TEST_' + crypto.randomUUID().slice(0,8).toUpperCase();
            const inserted = await sb.from('coupons').insert({code,kind:'percent',value:10}).select('id').single();
            must(!inserted.error,'Admin coupon creation');
            try {
              const updated = await sb.from('coupons').update({value:15}).eq('id',inserted.data.id).select('value').single();
              must(!updated.error && updated.data.value===15,'Admin coupon update');
            } finally { must(!(await sb.from('coupons').delete().eq('id',inserted.data.id)).error,'Coupon fixture cleanup'); }
            return ['admin prices','admin coupons'];
          }
          for (const [field,value] of [['price',1],['promo_price',1],['cost',1]]) {
            await denied('employee '+field, () => sb.from('products').update({[field]:value}).eq('id',product));
          }
          const operational = await sb.from('products').update({description:'TESTE TEMPORÁRIO operacional'}).eq('id',product).select('description').single();
          must(!operational.error && operational.data.description==='TESTE TEMPORÁRIO operacional','Employee operational editing retained');
          await denied('employee create product', () => sb.from('products').insert({name:'TESTE',slug:'test-'+crypto.randomUUID(),price:1,status:'hidden'}));
          const removed = await sb.from('products').delete().eq('id',product).select('id');
          must(!removed.error && removed.data.length===0,'Employee product deletion must not affect rows');
          await denied('employee coupon', () => sb.from('coupons').insert({code:'TEST_DENY',kind:'percent',value:100}));
          const settings = await sb.from('store_settings').update({shipping_fixed:9999}).eq('id',true).select('id');
          must(!settings.error && settings.data.length===0,'Employee global shipping changes must not affect rows');
          await denied('own shipping', () => sb.rpc('set_order_shipping',{p_order:own,p_cost:0}));
          await denied('own paid', () => sb.rpc('set_order_status',{p_order:own,p_status:'paid'}));
          await denied('own Pix', () => sb.rpc('confirm_order_pix',{p_order:own,p_reference:'TEST_OWN',p_amount:100,p_received_at:new Date().toISOString()}));
          await denied('unrecorded paid', () => sb.rpc('set_order_status',{p_order:other,p_status:'paid'}));
          await denied('skip payment', () => sb.rpc('set_order_status',{p_order:other,p_status:'shipped'}));
          const base = {p_order:other,p_reference:'TEST_'+crypto.randomUUID(),p_amount:100,p_received_at:new Date().toISOString()};
          await denied('wrong received amount 99', () => sb.rpc('confirm_order_pix',{...base,p_amount:99}));
          await denied('future receipt', () => sb.rpc('confirm_order_pix',{...base,p_received_at:new Date(Date.now()+86400000).toISOString()}));
          await denied('missing bank reference', () => sb.rpc('confirm_order_pix',{...base,p_reference:''}));
          await denied('direct confirmation insert', () => sb.from('order_payment_confirmations').insert({order_id:other,bank_reference:base.p_reference,amount:100,received_at:base.p_received_at,confirmed_by:uid}));
          const before = await sb.from('orders').select('status,total').eq('id',other).single();
          must(before.data.status==='pending_payment' && before.data.total===100,'Denied calls leave order unchanged');
          return checks;
        }''', {'mode':args.mode,'product':args.product,'own':args.own_order,'other':args.other_order})
        print('PASS:', ', '.join(result))
        price_section = page.locator('section').filter(has=page.get_by_role('heading', name='Preços', exact=True))
        assert await price_section.locator('input:disabled').count() == (3 if args.mode == 'employee' else 0)
        await price_section.screenshot(path=str(output / (args.mode + '-prices.png')))
        if args.mode == 'employee':
            await page.goto('http://localhost:8080/admin/pedidos/' + args.other_order)
            await page.get_by_label('Referência bancária', exact=True).fill('TESTE_BANCARIO_' + datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S'))
            await page.get_by_label('Valor recebido (R$)', exact=True).fill('100')
            await page.get_by_label('Data e hora do recebimento', exact=True).fill(datetime.now().strftime('%Y-%m-%dT%H:%M'))
            await page.get_by_role('button', name='Registrar Pix conferido', exact=True).click()
            await page.get_by_role('heading', name='Pix registrado', exact=True).wait_for()
            await page.get_by_text('Pago', exact=True).first.wait_for()
            await page.screenshot(path=str(output / 'pix-confirmed.png'))
            await page.reload()
            await page.get_by_role('heading', name='Pix registrado', exact=True).wait_for()
            await page.get_by_text('R$ 100,00', exact=False).first.wait_for()
            print('PASS: UI confirms Pix for R$100; paid status and receipt persist after reload')
            await page.goto('http://localhost:8080/admin/pedidos/' + args.own_order)
            await page.get_by_text('Outro integrante da equipe deve gerenciar seu pedido.', exact=True).wait_for()
            assert await page.get_by_role('button',name='Registrar Pix conferido').count()==0
            assert await page.get_by_role('button',name='Salvar frete').count()==0
            print('PASS: own-order financial controls unavailable')
        await browser.close()

asyncio.run(main())
