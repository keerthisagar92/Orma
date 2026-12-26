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
 await p.waitForTimeout(400);
 // Opening the guide must not shift the page up, out of reach of scrolling.
 assert.ok(await p.locator('.turn-page').first().evaluate(el=>el.getBoundingClientRect().top+scrollY>=-1),'The guide is pushed above the page');
 await click('Skip guide');
 await click('Quick guide');
 await click('Pause'); await click('Play'); for(let i=0;i<5;i++) await click('Next');
 await click('Finish');
 await click('Create account');
 await p.getByRole('button',{name:/Continue with Google/}).click();
 // A new account asks about the business first. The guide waits for Home.
 await p.getByRole('heading',{name:'Tell Orma about your business'}).waitFor(); await fits(); assert.equal(await p.locator('.tour').count(),0);
 await click('Back'); await p.getByRole('button',{name:/Try a sample/}).click();
 await p.waitForSelector('.days');
 assert.equal(await p.locator('.days b').count(),7);
 await fits();

 assert.equal(await p.getByText('Quick guide',{exact:true}).count(),0);
 const nav=name=>p.locator('nav').getByText(name,{exact:true}).click();
 await nav('Settings');
 await click('Quick guide');
 await click('Next');
 await click('Back');
 await click('Skip guide');
 await nav('Home');
 await p.getByRole('button',{name:'Ask Orma',exact:true}).click();await p.getByLabel('Your question').fill('What is on hold?');
 await p.getByRole('button',{name:'Send question'}).click();
 await p.locator('.exchange').getByText(/Call Meera/).waitFor();
 await p.keyboard.press('Escape');
 // Finishing the first step releases the one that waited for it.
 await click('Waiting');
 await p.getByRole('button',{name:/On hold.*Call Meera/}).click();
 const measurements=p.locator('.promise').filter({has:p.getByRole('heading',{name:'Send measurements'})});
 await measurements.getByRole('button',{name:/^Move date/}).click();
 await measurements.getByRole('button',{name:'In 2 days'}).click();
 await p.getByText(/^Moved to/).waitFor();
 assert.match(await p.locator('.customer-note').first().innerText(),/Moved .* → .*Send measurements/);
 await measurements.getByRole('button',{name:'They did it: Send measurements',exact:true}).click();
 await p.getByText('Done: “Send measurements”.').waitFor();
 await nav('Home');
 assert.equal(await p.locator('.rank5').count(),0);
 await click('Your next steps'); await p.getByRole('button',{name:/Show all/}).click();
 await p.getByRole('button',{name:/Upcoming.*Call Meera/}).waitFor();
 await click('Change date (testing only)');
 await p.getByLabel('Test date').fill('2027-12-31');await click('Apply date');
 await p.locator('.rank0').first().waitFor();
 for(const name of ['Deals','Customers','Settings','Home']){
 await nav(name);
 await fits();
 }
 assert.deepEqual(errors,[]);
 console.log(width,'passed');
 await p.close();
 }
 } finally {await browser.close()}
})();




