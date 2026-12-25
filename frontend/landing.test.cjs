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
assert.ok(await page.locator('#how-it-works').evaluate(el=>el.offsetHeight<innerHeight));
for(const name of ['Give them two more days','Customer confirms 50 guests']){
  const button=page.getByRole('button',{name,exact:true});
  await button.waitFor();
  await button.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  const box=await button.boundingBox();
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
}
await page.getByText(/The customer confirmed 50 guests/).waitFor();
await click('6 pm');
await click('Use 6 pm again');
await page.getByText(/You chose 6 pm/).waitFor();
await click('Reset example');
await click('7 pm');
await click('Use 7 pm again');
await page.getByText(/You chose 7 pm/).waitFor();
await fits();
await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
await page.getByRole('button',{name:'Try the demo'}).last().click();
await page.getByLabel('Sample industry').selectOption({label:'Catering'});
await click('Explore Orma');
await page.locator('.brief').waitFor();
await fits();
await page.reload();await click('Try the demo');await click('Explore Orma');
async function tell(text){await page.locator('nav').getByText('Home').click();await page.getByLabel('Update or question').fill(text);await click('Review update')}
await tell('Meera sent the first design');
await page.getByRole('heading',{name:'Send first design'}).waitFor();
assert.equal(await page.getByText('Promise 1').count(),0);await fits();
await click('Yes, mark as done');
await page.locator('.latest summary').click();
assert.match(await page.locator('.latest').innerText(),/Send first design · Kept/);
assert.equal(await page.getByRole('heading',{name:'Send first design'}).count(),0);
await tell('Meera prefers light oak');await click('Save as a note');
await page.locator('.latest summary').click();
assert.match(await page.locator('.latest').innerText(),/Meera prefers light oak/);
await tell('Rohan visited the showroom');await page.getByLabel('Who is this about?').selectOption({label:'Arun Das'});await click('Save as a note');
await page.getByRole('heading',{name:'Arun Das'}).waitFor();
await tell('Meera sent the first design again');await click('It’s a new promise');await page.getByText('Promise 1').waitFor();
await page.reload();await click('Create account');await click('Privacy Policy');await click('Terms');
await page.getByRole('button',{name:/Continue with Google/}).click();
await page.reload();await click('Sign in');await page.getByText('Last used').waitFor();await fits();
console.log('Demo passed');
let signed=false;
await page.route('**/*',async route=>{
const path=new URL(route.request().url()).pathname;
if(path==='/api/me') return route.fulfill({status:signed?200:401,json:signed?{email:'test@example.com',contact:'contact@example.com',agreed:false}:{}});
const name=path==='/'?'/index.html':path;
if(!['/index.html','/style.css','/app.js','/inter.woff2'].includes(name))return route.abort();
return route.fulfill({path:'../public'+name});
});
async function open(){await page.goto('http://localhost:9898/?invite=sample')}
await open();await click('Try the demo');await click('Explore Orma');
await page.locator('.brief').waitFor();await fits();
await open();await click('Sign in');
assert.match(await page.getByRole('link',{name:/Sign in with Google/}).getAttribute('href'),/invite=sample/);
assert.equal(await page.getByRole('checkbox').count(),0);
await click('Create an account');
const join=page.getByRole('button',{name:/Sign up with Google/});
assert.ok(await join.isDisabled());await fits();
await page.getByRole('checkbox').check();
const sent=page.waitForRequest(/\/auth\/google/);await join.click();
assert.match((await sent).url(),/invite=sample&agreed=2026-/);
await open();await click('Create account');
await page.getByText(/^Privacy Policy:/).click();await page.getByText('What Orma saves:').waitFor();
await page.getByText('Terms',{exact:true}).click();await fits();
signed=true;await open();await page.getByRole('checkbox').waitFor();assert.ok(await page.getByRole('button',{name:'Agree and continue'}).isDisabled());
signed=false;await open();await click('Sign in');await page.getByText('Last used').waitFor();
assert.deepEqual(errors,[]);
console.log('Live page passed');
}finally{await browser.close()}
})();

