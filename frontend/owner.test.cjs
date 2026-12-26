// Exercise the compiled signed-in UI without customer data or external API calls.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
async function exercise(browser,width){
  const page=await browser.newPage({viewport:{width,height:844},reducedMotion:width<500?'no-preference':'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const saved={customers:[],deals:[],promises:[],nextSteps:[],changes:[],business:null,answers:[],messages:[],reviews:[],style_edits:0,lessons:[],habits:{removed:[],missed:[],wording:[]}};
  let fail=false;const added=[],asked=[];
  await page.addInitScript(()=>{
    window.played=[];
    const synth=Object.assign(new EventTarget(),{
      getVoices:()=>[{lang:"en-IN",localService:true}],
      speak:line=>window.played.push(line.text),cancel:()=>{}
    });
    Object.defineProperty(window,'speechSynthesis',{value:synth});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){window.stopped=true}}]})}});
    window.MediaRecorder=class{
      static isTypeSupported(){return true}
      start(){this.state="recording"}
      stop(){this.state="inactive";this.ondataavailable({data:"demo"});this.onstop()}
    };
  });
  await page.route('**/*',async request=>{
    const url=new URL(request.request().url());
    const route=url.pathname;
    if(['/','/app.js','/style.css','/inter.woff2'].includes(route))return request.fulfill({path:path.join(__dirname,'../public',route==='/'?'index.html':route)});
    if(route==='/api/customers/add'){added.push(request.request().postDataJSON());return request.fulfill({status:201,json:{customerId:'c1',dealId:null}})}
    if(route==='/api/business/save')saved.business=request.request().postDataJSON();
    if(route==='/api/ask')asked.push(request.request().postDataJSON());
    if(route==='/api/ask'&&fail)return request.fulfill({status:503,json:{error:'Temporarily unavailable'}});
    const json={'/api/me':{email:'tester@example.com',agreed:true,voice:true},'/api/overview':saved,'/api/business/save':{},'/api/ask':{answer:'No overdue promises.',promises:[]},'/api/transcribe':{text:'What is due?'},'/api/welcomed':{},'/api/usage':{used:{updates:0,voice_notes:0,spoken:0},free:{updates:20,voice_notes:10,spoken:5},resets:'2027-01-01'}}[route];
    // No Sarvam here, so replies fall back to the device voice.
    if(route==='/api/speech')return request.fulfill({status:503,json:{error:'Unavailable'}});
    if(!json){errors.push(route);return request.abort()}
    return request.fulfill({json});
  });
  const button=name=>page.getByRole('button',{name,exact:true}).first();
  const click=name=>button(name).click();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),'Overflow at '+page.url());
  const see=text=>page.getByText(text,{exact:true}).first().waitFor();
  await page.goto('http://localhost:9978/');
  await see('Let’s set up your business');
  await fits();
  // Business details come before Orma's own screens.
  assert.equal(await page.locator('nav,.chat-trigger').count(),0);
  // Only three things are asked before Home. The rest waits in Settings.
  assert.equal(await page.locator('form :is(input,select):visible').count(),3);
  await page.locator('[name=owner]').fill('Mira');
  await page.locator('[name=name]').fill('Example');
  await page.locator('[name=industry]').selectOption('Photography');
  await click('Save and continue');
  await see('Hello, Mira');
  // The guide opens over Home, not inside it.
  await page.locator('dialog:modal .tour').waitFor();
  assert.equal(await page.locator('.content .tour').count(),0);
  assert.ok(await page.locator('dialog').evaluate(el=>{const box=el.getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight&&el.scrollHeight<=el.clientHeight}),'The guide does not fit the screen');
  await fits();
  await click('Skip guide');
  assert.equal(await button('Quick guide').count(),0);
  await click('Settings');
  await click('Quick guide');
  await click('Pause');
  await click('Next');await click('Next');
  const tour=page.locator('.tour');
  await tour.getByText('Needs you',{exact:true}).waitFor();
  assert.equal(await tour.locator('.tour-record').count(),3);
  await fits();
  await click('Next');
  await tour.getByText('Search customers').waitFor();
  assert.equal(await tour.locator('.tour-record').count(),3);
  await click('Play');
  await tour.getByText('Private note').waitFor();
  await click('Skip guide');
  await click('Home');
  await page.getByRole('heading',{name:'What did you last agree with a customer?'}).waitFor();
  assert.equal(await page.locator('.brief,.week').count(),0);
  // A new owner's Deals page says what to do instead of showing nothing.
  await click('Deals');await see('No deals yet. Choose New deal to get started.');await click('Home');
  // One way to see an example, and it is marked as made up.
  assert.equal(await page.getByRole('button',{name:/^Try: /}).count(),0);
  await click('See an example');
  await page.getByText(/proof gallery/i).first().waitFor();
  await click('Home');
  await see('Hello, Mira');
  await click('Ask Orma');await page.getByLabel('Your question').fill('What is due?');
  await click('Send question');
  await see('No overdue promises.');
  await click('Read aloud');await click('Stop');
  await page.getByLabel('Spoken replies').selectOption('smart');
  await click('Dictate question');
  await see('Listening…');
  await click('Cancel');
  assert.equal(await page.getByLabel('Your question').inputValue(),'');
  await click('Dictate question');
  await see('Listening…');
  await click('Stop');
  await page.waitForFunction(()=>window.stopped);
  await page.waitForFunction(()=>document.querySelector('[aria-label="Your question"]').value);
  await click('Send question');
  await page.waitForFunction(()=>window.played.length===2);
  await click('Stop');
  await page.getByLabel('Your question').fill('What is due?');
  await click('Send question');
  await page.locator('.exchange').nth(2).getByText('No overdue promises.').waitFor();
  assert.equal(await page.evaluate(()=>window.played.length),2);
  await page.evaluate(()=>{speechSynthesis.getVoices=()=>[];speechSynthesis.dispatchEvent(new Event('voiceschanged'))});
  await click('Read aloud');
  await page.getByText(/No matching offline voice/).waitFor();
  await page.getByText(/No matching offline voice/).click();
  fail=true;
  await page.getByLabel('Your question').fill('Who is waiting?');
  await click('Send question');
  await see('Temporarily unavailable');
  await fits();
  await click('Minimize chat');
  for(const link of ['Deals','Customers','Settings']){
    await click(link);await page.getByRole('heading',{name:link,exact:true}).waitFor();await fits();
  }
  await click('Saved answers and learning');
  await see('Saved answers');
  await click('Back');
  // Details typed before there were choices are kept, and choices come back as they were saved.
  Object.assign(saved.business,{services:'Weddings, Drone films',area:'Fort Kochi, by appointment',hours:'Mon to Fri, mornings'});
  await page.reload();await click('Business profile');
  assert.ok(await page.getByLabel('Weddings').isChecked());assert.equal(await page.getByLabel('Other services').inputValue(),'Drone films');
  const kept=await page.locator('form').evaluate(form=>Object.fromEntries(new FormData(form)));
  assert.deepEqual([kept.services,kept.area,kept.hours],['Weddings, Drone films','Fort Kochi, by appointment','Mon to Fri, mornings']);
  Object.assign(saved.business,{services:'',area:'Kochi and online',hours:'Every day, 9:30 am to 6 pm'});
  await page.reload();await click('Settings');await click('Business profile');
  assert.equal(await page.getByLabel('City',{exact:true}).inputValue(),'Kochi');assert.equal(await page.getByLabel('Opens').inputValue(),'09:30');assert.equal(await page.getByLabel('Closes').inputValue(),'18:00');
  await fits();await click('Back');
  await see('Voice on this device');
  await page.reload();
  await click('Home');
  await see('Hello, Mira');
  assert.equal(await page.locator('.tour').count(),0);
  saved.business=null;
  await page.goto("http://localhost:9978/?retry=1");
  await click("Skip for now");
  await page.locator(".tour").waitFor();
  await click("Skip guide");
  await see("Set up my business");
  // Company names stay whole, spacing and capitals do not split a company, and deal totals add up.
  saved.business={owner:'Mira',name:'Example',industry:'Photography'};
  const client=(id,name,company)=>({id,name,company,details:[],memory:[],warnings:[]});
  const deal=(id,customer_id,value_text,value_amount)=>({id,customer_id,title:'Album '+id,status:'closed',outcome:'won',value_text,value_amount,scope:[]});
  saved.customers=[client('c1','Asha','Sunrise Homes'),{...client('c2','Ravi','sunrise  homes'),drafts_paused:true}];
  saved.deals=[deal('d1','c1','1.2 lakh',120000),deal('d2','c2','INR 500.50',500.5),deal('d3','c2','around 50k',null)];
  await page.goto('http://localhost:9978/?companies=1#customers');
  await click('Companies');
  await see('Sunrise Homes');
  await see('2 contacts ›');
  await page.getByText('Sunrise Homes',{exact:true}).click();
  await page.getByText('Total deal value ₹1,20,500.50, 1 not counted').waitFor();
  await fits();
  await click('Deals');
  await page.getByRole('button',{name:'Closed 3 · ₹1,20,500.50, 1 not counted'}).waitFor();
  // Adding by button and by typing. The same person is asked about before anything is sent.
  await click('Customers');await click('Add customer');
  await page.getByLabel('Name',{exact:true}).fill('asha');await click('Save');
  await see('Is this someone you’ve already saved?');assert.equal(added.length,0);await fits();
  await click('Yes, Asha, Sunrise Homes');await page.getByRole('heading',{name:'Asha'}).waitFor();
  assert.equal(added[0].customerId,'c1');
  await click('New deal');await see('Asha, Sunrise Homes');
  await page.getByLabel('What are they buying?').fill('Album');await page.getByLabel('Price (optional)').fill('45k');await click('Save');
  await page.getByRole('heading',{name:'Asha'}).waitFor();
  assert.deepEqual([added[1].customerId,added[1].deal,added[1].value,added[1].amount],['c1','Album','45k',45000]);
  await click('Home');await page.getByLabel('Your update').fill('Add a new customer Rohan from Lotus Cafe');await click('Review update');
  assert.equal(await page.getByLabel('Company (optional)').inputValue(),'Lotus Cafe');await fits();
  await click('Save');await page.getByRole('heading',{name:'Asha'}).waitFor();
  assert.deepEqual([added[2].customerId,added[2].person,added[2].company],[undefined,'Rohan','Lotus Cafe']);
  await click('Home');await click('Ask Orma');await page.getByLabel('Your question').fill('lets start a deal with ravi');await click('Send question');
  await see('Ravi, sunrise homes');
  // A question from a customer page or a deal says what it is about, and the next one carries the last answer.
  await page.goto('http://localhost:9978/?ask=1#customer/c1');await page.getByRole('heading',{name:'Asha'}).waitFor();
  assert.equal(await page.locator('aside').getByText('New update').count(),0);await button('New update').waitFor();await fits();
  assert.equal(await page.getByText(/^(Pause|Resume) assistant/).count(),0);
  // Someone paused before the button went away can still be switched back on.
  await page.goto('http://localhost:9978/?ask=1#customer/c2');await button('Resume assistant').waitFor();
  await page.goto('http://localhost:9978/?ask=1#customer/c1');await page.getByRole('heading',{name:'Asha'}).waitFor();
  const about=page.getByLabel('About');
  await click('Ask Orma');assert.equal(await about.inputValue(),'customer/c1');
  fail=false;asked.length=0;await click('What is still open?');await page.locator('.exchange').getByText('No overdue promises.').waitFor();
  await page.getByLabel('Your question').fill('And after that?');await click('Send question');await page.locator('.exchange').nth(1).getByText('No overdue promises.').waitFor();await fits();
  assert.deepEqual(asked.map(body=>[body.about,body.earlier.length]),[[{customerId:'c1'},0],[{customerId:'c1'},1]]);
  await about.selectOption({label:'Asha, Sunrise Homes · Album d1'});await fits();
  await click('What is still open?');await page.locator('.exchange').nth(2).getByText('No overdue promises.').waitFor();
  assert.deepEqual([asked[2].about,asked[2].earlier],[{dealId:'d1'},[]]);
  await about.selectOption({label:'Everything'});await page.getByLabel('Your question').fill('What is due?');await click('Send question');await page.locator('.exchange').nth(3).getByText('No overdue promises.').waitFor();
  assert.deepEqual([asked[3].about,asked[3].earlier],[null,[]]);
  assert.deepEqual(errors,[]);
  console.log(width,'owner flow passed');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const width of [390,1366])await exercise(browser,width)}
  finally{await browser.close()}
})();
