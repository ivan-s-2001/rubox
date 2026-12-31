from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os
root=Path(__file__).resolve().parent
exe=os.environ.get('QA_CHROME')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=exe,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1280,900),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},accept_downloads=True)
  p=c.new_page();errors=[];outgoing=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.on('request',lambda r:outgoing.append(r.url) if r.url.startswith(('http://','https://')) else None)
  p.on('dialog',lambda d:d.accept())
  p.goto((root/'editor.html').as_uri())
  p.locator('#example').click()
  assert 'соответствует схеме' in p.locator('#status').inner_text(),p.locator('#status').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth')==w
  # all tabs and entry editors are accessible.
  for i in range(11):
   p.locator('#groups button').nth(i).click()
   p.locator('#records button').first.click()
   assert p.locator('#fields .field').count()
   assert p.evaluate('document.documentElement.scrollWidth')==w
  assert p.locator('#art-canvas .art-layer').count()>0
  original=p.locator('#art-canvas .art-layer').count()
  p.locator('#fields .collection').first.locator('.collection-item').first.locator('input').first.fill('edited-layer')
  p.locator('#cancel').click()
  assert p.locator('#art-canvas .art-layer').count()==original
  # Structured cards: every category renders exclusively its authoritative fields.
  p.locator('#groups button').filter(has_text='Карточки').click()
  original_cards=json.loads((root/'extension.example.json').read_text())['cards']
  expected=p.evaluate('window.ShlyuzEditorData.detailsByCategory')
  assert len(expected)==10,expected
  for i,card in enumerate(original_cards):
   p.locator('#records button').nth(i).click()
   observed=p.locator('[id^="field-details-"]').evaluate_all("els=>els.map(e=>e.id.replace('field-details-',''))")
   assert set(observed)==set(expected[card['categoryId']]),(card['id'],observed)
  # Profession and biology controls, plus a controlled category-switch draft.
  p.locator('#records button').filter(has_text='profession-pump-technician').click()
  p.locator('#field-details-experienceYears').fill('9')
  p.locator('#field-text').fill('Техник насосных станций, стаж 9 лет')
  p.locator('#field-spokenText').fill('Техник насосных станций, стаж девять лет.')
  p.locator('#save').click()
  assert 'соответствует схеме' in p.locator('#status').inner_text(),p.locator('#errors').inner_text()
  p.locator('#records button').filter(has_text='biology-female-adult').click()
  assert p.locator('#field-details-sex option[value=female]').inner_text()=='Женский (Ж)'
  assert p.locator('#field-details-age').input_value()=='37'
  assert p.locator('#field-details-reproductiveStatus option[value=fertile]').inner_text()=='Фертилен / фертильна'
  p.locator('#field-details-age').fill('38')
  p.locator('#field-text').fill('Женщина, 38 лет, фертильна')
  p.locator('#field-spokenText').fill('Женщина, тридцать восемь лет, фертильна.')
  p.locator('#save').click()
  assert 'соответствует схеме' in p.locator('#status').inner_text(),p.locator('#errors').inner_text()
  with p.expect_download() as ev:
   p.locator('#export').click()
  exported=json.loads(Path(ev.value.path()).read_text())
  prof=next(x for x in exported['cards'] if x['categoryId']=='profession')
  bio=next(x for x in exported['cards'] if x['categoryId']=='biology')
  assert prof['details']=={'occupation':'Техник насосных станций','experienceYears':9}
  assert bio['details']=={'sex':'female','age':38,'reproductiveStatus':'fertile'}
  p.locator('#field-categoryId').select_option('body')
  assert p.locator('#field-details-age').count()==0
  assert p.locator('#field-details-heightCm').input_value()==''
  assert p.locator('#field-details-weightKg').input_value()==''
  assert p.locator('#field-details-bodyType').input_value()==''
  p.locator('#save').click()
  assert 'обязательное поле' in p.locator('#errors').inner_text()
  p.locator('#cancel').click()
  assert p.locator('#field-details-age').input_value()=='38'
  # Test safe new tag and valid export.
  p.get_by_role('button',name='Теги',exact=False).first.click()
  p.locator('#add').click()
  p.locator('#field-id').fill('editor-test')
  p.locator('#field-title').fill('Тест редактора')
  p.locator('#save').click()
  assert 'соответствует схеме' in p.locator('#status').inner_text(),p.locator('#errors').inner_text()
  assert p.locator('#records').get_by_text('Тест редактора',exact=False).count()
  with p.expect_download() as ev:
   p.locator('#export').click()
  f=Path(ev.value.path());data=json.loads(f.read_text());assert any(x['id']=='editor-test' for x in data['tags'])
  # Duplicate ID blocked during local record save.
  p.locator('#add').click();p.locator('#field-id').fill('editor-test');p.locator('#field-title').fill('Другой тег');p.locator('#save').click();assert 'занят' in p.locator('#errors').inner_text()
  p.locator('#cancel').click()
  # Deletion and raw editor.
  p.locator('#records').get_by_text('Тест редактора',exact=False).click();p.locator('#raw').click()
  raw=json.loads(p.locator('#raw-json').input_value());raw['title']='Обновлённый тег';p.locator('#raw-json').fill(json.dumps(raw,ensure_ascii=False));p.locator('#modal-save').click();p.locator('#save').click()
  assert p.locator('#records').get_by_text('Обновлённый тег',exact=False).count()
  p.locator('#delete').click();assert not p.locator('#records').get_by_text('Обновлённый тег',exact=False).count()
  # Broken reference rejected by shared validator at export.
  p.locator('#raw-pack').click()
  raw_pack=json.loads(p.locator('#raw-pack-json').input_value())
  raw_pack['catastrophes'][0]['scene']='unavailable-ref'
  p.locator('#raw-pack-json').fill(json.dumps(raw_pack,ensure_ascii=False))
  p.locator('#modal-save').click()
  assert 'не найден идентификатор' in p.locator('#errors').inner_text()
  p.locator('#export').click()
  assert 'Экспорт недоступен' in p.locator('#status').inner_text()
  # Invalid JSON/refs refused by export, imported valid JSON restores.
  p.locator('#file').set_input_files(str(root/'extension.example.json'));p.wait_for_function("document.querySelector('#status').textContent.includes('соответствует схеме')")
  p.locator('#groups button').filter(has_text='Категории').click();p.locator('#add').click()
  assert p.locator('#category-preset option').count()==11
  p.locator('#category-preset').select_option('personality');assert p.locator('#field-title').input_value()=='Характер'
  p.locator('#cancel').click()
  assert not errors,errors;assert not outgoing,outgoing
  if os.environ.get('QA_SCREENSHOTS'):p.screenshot(path=str(Path(os.environ['QA_SCREENSHOTS'])/('shlyuz-editor-'+str(w)+'.jpg')),quality=85)
  print('PASS',w,'all 11 tabs, example, CRUD, duplicate ID, JSON download/import, raw, category presets, all 10 structured details, blank/switch/save/export; offline')
  c.close()
 b.close()
