const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch();
try{
const page=await browser.newPage({viewport:{width:390,height:844}});
page.setDefaultTimeout(6000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const click=name=>page.getByRole('button',{name,exact:true}).first().click();
const fits=async()=>assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth));
await page.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href);
await page.locator('.explore').click();
await page.waitForFunction(()=>Math.abs(document.querySelector('#how-it-works').getBoundingClientRect().top)<1);
await page.evaluate(()=>window.scrollBy(0,innerHeight/2));
await page.waitForFunction(()=>Number(document.querySelector('#how-it-works').style.getPropertyValue('--cover'))>.4);
await page.evaluate(()=>window.scrollBy(0,-innerHeight/2));
await page.waitForFunction(()=>Number(document.querySelector('#how-it-works').style.getPropertyValue('--cover'))<.05);
await page.evaluate(()=>window.scrollBy(0,innerHeight));
await click('Move to Monday');await click('Mark received');await fits();
await click('Get started');await click('Privacy Policy');await click('Terms');
await page.getByRole('button',{name:/Continue with Google/}).click();
await page.reload();await click('Sign in');await page.getByText('Last used').waitFor();await fits();
console.log('Demo passed');
let signed=false;
await page.route('**/*',async route=>{
const path=new URL(route.request().url()).pathname;
if(path==='/api/me') return route.fulfill({status:signed?200:401,json:signed?{email:'test@example.com',contact:'contact@example.com',agreed:false}:{}});
const name=path==='/'?'/index.html':path;
if(!['/index.html','/style.css','/app.js','/ui.js','/mask.js'].includes(name))return route.abort();
return route.fulfill({path:'../public'+name});
});
async function open(){await page.goto('http://localhost:9898/?invite=sample')}
await open();await click('Privacy Policy');await page.locator('#tester-privacy ul').waitFor();
assert.match(await page.locator('#sign-in').getAttribute('href'),/invite=sample/);
await click('Terms');await fits();
signed=true;await open();await page.locator('#agree-box').waitFor();assert.ok(await page.locator('#agree').isDisabled());
signed=false;await open();await page.locator('#last-google').waitFor();
assert.deepEqual(errors,[]);
console.log('Railway preview passed');
}finally{await browser.close()}
})();

