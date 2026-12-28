"""Verifica la build con npm run preview e Playwright."""
import os
from playwright.sync_api import sync_playwright

url = os.getenv('APP_URL','http://127.0.0.1:4173/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for width in (1440, 390):
        page = browser.new_page(viewport={'width':width,'height':880})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(25000)
        page.goto(url+'#/archivio')
        page.locator(".dwarf").wait_for()
        page.locator('.dwarf[data-mode=rig]').wait_for()
        fx=page.locator('.dwarf canvas').last
        frame=fx.evaluate("el=>el.toDataURL()")
        page.wait_for_timeout(300)
        assert frame!=fx.evaluate("el=>el.toDataURL()")
        page.locator(".idle-next").click()
        page.locator(".dwarf[data-idle]").wait_for()
        page.locator(".dwarf").click(position={"x": 40, "y": 120})
        page.locator(".dwarf[data-idle]").wait_for(state="detached")
        page.emulate_media(reduced_motion="reduce")
        assert not page.locator(".idle-next").is_visible()
        page.wait_for_timeout(300)
        frame=fx.evaluate("el=>el.toDataURL()")
        page.wait_for_timeout(260)
        assert frame==fx.evaluate("el=>el.toDataURL()")
        page.get_by_role('button',name='Condizioni',exact=True).click()
        page.locator('.modal').wait_for()
        page.keyboard.press('Escape')
        page.get_by_role('button',name='Lancia Scudo',exact=True).click()
        page.locator('.modal footer .primary').click()
        page.locator('.last-event').filter(has_text='Scudo').wait_for()
        page.locator('.last-event button').click()
        assert page.evaluate('document.documentElement.scrollWidth')==width
        page.get_by_role("button",name="Noxis",exact=True).click()
        assert page.locator("html").get_attribute("data-scene")=="noxis"
        assert page.locator(".dwarf").bounding_box()["height"] > 145
        page.locator('button:visible').filter(has_text='Progressione').first.click()
        page.locator('select:visible').last.select_option('20')
        page.get_by_text('Applica livello 20').click()
        page.get_by_text('Chierico 20',exact=False).first.wait_for()
        page.reload()
        page.get_by_text('Chierico 20',exact=False).first.wait_for()
        for section in ['magia','risorse','combattimento','inventario','competenze','caratteristiche','storia']:
            page.goto(url+'#/p/vithangor/scheda/'+section)
            page.wait_for_timeout(300)
            if section=='magia':
                page.get_by_text('Preparati 22 su 22',exact=False).first.wait_for()
                page.get_by_text('Tutti i disponibili').first.click()
                page.locator('.spell-row').filter(has_text='Non preparato').get_by_text('Intervento divino').first.click()
                assert page.locator('input[name=castmode]').count()==1
                page.keyboard.press('Escape')
            if section=='risorse':
                page.get_by_text('Tira 2d4',exact=True).click()
                assert page.get_by_text('Tira 2d4',exact=True).is_disabled()
                page.get_by_role('button',name='Invocare duplicità',exact=True).first.click()
                page.get_by_text('Termina e curami',exact=False).click()
            if section=='combattimento':
                page.get_by_text('Ferito · 4d12 +5').first.click()
            assert not page.locator('a[href*="builder"], a[href*="archivio"]').count()
            assert not errors, errors
        print('OK',width)
        page.close()
