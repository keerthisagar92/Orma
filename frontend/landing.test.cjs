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
// Sections slide over each other, so tap with the mouse once the page is still.
const tap=async name=>{
  const button=page.getByRole('button',{name,exact:true});
  await button.waitFor();
  await button.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  const box=await button.boundingBox();
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
};
// The page names the problem, the follow-up and what Orma learns.
await page.getByText(/Leads go quiet when follow-ups stop/).waitFor();
await page.getByText(/learns from your corrections/).waitFor();
for(const [name,text] of [['Two days later, no reply',/Shall I come and measure/],['Still no reply',/Decide whether to follow up again/],['See it again',/could you send the room measurements/]]){
  await tap(name);
  await page.getByText(text).waitFor();
  await fits();
}
for(const name of ['Give them two more days','Customer confirms 50 guests']) await tap(name);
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
// Ask Orma follows what is open, and keeps suggesting after each answer.
const chat=page.locator('.orma-chat'),suggest=name=>chat.getByRole('button',{name,exact:true}),last=()=>chat.locator('.exchange').last().innerText();
const nav=name=>page.locator('nav').getByText(name).click(),see=text=>page.getByText(text).first().waitFor();
await click('Ask Orma');assert.equal(await chat.getByLabel('About').inputValue(),'');
await suggest('What should I do next and why?').click();await chat.locator('.exchange').first().waitFor();await page.waitForFunction(()=>/Start here/.test(document.querySelector('.exchange').innerText));
await click('Minimize chat');await nav('Customers');await page.locator('.row').filter({hasText:'Meera Nair'}).first().click();
await click('Ask Orma');assert.match(await chat.getByLabel('About').locator('option:checked').innerText(),/^Meera Nair/);
await suggest('What is still open?').click();await page.waitForFunction(()=>/Still open/.test([...document.querySelectorAll('.exchange')].at(-1).innerText));assert.doesNotMatch(await last(),/Arun|Leela|Dev/);
await chat.getByLabel('About').selectOption({label:'Everything'});assert.equal(await chat.getByLabel('About').inputValue(),'');await click('Minimize chat');
async function tell(text){await nav('Home');await page.getByLabel('Your update').fill(text);await click('Review update')}
const bar=page.locator('.save-bar'),saved=()=>bar.waitFor({state:'detached'});
// What the customer promised is finished by them, so Home and their page say “They did it”. The owner's own promises say “Done”.
await nav('Home');await page.locator('.priority').first().waitFor();
assert.deepEqual([...new Set(await page.locator('.quick-done').allInnerTexts())].sort(),['Done','They did it']);await fits();
// The first tap on Done can be put back.
const rows=await page.locator('.priority').count();
await page.locator('.quick-done').first().click();await see(/^Done: /);assert.ok(await page.locator('.priority').count()<=rows);
await page.locator('.toast.undo').click();await see('Undone. It is open again.');
// Two promises and one finished task are saved with one tap.
await tell('Meera will pay the advance in 3 days and I will send the invoice tomorrow. Arun will send the logo tomorrow. Meera sent the first design.');
await see('Check the details');assert.equal((await bar.innerText()).trim(),'Save all (4)');await fits();
await page.locator('.review input[type=checkbox]').first().uncheck();await page.waitForFunction(()=>/\(3\)/.test(document.querySelector('.save-bar').innerText));
await page.locator('.review input[type=checkbox]').first().check();await click('Save all (4)');await saved();await fits();
// A missing answer in one part stops everything, so nothing is half saved.
await tell('Meera will send the tile sample tomorrow. Arun will send the drawings tomorrow.');await page.getByRole('button',{name:'Edit: Send the drawings'}).click();await page.locator('.review [name="p0.text"]').last().fill('');
await click('Save all (2)');await page.waitForTimeout(300);assert.equal(await page.locator('.review .promise').count(),0);
await page.locator('.review [name="p0.text"]').last().fill('Send the drawings');await click('Save all (2)');await saved();
await tell('Meera asked for a quote by Friday, please draft a reply.');await see('They asked: Send a quote');await see(/can’t draft a reply/);
await page.getByLabel('Yes, I will').check();assert.equal(await page.getByLabel('What',{exact:true}).inputValue(),'Send a quote');assert.ok(await page.getByLabel('Due date',{exact:true}).inputValue());await click('Save');await saved();
await tell('Rohan visited the showroom');await see(/fixed rules/);
// Pasted words are a customer's message, even when they end in a question mark. The name says if they are new.
const paste=(box,text)=>box.evaluate((el,words)=>{el.focus();const data=new DataTransfer();data.setData('text',words);if(el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true})))document.execCommand('insertText',false,words.replace(/\n/g,' '))},text);
await nav('Home');const line=page.getByLabel('Your update');await line.fill('What is due today?');assert.equal(await page.getByRole('button',{name:/Ask instead|Use as update|Ask question/}).count(),0);
// Home only saves updates. A question typed there is handed to the chat, not lost.
await click('Review update');await click('Ask Orma this question');assert.equal(await page.getByLabel('Your question').inputValue(),'What is due today?');await fits();await page.getByLabel('Your question').fill('');await click('Minimize chat');await nav('Home');
await paste(line,'Do you do full home interiors?');await click('Review update');await see('Who is this about?');
await page.getByLabel('Person',{exact:true}).fill('Kavya');await see('New customer: Kavya');await page.getByLabel('Company (optional)').fill('Lotus Cafe');await see('New customer: Kavya, Lotus Cafe');
await page.getByLabel('Company (optional)').fill('');await page.getByLabel('Person',{exact:true}).fill('meera nair');await see('Saved customer: Meera Nair, Willow House');await fits();
// The chat answers questions, so a pasted message is offered as an update. Typing one is not.
const typed=page.getByLabel('Your question'),offer=chat.getByRole('button',{name:'Save this as an update'});
await click('Ask Orma');await typed.fill('What is due?');assert.equal(await offer.count(),0);await typed.fill('');
await paste(typed,'Hi, this is Meera.\nThe price feels a bit high.');await offer.waitFor();await fits();await offer.click();
await see('Saved customer: Meera Nair, Willow House');await chat.waitFor({state:'detached'});assert.match(await page.getByLabel('Customer update').inputValue(),/Meera\.\nThe price/);await fits();
// A follow-up is drafted and waits for the owner, and one tap moves the date.
await nav('Customers');await page.locator('.row').filter({hasText:'Meera Nair'}).first().click();
const wait=page.locator('.promise').filter({has:page.getByRole('heading',{name:'Send measurements'})});
await wait.getByRole('button',{name:/^More/}).click();await wait.getByRole('button',{name:'No longer needed'}).waitFor();assert.equal(await page.getByText(/^(Ask about this|See what happens|Share with customer|Make private|Pause assistant|Add a part)/).count(),0);await wait.getByLabel('Draft message (not sent)').waitFor();assert.equal(await wait.getByRole('button',{name:/^They did it/}).innerText(),'They did it');await wait.getByRole('button',{name:'I sent this message',exact:true}).click();await wait.getByText(/You sent this/).waitFor();
await wait.getByRole('button',{name:/^Move date/}).click();await wait.getByRole('button',{name:'In 2 days'}).click();await see(/^Moved to/);await fits();
// Buttons look small, but on a phone the area that takes the tap is still 44px. One solid button a screen.
const sizes=await page.locator('main button:is(.primary,.outline,.plain)').evaluateAll(list=>list.filter(el=>el.getClientRects().length).map(el=>[el.innerText,el.classList.contains('primary'),el.offsetHeight,parseFloat(getComputedStyle(el,'::after').height)||el.offsetHeight]));
assert.ok(sizes.length>5);for(const [name,,height,tap] of sizes)assert.ok(height<=40||/\n|.{26}/.test(name),name+' is '+height);
if(page.viewportSize().width<=850)for(const [name,,,tap] of sizes)assert.ok(tap>=42,name+' tap area '+tap);
assert.equal(sizes.filter(size=>size[1]).length,1);
// The customer's side, and their answer coming back.
// Promises are chosen for the page in the same place as its link.
// Less common deal actions stay behind one button until they are needed.
for(const name of ['They said yes','Finished','They said no'])assert.ok(!await page.getByRole('button',{name,exact:true}).isVisible(),name+' should wait in the menu');
await page.getByText('Update this deal',{exact:true}).click();await page.getByRole('button',{name:'They said yes',exact:true}).waitFor();await fits();
await page.getByText(/^Share a page with/).click();const tick=page.getByRole('checkbox',{name:/^Call Meera/});assert.ok(!await tick.isChecked());await tick.check();await see('Saved. Your customer can see this promise on the page.');assert.ok(await tick.isChecked());await fits();
await click('Create the link');await click('Preview shared page');await page.getByRole('heading',{name:'Hi, Meera'}).waitFor();await see('Call Meera');await fits();
await click('Yes, go ahead');await see(/Waiting for Anu/);await page.getByRole('button',{name:/^Back to/}).click();await click('Record their yes');await see('Saved. This deal is in progress.');
// A reply saved once is offered again for a similar question.
const ask=page.locator('article').filter({hasText:'Does the quote include installation?'});await ask.getByLabel('Your reply').fill('Yes, installation is included.');await ask.getByRole('button',{name:'I have answered this'}).click();await see(/Orma will use this reply/);
await click('New update');await page.getByText('Who, where from, and language').click();await page.getByLabel('Who is it about?').selectOption({label:'Arun Das, Willow House'});await page.getByLabel('Customer update').fill('Is installation included in the quote?');await click('Read this update');await click('Save');await saved();
await click('Open the customer page');await see(/^Based on your reply to Meera Nair/);assert.equal(await page.getByLabel('Draft reply (not sent)').inputValue(),'Yes, installation is included.');
await nav('Customers');await click('Add customer');await page.getByLabel('Name',{exact:true}).fill('Zoya');await page.getByLabel('Company (optional)').fill('Lotus Cafe');await page.getByLabel(/What are they buying/).fill('Signboard');await click('Save');
await page.getByRole('heading',{name:'Signboard'}).waitFor();await see('Why: Nothing is agreed yet. Add a price or a promise.');await page.getByText('Update this deal',{exact:true}).click();
// With no price and no promise there is nothing to say yes to or finish, but an enquiry can still end.
await page.getByRole('button',{name:'They said no',exact:true}).waitFor();for(const name of ['They said yes','Finished'])assert.equal(await page.getByRole('button',{name,exact:true}).count(),0,name+' with nothing agreed');
await page.getByText('Change title or price',{exact:true}).click();await page.getByLabel('Price of the whole deal').fill('45000');await click('Save');await page.getByRole('button',{name:'They said yes',exact:true}).waitFor();await page.getByRole('button',{name:'Finished',exact:true}).waitFor();
await page.getByLabel('Price of the whole deal').fill('');await click('Save');await see('Add a price or a promise.');
await page.getByText(/^Share a page with/).click();await see('Nothing to agree to yet.');await click('Create the link');await click('Preview shared page');
await see('There is nothing to agree to yet.');assert.equal(await page.getByRole('button',{name:/Yes, go ahead|No, thank you/}).count(),0);await page.getByRole('button',{name:/^Back to/}).click();
await nav('Customers');await click('Companies');assert.match(await page.locator('main').innerText(),/Lotus Cafe\s+1 contact /);
// List is the default view. Switching to the board keeps one row of status buttons and text on the left, and the chosen view stays.
await nav('Deals');assert.equal(await page.getByRole('button',{name:'List',exact:true}).getAttribute('aria-pressed'),'true','List should be default');
await page.getByRole('button',{name:'Board',exact:true}).click();await page.locator('.deal-board-card').first().waitFor();
assert.equal(await page.locator('main button').filter({hasText:/^Needs you/}).filter({visible:true}).count(),1,'one Needs you button');
for(const gap of await page.locator('.deal-board-card').filter({visible:true}).evaluateAll(cards=>cards.map(card=>card.querySelector('strong').getBoundingClientRect().left-card.getBoundingClientRect().left)))assert.ok(gap<20,'card text starts '+gap+' px in');
await fits();await page.locator('.filters button',{hasText:'Talking'}).click();await page.waitForTimeout(400);
assert.equal(await page.getByRole('button',{name:'Board',exact:true}).getAttribute('aria-pressed'),'true','Board should stay chosen');
await page.getByRole('button',{name:'List',exact:true}).click();await page.locator('.filters button',{hasText:'All'}).click();await page.waitForTimeout(400);
assert.equal(await page.getByRole('button',{name:'List',exact:true}).getAttribute('aria-pressed'),'true','List should stay chosen');
// A made-up promise can jump to its due date, so a tester sees the next step without waiting for the day.
await nav('Customers');await page.getByText('Leela Roy').first().click();await click('Jump to due date');await see('Jumped ahead. Review the next step above.');
assert.equal(await page.getByRole('button',{name:/^Jump /}).count(),0);await page.getByText('Why: You promised this for').first().waitFor();await fits();
for(const name of ['Deals','Settings','Home']){await nav(name);await page.getByRole('heading',{level:1}).waitFor();await fits()}
// After something is saved, Home offers an account. Leaving the demo clears it.
await see('Use this with your own customers.');await page.locator('.demo-offer').getByRole('button',{name:'Create account'}).click();await page.getByRole('button',{name:/Continue with Google/}).waitFor();
// The visitor's own business starts empty.
await page.getByRole('button',{name:/Continue with Google/}).click();
await page.locator('[name=owner]').fill('Anu');await page.locator('[name=business]').fill('Cedar Studio');await page.locator('[name=industry]').selectOption('Interior design');await click('Save and continue');
// The guide opens over Home, and Escape closes it.
await page.locator('dialog:modal .tour').waitFor();await fits();await page.keyboard.press('Escape');await page.locator('dialog').waitFor({state:'detached'});
await page.getByRole('heading',{name:'What did you last agree with a customer?'}).waitFor();assert.equal(await page.locator('.brief,.week').count(),0);
assert.ok(await page.locator('.composer').evaluate(el=>el.getBoundingClientRect().bottom<innerHeight-60),'The box is off the first screen');await fits();
await page.reload();await click('Create account');await click('Privacy Policy');await click('Terms');
await page.getByRole('button',{name:/Continue with Google/}).click();
await page.reload();await click('Sign in');await page.getByText('Last used').waitFor();await fits();
console.log('Demo passed');
let signed=false;const counted=[];
await page.route('**/*',async route=>{
const path=new URL(route.request().url()).pathname;
if(path==='/api/me') return route.fulfill({status:signed?200:401,json:signed?{email:'test@example.com',contact:'contact@example.com',agreed:false}:{}});
if(path==='/api/demo-action'){counted.push(route.request().postDataJSON());return route.fulfill({json:{ok:true}})}
const name=path==='/'?'/index.html':path;
if(!['/index.html','/style.css','/app.js','/inter.woff2'].includes(name))return route.abort();
return route.fulfill({path:'../public'+name});
});
async function open(){await page.goto('http://localhost:9898/')}
await open();assert.equal(await page.getByText(/By continuing/).count(),0);await click('Try the demo');await click('Explore Orma');
await page.locator('.brief').waitFor();await fits();assert.equal(await page.locator('.tour').count(),0);
// Each action is counted once in a visit, without any words.
await page.locator('.quick-done').first().click();await page.getByText(/^Done: /).waitFor();await page.locator('.quick-done').first().click();await page.waitForTimeout(300);
assert.deepEqual(counted.map(item=>item.action),['started demo','updated promise']);assert.equal(new Set(counted.map(item=>item.session)).size,1);assert.deepEqual(Object.keys(counted[1]),['session','action']);
await open();await click('Sign in');
assert.match(await page.getByRole('link',{name:/Sign in with Google/}).getAttribute('href'),/^\/auth\/google\?$/);
assert.equal(await page.getByRole('checkbox').count(),0);
await click('Create an account');
const join=page.getByRole('button',{name:/Sign up with Google/});
assert.ok(await join.isDisabled());await fits();
await page.getByRole('checkbox').check();
const sent=page.waitForRequest(/\/auth\/google/);await join.click();
assert.match((await sent).url(),/\/auth\/google\?agreed=2026-/);
await open();await click('Create account');
assert.equal(await page.getByText('Just looking?').count(),0);
// Both are read at the same instant, because the page is still sliding in.
const [terms,privacy]=await page.locator('.policies button[aria-expanded]').evaluateAll(all=>all.map(one=>({name:one.textContent,y:one.getBoundingClientRect().y})));
assert.deepEqual([terms.name,privacy.name],['Terms','Privacy Policy']);
assert.equal(terms.y,privacy.y,'Terms and Privacy Policy are not on one line');
await click('Privacy Policy');await page.getByText('What Orma saves:').waitFor();await page.getByText('Brevo sends it for us').waitFor();await fits();
await click('Terms');await page.getByText(/Keep your own records/).waitFor();await fits();
signed=true;await open();await page.getByRole('checkbox').waitFor();assert.ok(await page.getByRole('button',{name:'Agree and continue'}).isDisabled());
signed=false;await open();await click('Sign in');await page.getByText('Last used').waitFor();
assert.deepEqual(errors,[]);
console.log('Live page passed');
}finally{await browser.close()}
})();
