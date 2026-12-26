// The owner's steps: connect WhatsApp in Settings, then review or dismiss forwarded messages on Home.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const promise={ref:'N1',person:'Meera',company:null,deal:null,customerId:null,text:'Send the quote',owed_by:'owner',request:true,date_text:'tomorrow',due_date:'2030-01-02',due_time:null,price_text:null,price_words:null,evidence:'send the quote tomorrow',certainty:'firm',learned:[],like_left_out:[],english:{action:'Send the quote',date_text:'tomorrow',price_text:null}};
const found={language:'English',promises:[promise],details:[],deal_news:[],questions:[],notes:[],scope:[],updates:[]};
async function exercise(browser,width){
  const page=await browser.newPage({viewport:{width,height:844}});page.setDefaultTimeout(8000);
  const errors=[],sent=[];page.on('pageerror',error=>errors.push(error.message+(error.stack??'').split('\n').slice(1,5).join(' ')));
  let linked=null;
  const item=(id,text,more)=>({id,text,found:{...found,promises:[]},created_at:'2026-12-26T09:00:00Z',...more});
  const saved={customers:[{id:'c9',name:'Asha',company:'Lotus Cafe',details:[]}],deals:[],promises:[],nextSteps:[],changes:[],business:{owner:'Mira',name:'Example',industry:'Photography'},answers:[],messages:[],reviews:[],style_edits:0,lessons:[],habits:{removed:[],missed:[],wording:[]},
    inbox:[item('m1','Meera: please send the quote tomorrow',{found}),item('m2','Please create new customer Rohan, he wants a kitchen'),item('m3','Good morning'),item('m4','Can you send the quote tomorrow?',{customer_id:'c9',found:{...found,promises:[{...promise,person:null}]}})]};
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()).pathname,body=route.request().method()==='POST'?route.request().postDataJSON():null;
    if(['/','/app.js','/style.css','/inter.woff2'].includes(url))return route.fulfill({path:path.join(__dirname,'../public',url==='/'?'index.html':url)});
    if(body)sent.push([url,body]);
    if(url==='/api/inbox/done')saved.inbox=saved.inbox.filter(entry=>entry.id!==body.id);
    if(url==='/api/whatsapp/unlink')linked=null;
    const json={'/api/me':{email:'tester@example.com',agreed:true,welcomed:true,voice:false,whatsapp:{linked}},'/api/overview':saved,'/api/inbox/done':{ok:true},'/api/whatsapp/link':{code:'482913',number:'15550008578'},'/api/whatsapp/unlink':{ok:true},
      '/api/confirm':{promises:[],customerId:'c1'},'/api/customers/add':{customerId:'c1',dealId:null},'/api/usage':{used:{updates:0,voice_notes:0,spoken:0},free:{updates:20,voice_notes:10,spoken:5},resets:'2027-01-01'}}[url];
    if(!json){if(!/manifest|icon/.test(url))errors.push(url);return route.abort()}
    return route.fulfill({json});
  });
  const button=name=>page.getByRole('button',{name,exact:true}).first(),nav=name=>page.locator('nav').getByText(name).click();
  const fits=async()=>assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),'Overflow at '+page.url());
  const shot=name=>process.env.SHOTS&&page.screenshot({path:`${process.env.SHOTS}/wa-${name}-${width}.png`});
  await page.goto('http://localhost:9979/');
  // Every waiting message is shown, not only the first.
  await page.getByRole('heading',{name:'4 messages from WhatsApp'}).waitFor();assert.equal(await page.locator('.wa-inbox article').count(),4);
  assert.notEqual(await page.locator('.wa-inbox article').first().evaluate(node=>getComputedStyle(node).borderTopWidth),'0px','The page has no styles');
  await fits();await shot('home');
  // The customer tapped on WhatsApp is shown here and already chosen in Review.
  const picked=page.locator('.wa-inbox article').last();await picked.getByText(/^Asha, Lotus Cafe · Forwarded/).waitFor();
  await picked.getByRole('button',{name:'Review'}).click();await page.getByRole('heading',{name:'Saved customer: Asha, Lotus Cafe'}).waitFor();assert.equal(await page.getByText('Who is this about?').count(),0);await fits();
  assert.ok(await page.locator('.found-short button').first().evaluate(node=>{const words=document.createRange();words.selectNodeContents(node);return words.getClientRects().length===1}),'“Edit” is split over two lines');await page.waitForTimeout(400);await shot('picked');
  await page.getByText('Yes, I will',{exact:true}).click();await page.locator('.save-bar button').click();await page.waitForFunction(()=>!document.querySelector('.save-bar'));
  assert.equal(sent.find(([url])=>url==='/api/confirm')[1].customerId,'c9');sent.length=0;
  await nav('Home');await page.getByRole('heading',{name:'3 messages from WhatsApp'}).waitFor();
  // It was read when it came, so “tomorrow” keeps its day and the AI is not asked again.
  await button('Review').click();await page.getByRole('heading',{name:'Check the details'}).waitFor();await fits();await page.waitForTimeout(500);await shot('review');
  assert.ok(await page.getByRole('heading',{name:'Check the details'}).evaluate(node=>node.getBoundingClientRect().top<innerHeight/2),'The details start off screen');
  await page.getByText('Yes, I will',{exact:true}).click();
  assert.ok((await page.locator('.review input').evaluateAll(inputs=>inputs.map(input=>input.value))).includes('2030-01-02'),'“tomorrow” lost its day');
  assert.equal(sent.filter(([url])=>url==='/api/read-update').length,0);assert.ok(saved.inbox.some(entry=>entry.id==='m1'),'It waits until something is saved');
  await page.locator('.save-bar button').click();await page.waitForFunction(()=>!document.querySelector('.save-bar'));
  assert.ok(sent.some(([url])=>url==='/api/confirm'));assert.ok(!saved.inbox.some(entry=>entry.id==='m1'));
  // “Create a new customer” opens the Add form with the name filled in.
  await nav('Home');await page.getByRole('heading',{name:'2 messages from WhatsApp'}).waitFor();
  await button('Review').click();assert.equal(await page.getByLabel('Name',{exact:true}).inputValue(),'Rohan');
  await button('Save').click();await page.waitForFunction(()=>location.hash==='#customer/c1');assert.deepEqual(saved.inbox.map(entry=>entry.id),['m3']);
  await nav('Home');await page.getByRole('heading',{name:'1 message from WhatsApp'}).waitFor();await button('Dismiss').click();await page.locator('.wa-inbox').waitFor({state:'detached'});
  await nav('Settings');await button('Connect WhatsApp').click();await page.getByText('LINK 482913',{exact:true}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Open WhatsApp'}).getAttribute('href'),'https://wa.me/15550008578?text=LINK%20482913');await fits();await shot('settings');
  linked='2117';await button('I’ve sent it').click();await page.getByText('Connected to your number ending 2117.').waitFor();await fits();
  await button('Disconnect').click();await button('Connect WhatsApp').waitFor();
  assert.deepEqual(errors,[]);await page.close();
}
(async()=>{const browser=await chromium.launch();try{await Promise.all([390,1366].map(width=>exercise(browser,width)));console.log('WhatsApp flow passed')}finally{await browser.close()}})().catch(error=>{console.error(error);process.exit(1)});
