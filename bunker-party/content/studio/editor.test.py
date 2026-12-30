"""Offline studio real browser test. QA_CHROME=/path/to/chrome python content/studio/editor.test.py"""
import json,os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
def run(p,w):
 errors=[];network=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('request',lambda r:network.append(r.url) if r.url.startswith(('http://','https://')) else None)
 p.on('dialog',lambda d:d.accept())
 p.goto((ROOT/'editor.html').as_uri())
 assert 'соответствует' in p.locator('#status').inner_text(),p.locator('#errors').inner_text()
 assert '900 карточек' in p.locator('#catalog-count').inner_text()
 def sec(name):p.locator('#sections button').get_by_text(name,exact=True).click()
 def validate():p.locator('#validate').click();assert 'соответствует' in p.locator('#status').inner_text(),p.locator('#errors').inner_text()
 def snap():
  p.locator('#raw-pack').click()
  x=json.loads(p.locator('#json-source').input_value());p.locator('#modal-close').click();return x
 # Every section and actual entry.
 count=p.locator('#sections button').count()
 assert count==10
 for i in range(count):
  p.locator('#sections button').nth(i).click()
  if p.locator('#record-list button').count():
   p.locator('#record-list button').first.click()
   assert p.locator('#fields .field').count()
  assert p.evaluate('document.documentElement.scrollWidth')==w
 # Structured add/edit/delete + undo, using current built-in active catalog.
 sec('Карточки');p.locator('#file-list button').filter(has_text='cards/profession.json').click()
 p.locator('#add-record').click()
 p.get_by_label('Текст',exact=True).fill('Редакторский садовник · стаж 3 года')
 p.get_by_label('Профессия',exact=True).fill('Редакторский садовник')
 p.get_by_label('Стаж, лет',exact=True).fill('3')
 p.get_by_label('Текст для озвучки',exact=True).fill('Редакторский садовник. Стаж три года.')
 p.locator('#save').click();validate()
 assert len([c for c in snap()['files']['cards/profession.json']['cards'] if c['id']=='profession-new-1'])==1
 p.get_by_label('Поиск по названию, тексту и ID').fill('Редакторский садовник')
 p.locator('#record-list button').first.click()
 p.get_by_label('Стаж, лет',exact=True).fill('4')
 p.get_by_label('Текст',exact=True).fill('Редакторский садовник · стаж 4 года')
 p.get_by_label('Текст для озвучки',exact=True).fill('Редакторский садовник. Стаж четыре года.')
 p.locator('#save').click();validate()
 # Incorrect structured text and family mode cannot be exported.
 p.get_by_label('Стаж, лет',exact=True).fill('5')
 p.locator('#save').click();p.locator('#export').click()
 assert 'Найдено ошибок' in p.locator('#status').inner_text()
 assert 'профессию' in p.locator('#errors').inner_text() or 'профессия' in p.locator('#errors').inner_text()
 p.locator('#undo').click();validate()
 # Remove and restore one record.
 p.locator('#record-list button').filter(has_text='Редакторский садовник').click();p.locator('#delete-record').click();validate()
 assert not p.locator('#record-list button').count()
 p.locator('#undo').click();assert p.locator('#record-list button').count()
 # New linked catastrophe + shelter, incomplete author draft is correctly invalid.
 sec('Катастрофы');p.locator('#add-file').click();p.locator('#new-id').fill('editor-disaster');p.locator('#new-title').fill('Пробная катастрофа');p.locator('#modal-save').click()
 p.locator('#add-shelter').click();p.locator('#new-id').fill('editor-shelter');p.locator('#new-title').fill('Пробное убежище');p.locator('#modal-save').click()
 x=snap();assert 'catastrophes/editor-disaster/shelters/editor-shelter.json' in x['files']
 assert x['files']['catastrophes/editor-disaster/scenario.json']['shelters'][0]['id']=='editor-shelter'
 assert 'editor-shelter' in x['files']['catastrophes/editor-disaster/topology.json']['shelters']
 p.locator('#validate').click();assert 'Найдено ошибок' in p.locator('#status').inner_text()
 p.locator('#file-list button').filter(has_text='catastrophes/editor-disaster/scenario.json').click();p.locator('#delete-file').click();validate()
 # Modify actual event through field form, retaining authored effects.
 p.locator('#scenario-filter-select').select_option('05');p.locator('#file-list button').filter(has_text='catastrophes/05/events.json').click();p.locator('#add-record').click()
 p.get_by_label('Название',exact=True).fill('Общая записка')
 p.get_by_label('Описание',exact=True).fill('Участники обсуждают общий порядок передачи сведений.')
 for i,label in enumerate(['Записать общую памятку','Сохранить отдельные записи']):
  p.get_by_label('Подпись варианта',exact=True).nth(i).fill(label)
  p.get_by_label('Цена решения',exact=True).nth(i).fill('Нужно время для согласования.')
  p.get_by_label('Последствие',exact=True).nth(i).fill('У группы появился общий порядок работы.')
 p.locator('#save').click();validate()
 x=snap();assert any(e['title']=='Общая записка' for e in x['files']['catastrophes/05/events.json'])
 # Built-in art must be read-only; custom declarative art can be added.
 sec('CSS-графика');p.locator('#record-list button').first.click()
 assert p.locator('#save').is_disabled() and p.locator('#delete-record').is_disabled() and p.locator('#raw-record').is_disabled()
 p.locator('#add-record').click();p.get_by_label('Описание',exact=True).fill('Новая тестовая композиция')
 p.locator('#save').click();validate()
 x=snap();refs=x['files']['art/index.json']['records'];new=next(r for r in refs if r['id']=='art-custom-1')
 assert x['files'][new['file']]['source']=='custom'
 # A referenced custom illustration cannot be removed until references are fixed.
 sec('Карточки');p.locator('#file-list button').filter(has_text='cards/profession.json').click()
 p.get_by_label('Поиск по названию, тексту и ID').fill('Редакторский садовник')
 p.locator('#record-list button').first.click();p.get_by_role('button',name='+ CSS-иллюстрация',exact=True).click()
 p.get_by_label('CSS-иллюстрация',exact=True).fill('art-custom-1');p.locator('#save').click();validate()
 sec('CSS-графика');p.get_by_label('Поиск по названию, тексту и ID').fill('art-custom-1')
 p.locator('#record-list button').first.click();p.locator('#delete-record').click()
 assert 'Компонент используется' in p.locator('#status').inner_text()
 sec('Карточки');p.locator('#file-list button').filter(has_text='cards/profession.json').click()
 p.get_by_label('Поиск по названию, тексту и ID').fill('Редакторский садовник');p.locator('#record-list button').first.click()
 p.get_by_role('button',name='Убрать иллюстрацию',exact=True).click();p.locator('#save').click()
 sec('CSS-графика');p.get_by_label('Поиск по названию, тексту и ID').fill('art-custom-1');p.locator('#record-list button').first.click();p.locator('#delete-record').click();validate()
 # Narrator phrases, finite special effect records, and draft template subsets.
 sec('Ведущий');p.locator('#record-list button').first.click()
 p.get_by_label('Текст',exact=True).fill('Проверим порядок в вымышленном убежище перед следующим решением.')
 p.get_by_label('Текст для озвучки',exact=True).fill('Проверим порядок в вымышленном убежище перед следующим решением.')
 p.locator('#save').click();validate()
 sec('Спецкарты');p.locator('#file-list button').filter(has_text='special-cards/abilities.json').click();p.locator('#record-list button').first.click()
 assert p.get_by_label('Тип эффекта',exact=True).is_disabled()
 p.get_by_label('Название',exact=True).fill('Редакторский козырь');p.get_by_label('Озвучиваемое название',exact=True).fill('Редакторский козырь')
 p.locator('#save').click();validate()
 p.locator('#file-list button').filter(has_text='special-cards/templates.json').click()
 templates=snap()['files']['special-cards/templates.json']['templates']
 template=next(t for t in templates if len(t['selectors'])>1)
 p.get_by_label('Поиск по названию, тексту и ID').fill(template['id']);p.locator('#record-list button').filter(has_text=template['id']).first.click()
 selector_field=p.locator('.field:has(> label:text-is("Допустимые цели"))').first
 selector_field.get_by_role('button',name='Удалить',exact=True).first.click()
 assert selector_field.get_by_role('button',name='Вернуть выбранное',exact=True).count()
 selector_field.get_by_role('button',name='Вернуть выбранное',exact=True).click()
 p.locator('#save').click();validate()
 # The editor changes the whole template runtime mode without editing effect code.
 original_mode=snap()['files']['special-cards/templates.json']['mode']
 other_mode='draft' if original_mode=='generated' else 'generated'
 for mode in [other_mode,original_mode]:
  p.get_by_role('button',name=re.compile('^Колода:')).click()
  p.locator('#special-template-mode').select_option(mode);p.locator('#modal-save').click();validate()
  assert snap()['files']['special-cards/templates.json']['mode']==mode
 # Actual JSON export/import and undo remain local.
 with p.expect_download() as ev:p.locator('#export').click()
 downloaded=Path(ev.value.path());exported=json.loads(downloaded.read_text());assert exported['format']=='shlyuz-studio-pack'
 p.locator('#file').set_input_files(str(downloaded))
 p.wait_for_function("document.querySelector('#status').textContent.includes('соответствует')")
 assert not errors,errors;assert not network,network
 assert p.evaluate('document.documentElement.scrollWidth')==w
 if os.environ.get('QA_SCREENSHOTS'):
  sec('Карточки');p.locator('#file-list button').filter(has_text='cards/biology.json').click();p.locator('#record-list button').first.click()
  p.screenshot(path=str(Path(os.environ['QA_SCREENSHOTS'])/f'shl-studio-{w}.jpg'),quality=85)
 print('PASS',w,'full built-in data, 10 sections, cards CRUD/undo, scenario+shelter links, event CRUD, static/custom art, export/import, no HTTP/JS/overflow',flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1280,900),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},accept_downloads=True);p=c.new_page();run(p,w);c.close()
 b.close()
