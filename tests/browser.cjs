// Exercise the UI against the actual offline request handler over stdio.
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
const { strict: assert } = require('node:assert')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const env = {...process.env,QF_RUNS:fs.mkdtempSync(path.join(os.tmpdir(),'qf-test-'))}
const python = process.env.PYTHON || 'python'
const bridge = "import sys;sys.path.insert(0,'tests');from test_http import request;status,data=request(sys.argv[1],sys.argv[2],sys.stdin.buffer.read(),sys.argv[3]);sys.stdout.buffer.write(str(status).encode()+data)"
async function main(){
 execFileSync(python,['python/research.py','seed'],{env})
 const browser=await chromium.launch({
  channel:process.env.QF_CHROME?'chrome':undefined,
  args:['--disable-background-networking','--disable-component-update','--host-resolver-rules=MAP * ~NOTFOUND']
 })
 try {
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async route=>{
   const r=route.request()
   const url=new URL(r.url())
   if(url.origin!=='http://localhost:8787')return route.abort()
   const data=execFileSync(python,['-c',bridge,url.pathname,r.method(),r.headers()['idempotency-key']||''],
    {env,input:r.postDataBuffer()||Buffer.alloc(0),stdio:['pipe','pipe','ignore'],maxBuffer:8000000})
   const contentType=url.pathname==='/'?'text/html':url.pathname.endsWith('.js')?'text/javascript':url.pathname.endsWith('.css')?'text/css':url.pathname.endsWith('.zip')?'application/zip':'application/json'
   await route.fulfill({status:Number(data.subarray(0,3)),body:data.subarray(3),contentType})
  })
  await p.goto('http://localhost:8787/')
  p.setDefaultTimeout(12000)
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.getByRole('button',{name:'Explore a backtest'}).click()
  const [chosen]=await p.locator('#strategyPick').selectOption({index:1})
  await p.locator('#jump[href^="#replay/'+chosen+'/"]').waitFor()
  const heat=p.locator('#heat')
  assert.equal(await heat.locator('i').count(),744)
  await heat.press('ArrowDown')
  const target=(await p.locator('#jump').getAttribute('href')).split('/').at(-1)
  await heat.press('Enter')
  await p.locator('#seek').waitFor()
  assert.equal(await p.locator('#seek').inputValue(),target)
  await p.goto('http://localhost:8787/#start')
  await p.locator('#enterLab').click()
  await p.locator('.runlist tbody tr').first().waitFor()
  await p.getByLabel('Expand volatility surface').click()
  await p.locator('dialog[open] canvas').waitFor()
  const before=await p.locator('#sample').textContent()
  await p.locator('#mountain').press('ArrowRight')
  await p.waitForFunction(old=>document.querySelector('#sample').textContent!==old,before)
  await p.keyboard.press('Escape')
  await p.locator('.vista canvas').waitFor()
  await p.locator('#window').selectOption('48')
  await p.getByLabel('Play surface').click()
  await p.getByLabel('Pause surface').click()
  await p.locator('.openRun').click()
  await p.locator('#stage svg').waitFor()
  assert.equal(await p.locator('#stage rect').count(),337)
  await p.getByRole('button',{name:'3D'}).click()
  assert.equal(await p.locator('#stage rect').count(),145)
  await p.locator('.plot .switch button').nth(1).click()
  await p.locator('#metric svg').waitFor()
  await p.locator('.plot .switch button').nth(2).click()
  assert.match(await p.locator('#stage').innerText(),/Drawdown/)
  await p.locator('.plot .switch button').first().click()
  await p.getByLabel('Side',{exact:true}).selectOption('sell')
  await p.getByLabel('Filter ledger').fill('sell')
  assert.match(await p.locator('#records tbody tr').first().innerText(),/SELL/)
  const row=p.locator('#records tbody tr').nth(1)
  const index=await row.getAttribute('data-id')
  await row.click()
  assert.match(await p.locator('#detail').innerText(),/Partial fill/)
  assert.equal(await p.locator('.marker circle').count(),1)
  await p.locator('#detail a').click()
  await p.locator('#seek').waitFor()
  assert.equal(await p.locator('#seek').inputValue(),index)
  await p.locator('header .primary').click()
  await p.locator('input[name=lots]').fill('17')
  await p.getByText('Start simulation').click()
  await p.getByText('17 lots',{exact:true}).first().waitFor()
  assert.equal(await p.locator('#selectRun option').count(),4)
  for (const name of ['research','strategies','lab','replay','book','portfolio','compare','agent','runs']){
   const selector='nav a'
   await p.locator(selector+'[href^="#'+name+'"]').first().click()
   await p.locator('.page-'+name).waitFor()
   if(name==='portfolio'){
    await p.locator('#growth svg').waitFor()
    await p.locator('#split').press('ArrowLeft')
    await p.getByText('20 days',{exact:true}).waitFor()
    const href=await p.locator('#evidence').getAttribute('href')
    const report=JSON.parse(decodeURIComponent(href.split(',')[1]))
    assert.equal(report.training_marks,480)
    assert.equal(report.times.length,264)
    assert.equal(report.rows.length,4)
    await p.locator('#beta').selectOption(await p.locator('#alpha').inputValue())
    await p.getByText('Choose two different runs.').waitFor()
    assert.equal(await p.locator('#evidence').getAttribute('href'),null)
   }
   if(name==='book'){
    await p.locator('#advance').click()
    assert.equal(await p.locator('#clock').inputValue(),'60')
    assert.equal(await p.locator('.depthbar').count(),20)
    await p.locator('#resume').click()
    await p.waitForFunction(()=>Number(document.querySelector('#clock').value)>60)
    await p.locator('#resume').click()
   }
   if(name==='compare'){
    await p.locator('#returns svg').waitFor()
    await p.getByRole('button',{name:'7D'}).click()
    await p.locator('#returns svg').hover()
    assert.equal(await p.locator('#risk output').isVisible(),true)
    assert.equal(await p.locator('#results table').first().locator('tbody tr').count(),3)
   }
  }
  await p.setViewportSize({width:390,height:844})
  await p.locator('#stage svg').waitFor()
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[])
  console.log('All views and a new 17-lot Rust run passed.')
 }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
