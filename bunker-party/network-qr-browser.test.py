"""Invitation shows only the primary address even when virtual alternatives exist."""
import pathlib, subprocess, os
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).parent
script="""import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',ip:null,networkInterfaces:()=>({"Wi-Fi":[{address:"10.22.1.3",family:"IPv4",internal:false}],VPN:[{address:"192.168.22.2",family:"IPv4",internal:false}]})});console.log(s.port);"""
server=subprocess.Popen(['node','--input-type=module','-e',script],cwd=ROOT,stdout=subprocess.PIPE,text=True)
try:
 port=server.stdout.readline().strip()
 assert port.isdigit(),port
 with sync_playwright() as p:
  b=p.chromium.launch(args=['--no-sandbox','--disable-dev-shm-usage'])
  page=b.new_page(viewport={'width':1366,'height':768})
  page.goto('http://127.0.0.1:'+port+'/tv')
  page.wait_for_selector('.approved-stage [data-art=invite] img')
  page.wait_for_function('document.querySelector(".approved-stage [data-art=invite] img")?.complete')
  address=page.evaluate('networkAddress')
  assert address=='http://10.22.1.3:'+port,address
  page.evaluate('()=>{const old=Date.now;Date.now=()=>old()+15000;clock();Date.now=old}')
  assert page.evaluate('networkAddress')==address
  assert page.evaluate('v.urls.length')==1
  assert 'qr0?' in page.locator('.approved-stage [data-art=invite] img').get_attribute('src')
  assert not page.locator('.approved-network-switch').count()
  print('PASS: single stable QR; virtual address absent')
  b.close()
finally:
 server.terminate()
 server.wait(timeout=10)
