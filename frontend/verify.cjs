const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try {
 for(const width of [390,1366]){
 const p=await browser.newPage({viewport:{width,height:844},reducedMotion:width===1366?'reduce':'no-preference'});
 p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const click=text=>p.getByText(text,{exact:true}).first().click();
 const fits=async()=>assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),await p.locator('h1').first().innerText());
 await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href);

 await click('Quick guide');
 await click('Skip guide');
 await click('Quick guide');
 await click('Pause'); await click('Play'); for(let i=0;i<5;i++) await click('Next');
 await click('Finish');
 await click('Create account');
 await p.getByRole('button',{name:/Continue with Google/}).click();
 await p.waitForSelector('.tour'); await fits(); assert.equal(await p.locator('dialog').count(),0); await click('Skip guide'); await p.getByRole('button',{name:/Try a sample/}).click();
 await p.waitForSelector('.days');
 assert.equal(await p.locator('.days b').count(),7);
 await fits();

 assert.equal(await p.getByText('Quick guide',{exact:true}).count(),0);
 await click('Settings');
 await click('Quick guide');
 await click('Next');
 await click('Back');
 await click('Skip guide');
 await click('Home');
 await p.getByLabel('Update or question').fill('What is on hold?');
 await p.getByRole('button',{name:'Ask question'}).click();
 await p.locator('.exchange').getByText(/Call Meera/).waitFor();
 await p.keyboard.press('Escape');
 await p.getByLabel('Update or question').fill('I will send Meera a quote tomorrow.');
 await p.getByRole('button',{name:'Review update'}).click();
 await p.getByText('Check the details').waitFor();
 await click('Home');
 await click('Waiting');
 await p.getByRole('button',{name:/On hold.*Call Meera/}).click();
 const measurements=p.locator('article').filter({has:p.locator('h2',{hasText:'Send measurements'})});
 await measurements.locator('input[type=date]').fill('2026-12-28');
 await measurements.getByText('Change date').click();
 await click('What changed most recently?');
 assert.match(await p.locator('.latest').innerText(),/26 Dec 2026.*28 Dec 2026/);
 await p.locator('nav').getByText('Home').click();
 await click('Waiting');
 await p.getByRole('button',{name:/On hold.*Call Meera/}).click();
 await measurements.getByText('Mark as done',{exact:true}).click();
 await p.locator('nav').getByText('Home').click();
 assert.equal(await p.locator('.rank5').count(),0);
 await click('Your next steps'); await p.getByRole('button',{name:/Show all/}).click();
 await p.getByRole('button',{name:/Upcoming.*Call Meera/}).waitFor();
 await click('Demo controls'); await click('Next day');
 await p.locator('.row').first().click();
 await click('Facts');
 await p.locator('[name=relationship-note]').fill('Test note');
 assert.equal(await p.locator('nav').getByText('Ask Orma').count(),0);
 await p.getByRole('button',{name:'Ask Orma'}).click();
 await p.getByRole('dialog').getByText(/Call Meera/).waitFor();
 await p.getByLabel('Your question').fill('Any overdue promises?');
 await p.getByRole('button',{name:'Send question'}).click();
 await p.locator('.exchange').nth(1).waitFor();
 await fits();
 await p.getByRole('button',{name:'Minimize chat'}).click();
 assert.equal(await p.locator('[name=relationship-note]').inputValue(),'Test note');
 await click('Save note');
 await p.waitForSelector('.note-saved');
 await fits();
 for(const name of ['Commitments','Customers','Settings','Home']){
 await p.locator('nav').getByText(name,{exact:true}).click();
 await fits();
 }
 assert.deepEqual(errors,[]);
 console.log(width,'passed');
 await p.close();
 }
 } finally {await browser.close()}
})();




