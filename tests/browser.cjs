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
 const browser=await chromium.launch(process.env.QF_CHROME ? {channel:'chrome'} : {})
 try {
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async route=>{
   const r=route.request()
   const url=new URL(r.url())
   const data=execFileSync(python,['-c',bridge,url.pathname,r.method(),r.headers()['idempotency-key']||''],
    {env,input:r.postDataBuffer()||Buffer.alloc(0),stdio:['pipe','pipe','ignore'],maxBuffer:8000000})
   const contentType=url.pathname==='/'?'text/html':url.pathname.endsWith('.js')?'text/javascript':url.pathname.endsWith('.css')?'text/css':url.pathname.endsWith('.zip')?'application/zip':'application/json'
   await route.fulfill({status:Number(data.subarray(0,3)),body:data.subarray(3),contentType})
  })
  await p.goto('http://localhost:8787/')
  await p.getByText('New run',{exact:false}).click()
  await p.locator('input[name=lots]').fill('17')
  await p.getByText('Run backtest').click()
  await p.getByText(/17 lots/).waitFor()
  assert.equal(await p.locator('#selectRun option').count(),4)
  for (const name of ['research','strategies','lab','replay','compare','agent','runs']){
   await p.locator('nav a[href^="#'+name+'"]').click()
   await p.waitForFunction(k=>document.querySelector('nav .active')?.hash.startsWith('#'+k),name)
   if(name==='compare')await p.locator('#returns svg').waitFor()
  }
  assert.deepEqual(errors,[])
  console.log('All views and a new 17-lot Rust run passed.')
 }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})
