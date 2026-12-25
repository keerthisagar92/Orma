import assert from 'node:assert/strict';
import {priorityContext} from './agreements.mjs';
assert.match(priorityContext({label:'On hold',due:'2026-12-29',today:'2026-12-27',reason:'Waiting for Measure'}).reason,/Measure/);
assert.equal(priorityContext({label:'Upcoming',due:'2026-12-29',today:'2026-12-27',completed:'Measure',owner:true}).ready,true);
assert.equal(priorityContext({label:'Overdue',due:'2026-12-25',today:'2026-12-27',owner:true}).lateDays,2);

// Only words about the future make a promise. News updates a saved promise, and anything else is a note.
const {readNews}=await import('./promise-draft.js');
const {industries,workspace}=await import('./industries.mjs');
const saved=workspace(industries[0],'2026-12-25').records;
const news=text=>readNews(text,saved);
assert.deepEqual(news('Meera sent the first design'),{customer:0,task:0});
assert.deepEqual(news('Meera sent measurements.'),{customer:0,task:1});
assert.deepEqual(news('I called Meera'),{customer:0,task:2});
assert.deepEqual(news('I shared the wood samples with Arun'),{customer:1,task:0});
assert.deepEqual(news('First design is done'),{customer:0,task:0});
assert.deepEqual(news('Meera has not sent the first design yet'),{customer:0,task:-1});
assert.deepEqual(news('Meera liked the first design'),{customer:0,task:-1});
assert.deepEqual(news('Meera prefers light oak'),{customer:0,task:-1});
assert.deepEqual(news('Rohan visited the showroom'),{customer:-1,task:-1});
for(const text of ['I will send Meera a quote tomorrow.','Meera promised to send measurements on Friday','I’ll call Arun','Send quote to Meera tomorrow']) assert.equal(news(text),null,text);
assert.equal(readNews('Meera sent the first design',[]),null);

// A whole-message request opens the Add form. Anything with more in it stays an update.
const {readAddRequest,draftPromise}=await import('./promise-draft.js');
const request=(name='',company='',title='',deal=false)=>({deal,name,company,title});
assert.deepEqual(readAddRequest('Add a new customer Rohan'),request('Rohan'));
assert.deepEqual(readAddRequest('add customer rohan das from Lotus Cafe.'),request('Rohan Das','Lotus Cafe'));
assert.deepEqual(readAddRequest('Can you add a new customer called Rohan?'),request('Rohan'));
assert.deepEqual(readAddRequest('Add Rohan as a customer'),request('Rohan'));
assert.deepEqual(readAddRequest('Rohan is a new customer'),request('Rohan'));
assert.deepEqual(readAddRequest('New customer: Rohan'),request('Rohan'));
assert.deepEqual(readAddRequest('add a customer'),request());
assert.deepEqual(readAddRequest('lets start a deal with meera'),request('Meera','','',true));
assert.deepEqual(readAddRequest('Let’s start a new deal with Meera Nair for a kitchen'),request('Meera Nair','','Kitchen',true));
assert.deepEqual(readAddRequest('New deal for Meera'),request('Meera','','',true));
for(const text of ['','Meera sent the first design','I will add a new customer Rohan tomorrow','New customer visited today','Rohan is a new customer. He wants a kitchen',
  'New customer Rohan will send measurements','Meera agreed to the deal','What deals are open?','Add 2 lakh to the deal','Rohan is a new customer and wants a quote']) assert.equal(readAddRequest(text),null,text);
const drafted=draftPromise('Rohan from Lotus Cafe will send the logo on 2026-12-30','2026-12-25');
assert.deepEqual([drafted.name,drafted.company,drafted.tasks[0][0]],['Rohan','Lotus Cafe','Send the logo']);
assert.equal(draftPromise('Meera Nair will send the logo','2026-12-25').name,'Meera Nair');

// Words meant for Orma are left out, so the date before them survives. A request for a quote becomes something to send.
const {leaveOutRequests}=await import('./promise-draft.js');
const read=text=>{const {name,asked,tasks:[[action,due,customer]]}=draftPromise(leaveOutRequests(text).text,'2026-12-26');return [name,action,due,customer,Boolean(asked)]};
assert.deepEqual(read('Meera will send the measurements on Friday. Please draft a reply.'),['Meera','Send the measurements','2027-01-01',true,false]);
assert.deepEqual(read('Meera asked for a quote by Friday, please draft a reply.'),['Meera','Send a quote','2027-01-01',false,true]);
assert.deepEqual(read('I promised Meera a quote by Friday. Please draft a reply.'),['Meera','Send a quote','2027-01-01',false,false]);
assert.deepEqual(read('Meera Nair wants the final quote tomorrow and please write a reply to her'),['Meera Nair','Send the final quote','2026-12-27',false,true]);
assert.deepEqual(read('I promised Meera a discount'),['Meera','Give a discount','',false,false]);
assert.deepEqual(leaveOutRequests('Please draft a reply.'),{text:'',left:true});
for(const text of ['I will write a reply to Meera tomorrow','Meera will call and write a message to Arun','Meera asked for a quote by Friday.']) assert.deepEqual(leaveOutRequests(text),{text,left:false});
for(const text of ['Meera asked for a quote by Friday','I promised Meera a quote by Friday.']) assert.equal(news(text),null,text);
for(const text of ['Meera wants a matte finish','Meera needs more time']) assert.deepEqual(news(text),{customer:0,task:-1},text);

// Dates anywhere in a sentence, and days without a year.
const {findDate}=await import('./promise-draft.js');
const when=text=>{const {date,time,rest}=findDate(text,'2026-12-26');return [date,time,rest]};
assert.deepEqual(when('send the plan by 5 January at 4 pm'),['2027-01-05','16:00','send the plan']);
assert.deepEqual(when('call Meera in 3 days'),['2026-12-29',null,'call Meera']);
assert.deepEqual(when('open on 20 January 2028'),['2028-01-20',null,'open']);
assert.deepEqual(when('pay on 31 February'),[null,null,'pay']);
assert.deepEqual(when('send the 3 designs'),[null,null,'send the 3 designs']);
console.log('Agreement checks passed');
