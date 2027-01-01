import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pl:
 b=pl.chromium.launch(executable_path=os.getenv('CHROME_PATH'))
 p=b.new_page(viewport={'width':1360,'height':940})
 p.on('pageerror',lambda err:print(err))
 p.goto(Path('docs/index.html').resolve().as_uri())
 p.wait_for_timeout(400)
 p.set_viewport_size({'width':390,'height':844})
 p.set_default_timeout(3500)
 def click(label):p.get_by_role('button',name=label,exact=True).click()
 def flow():
  click("New claim")
  p.locator('[name=amount]').fill('1234')
  click('Create claim')
  click('Mark missing docs received')
  click('Start review')
  click('Complete review')
  p.locator('.done').wait_for()
  if p.viewport_size['width']<1021:click('Close details')
  p.reload()
  p.locator('.item').first.wait_for()
  assert '₹1,234' in p.locator('.item').first.inner_text()
  click('Activity')
  assert p.locator('.events button').count()>=4
  click('Policy library')
  p.locator('.book input').fill('hospital stay')
  click('Search')
  assert '2.2' in p.locator('.answer').inner_text()
  click('Claims')
  with p.expect_download() as d:click('Export CSV')
  assert '1234' in d.value.path().read_text()
 p.select_option('.mobileFilter','incomplete')
 assert p.locator('.item').count()==2
 flow()
 print('browser demo passed')
 import sys,os,tempfile
 from fastapi.testclient import TestClient
 from main import app
 temp=tempfile.TemporaryDirectory()
 os.environ['CLAIMS_DB']=temp.name+'/test.sqlite'
 client=TestClient(app)
 def route(r):
  req=r.request
  res=client.request(req.method,req.url.replace('http://local.test',''),content=req.post_data,headers={'content-type':'application/json'})
  r.fulfill(status=res.status_code,body=res.content,content_type=res.headers['content-type'])
 p.route('http://local.test/**',route)
 p.set_viewport_size({'width':1350,'height':950})
 p.goto('http://local.test/')
 flow()
 print('FastAPI UI passed')
