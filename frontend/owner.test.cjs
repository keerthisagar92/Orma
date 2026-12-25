// Exercise the compiled signed-in UI without customer data or external API calls.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
async function exercise(browser,width){
  const page=await browser.newPage({viewport:{width,height:844},reducedMotion:width<500?'no-preference':'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const saved={customers:[],deals:[],promises:[],nextSteps:[],business:null,answers:[],messages:[],reviews:[],style_edits:0,lessons:[],habits:{removed:[],missed:[],wording:[]}};
  let fail=false;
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
    if(route==='/api/business/save')saved.business=request.request().postDataJSON();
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
  await page.locator('[name=owner]').fill('Mira');
  await page.locator('[name=name]').fill('Example');
  await page.locator('[name=industry]').selectOption('Photography');
  await click('Save and continue');
  await see('Hello, Mira');
  await page.locator('.tour').waitFor();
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
  await click('Try a guided example');
  await page.getByText(/proof gallery/i).first().waitFor();
  await click('Home');
  await see('Hello, Mira');
  await page.getByLabel('Update or question').fill('What is due?');
  await click('Ask question');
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
  const client=(id,name,company)=>({id,name,company,details:[],memory:[]});
  const deal=(id,customer_id,value_text,value_amount)=>({id,customer_id,title:'Album '+id,status:'closed',outcome:'won',value_text,value_amount,scope:[]});
  saved.customers=[client('c1','Asha','Sunrise Homes'),client('c2','Ravi','sunrise  homes')];
  saved.deals=[deal('d1','c1','1.2 lakh',120000),deal('d2','c2','INR 500.50',500.5),deal('d3','c2','around 50k',null)];
  await page.goto('http://localhost:9978/?companies=1#customers');
  await click('Companies');
  await see('Sunrise Homes');
  await see('2 contacts ›');
  await page.getByText('Sunrise Homes',{exact:true}).click();
  await page.getByText('Total deal value ₹1,20,500.50, 1 not counted').waitFor();
  await fits();
  await click('Deals');
  await page.getByRole('button',{name:'Completed 3 · ₹1,20,500.50, 1 not counted'}).waitFor();
  assert.deepEqual(errors,[]);
  console.log(width,'owner flow passed');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const width of [390,1366])await exercise(browser,width)}
  finally{await browser.close()}
})();
