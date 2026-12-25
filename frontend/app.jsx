import {DealFilters, statusNames} from "./deal-filters.jsx";
import {AddForm, Directory} from "./companies.jsx";
import {similarCustomers} from "../src/deals.js";
import { findMemoryRule, learnFromReply, memoryIntent } from "./memory.mjs";
import { answerAbout } from "./assistant.js";
import { draftPromise, leaveOutRequests, localDate, readAddRequest, readNews } from "./promise-draft.js";
import React, { useEffect, useState as state } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { Minus, House, BookOpen, Users, Brain, ArrowRight, ArrowLeft, Mic, Plus, Check, ChevronRight, Lock, Send, Eye, EyeOff, Trash2, Clock, Leaf, RotateCcw, PenLine, CalendarDays, MessageCircle } from "lucide-react";
import {blocker,choices,priorities} from "./agreements.mjs";
import {suggestQuestions} from "./ask.mjs";
// The live site fills this in. Without it, everything here is the made-up demo.
export const Site=React.createContext(null);
export const firstExample="Meera will send the measurements on Friday";
export function Composer({dictate,submit,recording=false,placeholder="Share an update or ask a question…",example}) {
  const input=React.useRef(null);
  const [text,setText]=state("");
  const [choice,setChoice]=state("");
  const spoken=React.useRef(false);
  const value=text.trim();
  const add=choice ? null : readAddRequest(value);
  const question=choice ? choice==="question" : !add && (/[?？]$|^(what|when|why|who|where|how|which|show|list|any|do i|did i|have i|can you)\b/i.test(value) || /(?:ആര്|ആരാണ്|എന്ത്|എന്താണ്|എപ്പോൾ|എപ്പോഴാണ്|എങ്ങനെ|कौन|क्या|कब|என்ன|எப்போது|ಯಾರು|ಯಾವಾಗ|ఎప్పుడు|ఎవరు)(?:[ ?]|$)/u.test(value));
  function edit(next){
    setText(next);
    if(!next.trim()) setChoice("");
  }
  return <form className="composer" onSubmit={e=>{e.preventDefault();if(value&&!recording){submit(value,question,spoken.current);spoken.current=false;edit("")}}}>
    <div className="compose-line">
      <input ref={input} aria-label="Update or question" readOnly={recording} placeholder={placeholder} value={text} onChange={e=>{spoken.current=false;edit(e.target.value)}}/>
      {dictate && <button type="button" title="Dictate" aria-label="Dictate" onClick={()=>dictate(words=>{spoken.current=true;edit([value,words].filter(Boolean).join(" "))})}><Mic/></button>}
      {value && !recording && <button type="submit" className="primary" aria-label={question?"Ask question":"Review update"} title={question?"Ask question":"Review update"}><ArrowRight/></button>}
    </div>
    {value && <div className="intent"><span>{add?(add.deal?"Start a deal":"Add a customer"):question?"Ask a question":"Review before saving"}</span>
      <button type="button" onClick={()=>setChoice(question?"update":"question")}>{question?"Use as update":"Ask instead"}</button></div>}
    {example && !value && <button type="button" className="plain" onClick={()=>{edit(example);input.current.focus()}}>Try: “{example}”</button>}
  </form>
}
export function TestDate({today, baseline, change, live=false, sample=false}) {
  const active = today !== baseline;
  return <details className="test-date" data-active={active}>
    <summary>{active ? "Testing only · " + date(today) : "Change date (testing only)"}</summary>
    <p>{live ? "Preview Home priorities and the week only. Saved dates, reminders and Ask Orma still use the real date." : "This changes the day used in this demo, including new updates."}</p>
    <form key={today} className="actions" onSubmit={event=>{
      event.preventDefault();
      change(event.currentTarget.elements.preview.value);
      event.currentTarget.closest("details").open=false;
    }}>
      <label>Test date<input name="preview" type="date" required min="0001-01-01" max="9999-12-31" defaultValue={today}/></label>
      <button type="submit" className="outline">Apply date</button>
      <button type="button" className="plain" onClick={event=>{
        change(baseline);
        event.currentTarget.closest("details").open=false;
      }}>{sample ? "Reset to sample date" : "Back to today"}</button>
    </form>
  </details>
}
export function Brief({items,today,open,rows=priorities(items,today)}) {
  const [filter,setFilter]=state("All");
  const [expanded,expand]=state(false);
  const urgent=rows.filter(r=>r.rank<=2).length;
  const shown=rows.filter(r=>filter==="All" || (filter==="Waiting" ? r.rank>=4 : r.rank<4));
  return <section className="brief">
    <div className="brief-title"><Elephant/><div>
      <small>Today’s priorities</small>
      <h2>{urgent ? urgent+" "+(urgent===1?"item needs":"items need")+" your attention" : "You’re caught up for today"}</h2>
    </div></div>
    {!!rows.length && <Counts rows={rows}/>}
    {!!rows.length && <div className="actions">{["All","Your next steps","Waiting"].map(f=>
      <button key={f} className="plain" aria-pressed={filter===f} onClick={()=>{setFilter(f);expand(false)}}>{f}</button>)}</div>}
    {(expanded?shown:shown.slice(0,4)).map(r=>
      <button key={r.id+r.action+r.label} className="priority" onClick={()=>open(r.id)}>
        <span className={"tag rank"+r.rank}>{r.label}</span>
        <span><strong>{r.name} · {r.action}</strong><em>{r.reason}</em></span>
        <span>{r.due && date(r.due).slice(0,-5)} <ChevronRight size={16}/></span>
      </button>)}
    {!shown.length && <p>{rows.length?"Nothing in this view.":"No open promises. Type what you agreed in the box above."}</p>}
    {shown.length>4 && <button className="plain" onClick={()=>expand(!expanded)}>{expanded?"Show fewer":"Show all "+shown.length}</button>}
  </section>;
}

function LinkPromise({record,task,change}) {
  const options=choices(record,task);
  const blocked=blocker(record,task);
  if(!options.length && !task[5]) return null;
  return <div className="link-promise">
    <label>What needs to happen first?
      <select value={task[5]||""} onChange={e=>change(e.target.value)}>
        <option value="">Nothing required</option>
        {record.tasks.filter(t=>options.includes(t)||t[0]===task[5]).map(t=>
          <option key={t[0]} value={t[0]}>{t[2]?record.name:"You"} · {t[0]}</option>)}
      </select>
    </label>
    {task[5] && <p>{!blocked?"✓ Prerequisite kept":blocked[4]?"Closed without confirmation. Review this link.":blocked[1]>task[1]?"Date conflict. The prerequisite is due later.":"On hold until this promise is kept."}</p>}
  </div>
}
function Scene() {
  return <svg className="scene" viewBox="0 0 480 510" aria-hidden="true">
<defs><clipPath id="arch"><path d="M65 415V194a175 175 0 0 1 350 0v221Z" /></clipPath><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#f5d7ab" /><stop offset="1" stopColor="#fffae2" /></linearGradient></defs>
<g clipPath="url(#arch)"><path fill="url(#sky)" d="M0 0h480v450H0z" /><circle cx="282" cy="143" r="46" fill="#e78d53" />
<path d="M0 237Q85 171 199 222T480 175V430H0" fill="#c4c9a5" /><path d="M0 256Q90 200 228 262T500 193V430H0" fill="#89a48b" />
<path d="M0 291Q148 247 263 291L480 252V440H0" fill="#e3e4c8" />
{[...Array(14)].map((_, i) => <path key={i} stroke="#fffbe5" strokeWidth="2" d={"M" + (120 + i * 79 % 224) + " " + (302 + i * 6) + "h" + (20 + i % 4 * 14)} />)}
<path d="M300 296v-48l39-32 33 32h43v48" fill="#fff1ca" /><path d="M285 253l51-41h65l48 41h-81l-32-30-37 30" fill="#ad5839" /><path d="M321 296v-36h19v36m38-11v-21h20v21" fill="#315847" />
<g fill="#1f5746">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} transform={"translate(106 147) rotate(" + i * 45 + ")"} d="M0 0Q34-46 105-5Q65-15 41-6L45-15 32-5Z" />)}<path d="M110 145Q61 226 81 347H58Q55 205 110 145M423 270Q324 341 257 348L445 440Z" /></g>
<path d="M178 121q10-4 17 6 3-11 16-12m-7-21q8-4 14 4 3-9 13-10" stroke="#355747" strokeWidth="3" fill="none" /></g>
<ellipse cx="247" cy="432" rx="223" ry="23" fill="#dddbbe" />
<g fill="#296347">{[0, 1, 2, 3, 4].map((i) => <path key={i} fill={i % 2 ? "#54835c" : "#174738"} transform={"translate(94 365) rotate(" + (i * 31 - 66) + ")"} d="M0 0Q-43-54 2-122Q42-50 0 0" />)}</g>
<path d="M49 345h90l-13 83H63Z" fill="#bb603e" /><path d="M45 340h98v17H45" fill="#dc8453" />
<path d="M138 442l52-68 176 17-36 73Z" fill="#194737" /><path d="M146 433l46-61q47-8 80 10 49-5 91 6l-39 67q-38-13-88-6-43-22-90-16" fill="#fff9e6" stroke="#c6b590" strokeWidth="2" />
<path d="M272 382l-36 67m-44-52 49 5m-57 6 48 5m56-12 48 6m-54 5 43 6" stroke="#b9b597" strokeWidth="2" />
<path d="M273 441l72-51" stroke="#bd7132" strokeWidth="7" />
<path d="M418 371c53-23 40 44-2 30" stroke="#fcf1d2" strokeWidth="10" fill="none" /><path d="M356 359h71q0 70-36 70t-35-70" fill="#fff4db" /><ellipse cx="391" cy="359" rx="35" ry="8" fill="#804927" stroke="#fff4db" strokeWidth="4" />
</svg>;
}
function PromiseExample(){
  return <div className="agreement">
    <div className="exchange">
      <p><b>Maya</b>I’ll confirm the guest count tomorrow. Could you send the menu?</p>
      <p><b>You</b>Of course. I’ll send it today.</p>
    </div>
    <div className="agreement-title"><Elephant/> What you agreed</div>
    <div className="sample-line"><span>Send Maya the menu</span><strong>Today</strong></div>
    <div className="sample-line"><span>Maya confirms guest count</span><strong>Tomorrow</strong></div>
  </div>
}
const pageLabel=name=>name==="Memory"?"Settings":name;
const nav = { Home: House, Deals: BookOpen, Customers: Users, Memory: Brain };
import {industries,workspace} from "./industries.mjs";
const money = (n) => n ? "₹" + Number(n).toLocaleString("en-IN") : "Price pending";
// A customer can say yes or no only to a price or a shared promise.
const hasOffer = x => Boolean(x.price) || x.tasks.some(t => t[3]);
const date = (d) => (/* @__PURE__ */ new Date(d + "T12:00")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const overviewEntrance = {
  hidden: {},
  visible: { transition: { delayChildren: 0.06, staggerChildren: 0.09 } }
};
const panelEntrance = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: "easeOut" } }
};

export function OrmaChat({open,setOpen,conversation,ask,question,setQuestion,dictate,rows,about,askAll,voice,busy=false,mood=""}) {
  const spoken=React.useRef(false);
  const trigger=React.useRef(null);
  const input=React.useRef(null);
  const log=React.useRef(null);
  // Only questions asked about the same thing count as already asked.
  const prompts=suggestQuestions(rows,about,conversation.filter(reply=>reply.about===about?.key).map(reply=>reply.prompt));
  const suggestions=prompts.map(prompt=><button type="button" key={prompt} disabled={busy||!!voice?.phase} onClick={()=>ask(prompt)}>{prompt}</button>);
  function close(){
    setOpen(false);
    trigger.current?.focus({preventScroll:true});
  }
  useEffect(()=>{
    if(!open) return;
    input.current?.focus({preventScroll:true});
    function escape(e){if(e.key==="Escape") close()}
    document.addEventListener("keydown",escape);
    return ()=>document.removeEventListener("keydown",escape);
  },[open]);
  useEffect(()=>{
    if(open && log.current) log.current.scrollTop=log.current.scrollHeight;
  },[open,conversation,about?.key]);
  return <>
    <button ref={trigger} data-mood={mood} className="chat-trigger" title="Ask Orma" aria-label="Ask Orma" aria-expanded={open} aria-haspopup="dialog" onClick={()=>setOpen(true)} hidden={open}>
      <Elephant/><MessageCircle size={18}/>
    </button>
    <AnimatePresence>{open && <motion.section data-mood={mood} className="orma-chat" role="dialog" aria-label="Ask Orma"
      initial={{opacity:0,y:12,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:10,scale:.97}} transition={{duration:.18}}>
      <header><Elephant/><strong>Ask Orma</strong>{voice && <select title="Spoken replies on this device" aria-label="Spoken replies" value={voice.mode} onChange={e=>voice.changeMode(e.target.value)}><option value="silent">Silent</option><option value="smart">Smart voice</option><option value="always">Always speak</option></select>}<button aria-label="Minimize chat" title="Minimize" onClick={close}><Minus/></button></header>
      <div className="chat-log" ref={log} role="log" aria-label="Conversation">
        {!conversation.length && <div className="welcome-chat">
          <p>What would you like to know about {about?about.label:"your customers or promises"}?</p>{suggestions}</div>}
        {conversation.map((reply,index)=>{const {prompt,summary,lines}=reply;return (<div className="exchange" key={index}>
          <p>{prompt}</p><div>{summary}
          {!!lines?.length && <ul>{lines.map((line,i)=><li key={i}>{line}</li>)}</ul>}</div>
        {voice?.controls(reply)}</div>)})}
        {!!conversation.length && !busy && <div className="welcome-chat" role="group" aria-label="Suggested questions">{suggestions}</div>}
      </div>
      {about && <p className="chat-about"><span>About: <strong>{about.label}</strong></span><button type="button" onClick={()=>{askAll();input.current.focus()}}>Ask about everything</button></p>}
      {voice?.indicator}
      <form onSubmit={e=>{e.preventDefault();if(!busy&&!voice?.phase){ask(question,spoken.current);spoken.current=false}input.current.focus()}}>
        <input ref={input} aria-label="Your question" placeholder="Ask a question…" value={question} readOnly={!!voice?.phase} disabled={busy} onChange={e=>{spoken.current=false;setQuestion(e.target.value)}} required/>
        {dictate && <button disabled={busy} type="button" aria-label="Dictate question" title="Dictate" onClick={()=>dictate(words=>{spoken.current=true;setQuestion(words)})}><Mic/></button>}
        <button type="submit" aria-label="Send question" title="Send" disabled={busy||!!voice?.phase||!question.trim()}><Send/></button>
      </form>
    </motion.section>}</AnimatePresence>
  </>;
}

const methodKey="orma.demo.lastMethod";
function previousMethod(){
  try { return localStorage.getItem(methodKey) } catch { return null }
}
function Policies(){
  const site=React.useContext(Site);
  const [policy,setPolicy]=state("");
  if(site) return <site.Policies/>;
  return <div className="policies">
    By continuing, you agree to our {["Terms","Privacy Policy"].map((name,i)=><React.Fragment key={name}>
      {!!i && " and "}<button type="button" aria-expanded={policy===name} onClick={()=>setPolicy(policy===name?"":name)}>{name}</button>
    </React.Fragment>)}.
    {policy && <section key={policy}>
      <b>{policy} · Interactive demo</b>
      {policy==="Terms"?<>
        <p>Use fictional names, messages and credentials only. This demo simulates sign-in, customer replies and reminders. It does not create an account or send messages.</p>
        <p>Review the suggested actions, dates and amounts yourself. Keep your own records. Reloading clears your workspace.</p>
      </>:<>
        <p>The demo keeps your workspace in this tab until you reload. It stores your last sign-in method on this device so it can label it next time. It does not save your password.</p>
        <p>Dictation may send audio to your browser’s speech service. When hosted online, Orma may send customer questions and saved answers to its matching service. The downloaded demo skips this matching request.</p>
      </>}
      <button type="button" onClick={()=>setPolicy("")}>Close</button>
    </section>}
  </div>
}
function Story({begin}){
  const first=React.useRef(null);
  useEffect(()=>{
    const root=first.current.parentElement;
    const pages=Array.from(root.children);
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    let frame;
    function draw(){
      frame=0;
      const top=root.getBoundingClientRect().top;
      const heights=pages.map(page=>page.offsetHeight);
      let edge=top;
      pages.forEach((page,i)=>{
        edge+=heights[i];
        // Pin the outgoing section briefly while the next one slides over it.
        const span=Math.min(innerHeight,heights[i]);
        const distance=Math.max(0,Math.min(1,(edge-heights[i])/innerHeight));
        page.style.setProperty("--enter",Math.max(0,(distance-.52)/.48).toFixed(3));
        const cover=motion.matches || !pages[i+1]?0:Math.min(1,Math.max(0,1-edge/span));
        page.style.setProperty("--pin",span-heights[i]+"px");
        page.style.setProperty("--cover",cover.toFixed(3));
        page.toggleAttribute("data-faded",cover>.65);
      });
    }
    function schedule(){if(!frame) frame=requestAnimationFrame(draw)}
    function reveal(e){
      const page=e.target.closest(".turn-page");
      if(page && e.target.matches(":focus-visible") && Number(page.style.getPropertyValue("--cover"))>.05)
        window.scrollTo(0,scrollY+root.getBoundingClientRect().top+pages.slice(0,pages.indexOf(page)).reduce((y,p)=>y+p.offsetHeight,0));
    }
    const observer=new ResizeObserver(schedule);
    pages.forEach(page=>observer.observe(page));
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule);
    root.addEventListener("focusin",reveal);
    motion.addEventListener("change",schedule);
    draw();
    return ()=>{
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      root.removeEventListener("focusin",reveal);
      motion.removeEventListener("change",schedule);
    };
  },[]);
  const [step,setStep]=state(0);
  const [lesson,setLesson]=state(0);
  const [evening,setEvening]=state("");
  return <>
    <section className="turn-page" ref={first} id="how-it-works"><div className="story-row">
      <div><h2>One conversation.<br/>Two promises.</h2>
        <p>Paste a chat or describe a call. Orma picks out what each of you agreed to so you can check the dates before saving.</p>
      </div>
      <PromiseExample />
    </div></section>
    <section className="turn-page quote-example"><div className="story-row">
      <div><h2>Can I send the quote yet?</h2>
        <p>Maya needs two more days to confirm the guest count. Try moving her deadline and see what happens to yours.</p></div>
      <div className="story-card interactive">
        <div aria-live="polite" key={step}>
          <div className="sample-line"><b>Guest count</b><span>{step===1 && <s>Tomorrow</s>} {["Tomorrow","In 3 days","50 guests"][step]}</span></div>
          <div className="story-answer"><Elephant/><p>{["Send the menu today. You can work out the price once you know how many guests are coming.","Send the menu today as planned. The quote can wait until Maya confirms the guest count in three days.","The customer confirmed 50 guests. You can now price the menu for 50 and send your quote."][step]}</p></div>
        </div>
        <button className="primary" onClick={()=>setStep((step+1)%3)}>{["Give them two more days","Customer confirms 50 guests","Try again"][step]}<ArrowRight/></button>
      </div>
    </div></section>
    <section className="turn-page"><div className="story-row">
      <div><h2>What time is “evening” for you?</h2>
        <p>Choose the same time twice for an evening call. The next time you say “evening”, Orma suggests your usual time. You can always change it.</p></div>
      <div className="story-card interactive">
        <small>{["First call","Another customer","Next time"][lesson]}</small>
        <div aria-live="polite" key={lesson}>
          <blockquote>{["“I’ll call this evening to discuss the menu.”","“I’ll call this evening to check the guest count.”","“I’ll call this evening to go over the quote.”"][lesson]}</blockquote>
          {lesson===0 && <p>When would you like to make this call?</p>}
          {lesson===1 && <p>You picked {evening} for the first call. Use that time again?</p>}
          {lesson===2 && <div className="story-answer"><Elephant/><p>You chose {evening} for your last two evening calls. I suggest <strong>{evening}</strong> for this one too.</p></div>}
        </div>
        {lesson===0 ? <div className="actions">{["6 pm","7 pm"].map(time=><button key={time} className="primary" onClick={()=>{setEvening(time);setLesson(1)}}>{time}</button>)}</div>
          : <button className="primary" onClick={()=>setLesson(lesson===1?2:0)}>{lesson===1?"Use "+evening+" again":"Reset example"}<ArrowRight/></button>}
      </div>
    </div></section>
    <footer className="turn-page"><div className="story-end"><h2>Try Orma for yourself.</h2>
      <p>Explore a sample business without signing in.</p>
      <button className="primary" onClick={begin}>Try the demo <ArrowRight/></button>
      <Policies/>
    </div></footer>
  </>
}
export function Elephant() {
  return <svg className="elephant" viewBox="0 0 100 92" aria-hidden="true">
    <g fill="#327663" stroke="#194d40" strokeWidth="3">
      <path className="ear" d="M38 23C7 -4 -5 34 9 58Q20 77 37 57Z"/>
      <path d="M62 23C93 -4 105 34 91 58Q80 77 63 57Z"/>
      <path fill="#81b99a" d="M20 43C20 3 80 3 80 43Q80 66 57 68Q50 70 43 68Q20 66 20 43Z"/>
    </g>
    <path className="elephant-eyes" fill="#214e3e" d="M33 42a3.5 4.5 0 1 0 7 0a3.5 4.5 0 1 0 -7 0M60 42a3.5 4.5 0 1 0 7 0a3.5 4.5 0 1 0 -7 0"/>
    <path stroke="#f3c189" strokeWidth="5" strokeLinecap="round" d="M30 51h6m28 0h6"/>
    <g className="trunk" fill="none" strokeLinecap="round">
      <path d="M50 56Q46 92 70 75" stroke="#194d40" strokeWidth="17"/>
      <path d="M50 54Q46 92 70 75" stroke="#81b99a" strokeWidth="12"/>
      <path d="M47 61h5m-5 6h5" stroke="#407863" strokeWidth="2"/>
    </g>
    <path fill="#e9a855" d="M50 18Q48 2 67 3Q65 19 50 18"/>
  </svg>
}

function GuideRecords({industry,customers,after}){
  const names=industry.people;
  const count=customers && after?1:3;
  return <>
    <b>{customers?"Customers":"Deals"}</b>
    {customers?<div className="tour-search">{after?names[0].split(" ")[0]:"Search customers"}</div>:
      <div className="tour-filters"><span className="chosen">All 3</span><span>Needs you 1</span></div>}
    <div className="tour-records">
      {names.slice(0,count).map((name,i)=><div className="tour-record" key={name}>
        {customers && <b>{name.split(" ").map(x=>x[0]).join("")}</b>}
        <div><strong>{name}</strong>
          <span>{industry.jobs[i]}{!customers && " · "+money(industry.prices[i])}</span></div>
        {customers?<ChevronRight size={14}/>:<em>{["Needs you","Waiting for customer","In progress"][i]}</em>}
      </div>)}
      {count===1 && <div className="tour-detail"><b>Private note</b><br/>{industry.notes[0]}</div>}
    </div>
  </>
}
const sceneSeconds=4;
const chapters=["Capture & review","Today’s priorities","Deals","Customers","Saved answers"];
const duration=chapters.length*sceneSeconds;
function Film({time,industry}){
  const reduced=useReducedMotion();
  const index=Math.min(chapters.length-1,Math.floor(time/sceneSeconds));
  const phase=time-index*sceneSeconds;
  const first=industry.people[0].split(" ")[0];
  const action=industry.actions[0], waiting=industry.waiting;
  const message="I’ll "+action.toLowerCase()+" today. "+first+" will "+waiting.toLowerCase()+" tomorrow.";
  const caption=[
    "Type or speak. Check both promises before saving.",
    "See what’s due today and what you’re waiting for.",
    "Spot which jobs need you and which are waiting on customers.",
    "Find a customer’s projects and preferences before you call.",
    "Orma drafts replies from saved answers. You decide what to send."
  ][index];
  const after=phase>=1.85;
  const typed=text=>reduced?text:text.slice(0,Math.ceil(text.length*Math.min(1,phase/1.45)));
  const row=(label,text,day)=><div className="tour-task"><b>{label}</b><span>{text}</span><strong>{day}</strong></div>;
  return <>
    <div className="film product-film" aria-hidden="true">
      <div className="film-head">Orma <span>{industry.jobs[0]} · Demo</span></div>
      <div key={index} className="tour-screen" data-preview={index} style={{"--tap":phase>=1.5 && !after?1:0}}>
        {index===0 && !after && <>
          <b>New update</b>
          <div className="tour-note">{typed(message)}{!after && "▏"}</div>
          <div className="tour-input"><Mic size={17}/>Type or speak<ArrowRight size={16}/></div>
        </>}
        {index===0 && after && <>
          <b>{industry.people[0]} · Review</b>
          {row("You",action,"Today")}
          {row(first,waiting,"Tomorrow")}
          <div className="tour-save">Save <ArrowRight size={14}/></div>
        </>}
        {index===1 && <>
          <b>Home</b>
          <div className="tour-filters"><span className={!after?"chosen":""}>Your next steps</span><span className={after?"chosen":""}>Waiting</span></div>
          <div className="tour-focus" key={String(after)}><small>{after?"Waiting for "+first:"Due today"}</small>
            <strong>{after?waiting:action}</strong><span>{after?"Expected tomorrow":"You promised "+first+" this today."}</span>
          </div>
        </>}
        {(index===2||index===3) && <GuideRecords industry={industry} customers={index===3} after={after}/>}
        {index===4 && <>
          <div className="tour-query">{industry.faq[0]}</div>
          <div className="tour-assistant"><Elephant/><b>Draft reply · Not sent</b></div>
          <div className="tour-note">{reduced?industry.faq[1]:industry.faq[1].slice(0,Math.max(0,Math.ceil((phase-.5)*38)))}</div>
        </>}
      </div>
    </div>
    <div className="guide-caption" aria-live="polite" aria-atomic="true">
      <small>{index+1} of {chapters.length} · {chapters[index]}</small>
      <p className="caption">{caption}</p>
    </div>
  </>;
}
export function Guide({close,industry}) {
  const [time,seek]=state(0);
  const [playing,play]=state(true);
  const panel=React.useRef(null);
  useEffect(()=>{ panel.current.scrollIntoView({block:matchMedia('(max-width:850px)').matches?'start':'nearest'}); },[]);

  useEffect(()=>{
    if(!playing) return;
    let previous=performance.now();
    const timer=setInterval(()=>{
      const now=performance.now();
      const delta=Math.min(.15,(now-previous)/1000);
      previous=now;
      if(!document.hidden) seek(t=>Math.min(duration,t+delta));
    },40);
    return ()=>clearInterval(timer);
  },[playing]);
  useEffect(()=>{if(time>=duration) play(false)},[time]);
  return <section ref={panel} className="tour" aria-label="Orma video guide">
      <div className="line"><b>Orma in 20 seconds</b><button className="plain" onClick={close}>{time>=duration?"Finish":"Skip guide"}</button></div>
      <Film time={time} industry={industry}/>
      <input type="range" aria-label="Playback position in seconds" min="0" max={duration} step=".1" value={time} onChange={e=>seek(+e.target.value)}/>
      <div className="line">
        <button className="primary" onClick={()=>{if(time>=duration){seek(0);play(true)}else play(!playing)}}>{time>=duration?"Replay":playing?"Pause":"Play"}</button>
        <span>0:{String(Math.floor(time)).padStart(2,"0")} / 0:{duration}</span>
        <button className="plain" onClick={()=>seek(Math.max(0,(Math.floor(time/sceneSeconds)-1)*sceneSeconds))}>Back</button>
        <button className="plain" onClick={()=>seek(Math.min(duration,(Math.floor(time/sceneSeconds)+1)*sceneSeconds))}>Next</button>
      </div>
    </section>;
}
function Counts({rows}){
  const count=(...labels)=>rows.filter(row=>labels.includes(row.label)).length;
  const overdue=count("Overdue");
  return <p className="counts">{count("Today","Overdue","Follow up","Check status")} due today{overdue>0 && " ("+overdue+" overdue)"} · {count("Waiting","On hold")} waiting · {count("Upcoming","No date","Quiet")} pending</p>;
}
export function Week({items,today}) {
  const open = items.flatMap(x => x.tasks).filter(t => !t[4]);
  const days = Array.from({length:7}, (_,i) => {
    const day = new Date(Date.parse(today)+i*86400000).toISOString().slice(0,10);
    const tasks = open.filter(t => t[1]===day);
    return {day, total:tasks.length, owner:tasks.filter(t=>!t[2]).length};
  });
  const peak = Math.max(1,...days.map(d=>d.total));
  const late = open.filter(t=>t[1] && t[1]<today).length;
  return <article className="week">
    <div className="section-heading"><h2>Promises due over 7 days</h2>
      <span><i/>You <i className="client"/>Customers</span>
    </div>
    <div className="days">
      {days.map(({day,total,owner},i)=>{
        const label = date(day)+", you "+owner+", customers "+(total-owner);
        return <div key={day+":"+owner+":"+total} role="img" aria-label={label} title={label} style={{"--delay":i*45+"ms"}}>
          <b>{total}</b>
          <div className="stack" style={{height:total/peak*52}}>
            <div className="client" style={{flex:total-owner}}/>
            <div style={{flex:owner,background:"#21614c"}}/>
          </div>
          <span>{i ? date(day).slice(0,-5) : "Today"}</span>
        </div>
      })}
    </div>
    {late>0 && <small>{late} overdue before today</small>}
  </article>
}
export function Feedback({message,clear}) {
  const success = /saved|recorded|moved|closed/i.test(message);
  useEffect(()=>{
    if (!success) return;
    const timer=setTimeout(()=>clear(""),3600);
    return ()=>clearTimeout(timer);
  },[message,clear,success]);
  return <AnimatePresence>{message && <motion.div className="toast-wrap" key={message}
    initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:6}}>
    <button className="toast" onClick={()=>clear("")} style={success?{}:{background:"#ffe4ad"}}>
      {success && <Check/>}<span role="status">{message}</span> ×
    </button>
  </motion.div>}</AnimatePresence>
}
export function App() {
  const site=React.useContext(Site);
  const reduceMotion = useReducedMotion();
  const [noteSave, setNoteSave] = state(0);

  const selectionTransition = reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 };
  const rowFeedback = reduceMotion ? {} : { whileTap: { scale: 0.985 } };

  let [page, P] = state(site?.startPage || "Welcome"), [items, I] = state([]), [id, J] = state(0), [mode, M] = state(""), [owner, O] = state("Anu"), [biz, B] = state(""), [note, N] = state(""), [draft, D] = state(null), [msg, S] = state(""), [query, Q] = state(""), [filter, F] = state("all"), [tab, T] = state("Now"), [show, V] = state(false), [today, H] = state("2026-12-25"), [answer, A] = state(""), [back, K] = state("Home");
  const [memory, setMemory] = state({ rules: [], observations: {}, removed: [] });
  const [industry,choose]=state(industries[0]);
  const [sector,setSector]=state("");
  const samples=React.useRef(new Map());
  const demo=React.useMemo(()=>workspace(industry,today),[industry,today]);
  const example=demo.example;
  const rules = memory.rules;
  const updateRules = update => setMemory(previous => ({ ...previous, rules: update(previous.rules) }));
  const [question, setQuestion] = state("");
  const [chatOpen,setChatOpen]=state(false);
  const [conversation, setConversation] = state([]);
  // What the chat is about: the open customer, one promise of theirs, or everything.
  const [chosen,setChosen]=state(null);
  const subject=page==="Customer" && chosen!=="all" ? items[id] : null;
  const chatRows=priorities(items,today).filter(row=>!subject || (row.id===id && (!chosen || row.task===chosen)));
  const about=subject && {kind:chosen?"promise":"customer",key:id+"/"+(chosen||""),name:subject.name.split(" ")[0],label:chosen||[subject.name,subject.job].filter(Boolean).join(" · "),
    changed:subject.log.length>0,others:subject.tasks.filter(t=>!t[4]).length>1};
  function ask(text) {
    const prompt = text.trim();
    if (!prompt) return;
    setConversation(previous => [...previous, { prompt, about:about?.key, ...answerAbout(prompt, {items,rows:chatRows,record:subject,task:chosen,today,date}) }]);
    setQuestion("");
  }
  function dictate(onText) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return S("Voice is unavailable here. Type your message instead.");
    if (mode === "Demo" && !confirm("Your browser may process speech online. Use fictional details only.")) return;
    const recognition = new Recognition();
    recognition.onresult = event => {
      onText(event.results[0][0].transcript);
      S("");
    };
    recognition.onerror = () => S("Microphone unavailable. Type your message instead.");
    recognition.onend = () => S(message => message === "Listening…" ? "" : message);
    try {
      recognition.start();
      S("Listening…");
    } catch {
      S("Microphone unavailable. Type your message instead.");
    }
  }
  const c = items[id], guest = page === "Shared", auth = ["Login", "Register", "Reset"].includes(page), welcome = page === "Welcome", inside = mode && !guest && !auth && !welcome && page !== "Setup";
  const [modelMatch, setModelMatch] = state(null);
  const pendingQuestion = page === "Customer" && tab === "Now" && c?.question;
  const candidates = rules.slice(0, 12);
  const modelResult = modelMatch?.question === pendingQuestion && modelMatch?.rules === rules ? modelMatch : null;
  const matchingRule = pendingQuestion && (modelResult ? candidates[modelResult.index] : findMemoryRule(pendingQuestion, rules));
  useEffect(() => {
    if (!pendingQuestion || !rules.length || site || location.protocol === "file:") return;
    const controller = new AbortController();
    const entries = rules.slice(0, 12).map(({ question, answer }) => ({ question, answer }));
    fetch("/api/memory-match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: pendingQuestion, rules: entries }),
      signal: controller.signal
    }).then(response => response.ok ? response.json() : null).then(result => {
      if (result && !controller.signal.aborted && (result.index === null ||
          (Number.isInteger(result.index) && result.index >= 0 && result.index < entries.length))) {
        setModelMatch({ question: pendingQuestion, rules, index: result.index });
      }
    }).catch(() => {});
    return () => controller.abort();
  }, [pendingQuestion, rules]);
  const [watch,setWatch]=state(false);
  function prepareReply(text){
    A(text);
    requestAnimationFrame(()=>{
      const box=document.querySelector('textarea[aria-label="Reply"]');
      box?.focus();
      box?.setSelectionRange(text.length,text.length);
    });
  }
  const guideLink=watch?null:<button className="plain guide-link" onClick={()=>setWatch(true)}><BookOpen/> Quick guide</button>;
  function go(p) {
    setChatOpen(false);
    setChosen(null);
    setWatch(page==="Register" && p==="Get started");
    setNoteSave(0);
    P(p);
    S("");
    A("");
    Q("");
    F("all");
    T("Now");
    V(false);
    window.scrollTo(0, 0);
  }
  function patch(o) {
    I(items.map((x, i) => i === id ? { ...x, ...o } : x));
  }
  function event(s, o = {}) {
    patch({ ...o, log: [s, ...c.log] });
  }
  function recordDecision(decision) {
    if (!guest || c.paused || c.decision === decision) return;
    const verb = decision === "accepted" ? "accepted" : "declined";
    event(c.name + " " + verb + " the proposal.", { decision, question: "" });
  }
  function open(i) {
    J(i);
    go("Customer");
  }
  function start(sample,profile,reset=false){
    if(mode==="Sample" && !reset) samples.current.set(industry.name,{items,memory,today,conversation});
    const prior=sample && !reset && samples.current.get(sample.name);
    const day=prior?.today || (sample?"2026-12-25":localDate(new Date()));
    const data=sample && workspace(sample,day);
    const answers=sample?data.rules:[
      ["What services do you offer?",profile.services],
      ["Where do you work?",profile.area],
      ["What are your business hours?",profile.hours]
    ].filter(([,a])=>a).map(([question,answer])=>({question,answer,source:"Business profile"}));
    choose(sample || industries.find(d=>d.name===profile.industry) || industries[0]);
    setQuestion(""); setConversation(prior?.conversation||[]);
    M(sample?"Sample":"Demo");
    I(prior?.items||data?.records||[]);
    O(sample?.owner||profile.owner);
    B(sample?.business||profile.business);
    H(day); J(0); N(""); D(null); K("Home");
    setMemory(prior?.memory||{rules:answers,observations:{},removed:[]});
    go("Home");
    if(!sample) S("Business profile saved until you exit or reload.");
  }
  function fromHome(value,isQuestion){
    if(isQuestion){ask(value);setChatOpen(true);return}
    K("Home");
    N(value);
    review(value);
  }
  // Opens the Add form when the message asks for a new customer or deal. The owner checks it before anything is saved.
  function openAdd(text){
    const start=readAddRequest(text);
    if(start) add({start,text});
    return Boolean(start);
  }
  function add(request={}){
    if(page!=="Add") K(page);
    D({add:request});
    go("Add");
  }
  function addCustomer(read,index){
    const [name,company,job,price]=["name","company","title","value"].map(read);
    const known=items[index], who=known?.name||name||company, firm=known?.company||company;
    const same=(one,other)=>(one||"").toLowerCase()===(other||"").toLowerCase();
    const log=[date(today)+" · "+(job?"Deal added: "+job:"Customer added")];
    if(known && (!job || !known.job)){
      I(items.map((x,i)=>i===index?{...x,company:firm,...(job && {job,price,log:[...log,...x.log]})}:x));
      open(index);
    } else {
      if(items.some(x=>same(x.name,who) && same(x.job,job) && same(x.company,firm))) throw new Error(job?who+" already has a deal called “"+job+"”.":"You already have a customer with this name and company. Add a surname or company to tell them apart.");
      I([{name:who,company:firm,job,price,tasks:[],log},...items]);
      open(0);
    }
    S(job?"Deal saved until you exit or reload.":known?"Already saved. This is their page.":"Customer saved until you exit or reload.");
  }
  // “Meera” in an update means the saved Meera Nair and her deal, when only one customer fits.
  const samePerson=(one,other)=>one.name===other.name && (one.company||"")===(other.company||"");
  function drafted(text){
    const next=draftPromise(text,today), known=next.name ? similarCustomers(items,next) : [];
    return known.length===1 ? {...next,name:known[0].name,company:known[0].company||next.company,job:known[0].job,price:known[0].price} : next;
  }
  function review(value,asUpdate=false){
    const {text,left}=value===example ? {text:value} : leaveOutRequests(value);
    if(left && !text) return S("The demo can’t draft a reply from here. Open a customer who asked something to write one.");
    value=text;
    if(!asUpdate && openAdd(value)) return;
    const news=value===example ? null : readNews(value,items);
    D(news ? {news,text:value.trim()} : value===example ? {...demo.records[0],question:"",note:"",log:[]} : drafted(value));
    go("Confirm");
    if(left) S("The demo can’t draft a reply from an update, so that part is left out.");
  }
  function saveNews(customer,task=-1){
    const line=date(today)+" · "+(task<0 ? draft.text : items[customer].tasks[task][0]+" · Kept");
    I(items.map((x,i)=>i!==customer ? x : {...x,log:[line,...x.log],tasks:x.tasks.map((t,j)=>j===task ? [...t.slice(0,4),"Kept",t[5]] : t)}));
    J(customer);
    D(null);
    go("Customer");
    S(task<0 ? "Note saved until you exit or reload." : "Promise marked as done.");
  }
  function capture() {
    K(inside ? page : "Welcome");
    N("");
    D(null);
    go("Capture");
  }
  function save() {
    if (!mode) return go("Login");
    let i = items.findIndex((x) => x.name.toLowerCase() === draft.name.toLowerCase() && x.job.toLowerCase() === draft.job.toLowerCase());
    const previous=items[i];
    const names=draft.tasks.map(t=>t[0].trim().toLowerCase());
    if(new Set(names).size!==names.length || names.includes("")) return S("Give each promise a distinct action.");
    const changes=[];
    const replacements=draft.tasks.map(t=>{
      const old=previous?.tasks.find(u=>u[0]===t[0]);
      if(old){
        if(old[1]!==t[1]) changes.push(t[0]+" · "+date(old[1])+" → "+date(t[1]));
        if(old[2]!==t[2]) changes.push(t[0]+" reassigned to "+(t[2]?draft.name:"you"));
        if(old[4]) changes.push(t[0]+" reopened");
      }
      return [...t.slice(0,4),null,old?.[5]||(draft.tasks.some(u=>u[0]===t[5])?t[5]:null)];
    });
    const confirmed={...previous,...draft,asked:undefined,company:draft.company?.trim()||previous?.company||"",tasks:[...(previous?.tasks||[]).filter(t=>!replacements.some(u=>u[0]===t[0])),...replacements],
      log:[...changes,date(today)+" · Confirmed from update “"+note.trim()+"”",...(previous?.log||[])]};
    if(previous){
      I(items.map((x,j)=>j===i?{...confirmed,note:x.note,question:x.question}:x));
      J(i);
    } else {
      I([confirmed,...items]);
      J(0);
    }
    D(null);
    go("Customer");
    S("Update saved until you exit or reload.");
  }
  const btn = (label, fn, icon = <ArrowRight />, cl = "primary") => <button type="button" className={cl} onClick={fn}>{label}{icon}</button>;
  const field = (label, value, set, type = "text", required = true) => <label>{label}<input required={required} type={type} value={value} onChange={(e) => set(e.target.value)} min={type === "number" ? 1 : void 0} /></label>;
  const form = (fn, body2, label) => <form onSubmit={(e) => {
    e.preventDefault();
    fn();
  }}>{body2}<button className="primary">{label}<ArrowRight /></button></form>;
  const title = (a, b) => <><small>{a}</small><h1>{b}</h1></>;
  const logo = <span className="brand"><Elephant/>Orma</span>;
  const due = (x) => x.tasks.filter((t) => !t[4]).sort((a, b) => a[1].localeCompare(b[1]))[0];
  const rank = (x) => x.question ? "0" : due(x)?.[1] || "z";
  const rows = items.map((x, i) => ({ ...x, i })).sort((a, b) => rank(a).localeCompare(rank(b)) || b.price - a.price);
  const demoStatus = x => {
    if (x.decision==="declined") return "lost";
    const next=due(x);
    if (x.question || next?.[1]<=today) return "needs_you";
    if (!next && x.tasks.some(t=>t[4]==="Kept")) return "completed";
    if (x.decision==="accepted") return "in_progress";
    return next?.[2] ? "waiting" : "talking";
  };
  const list = rows.filter((x) => (page !== "Home" || x.question || due(x)) && (page !== "Deals" || filter==="all" || demoStatus(x)===filter) && (x.name + " " + x.job).toLowerCase().includes(query.toLowerCase()));
  const update = (i, k, v) => D({ ...draft, tasks: draft.tasks.map((t, j) => i === j ? t.map((a, l) => l === k ? v : a) : t) });
  function taskEdit(i,k,v){
    const task=c.tasks[i];
    const detail=k===1?date(task[1])+" → "+date(v):k===5?(v?"Waiting for "+v:"Prerequisite removed"):v;
    event(date(today)+" · "+task[0]+" · "+detail,{tasks:c.tasks.map((t,j)=>{
      if(j!==i) return t;
      const next=[...t];
      next[k]=v;
      return next;
    })});
    S(k===1?"Due date moved.":k===5?"Promise link saved for this session.":"Promise updated and saved for this session.");
  }
  const link = (p) => <button className="link" onClick={() => go(p)}>{p}</button>;
  function exitDemo(destination){
    samples.current.clear();
    setSector(""); choose(industries[0]);
    M(""); D(null); N("");
    go(destination);
  }
  const top = <div className="line">{logo}{welcome ? <div className="welcome-links">{guideLink}{btn("Sign in",()=>go("Login"),null,"plain")}</div> : btn(page === "Get started" && !site ? "Sign out" : "Back", () => go(guest ? "Customer" : page==="Setup" ? "Get started" : auth && draft ? "Confirm" : inside ? "Home" : "Welcome"), <ArrowLeft />, "plain")}</div>;
  function enterDemo(method){
    try {localStorage.setItem(methodKey,method)} catch {}
    go("Get started");
  }
  const lastUsed=method=>previousMethod()===method?<span className="last-method">Last used</span>:null;
  const hint = <p className="hint">Interactive demo · Use fictional details only. No account is created or email sent.</p>;
  let body;
  if (welcome) body = <div className="landing"><div className="turn-page"><div>{top}<div className="hero"><section><h1>What you promised.<br/><em>What you’re waiting on.</em></h1><p>Orma remembers what each customer prefers, spots when one promise depends on another, and uses past replies to draft your next message.</p><div className="actions">{btn("Try the demo", () => go("Sample picker"))}{btn("Create account", () => go("Register"), <ArrowRight />, "outline")}</div><a className="explore" href="#how-it-works" onClick={event=>{event.preventDefault();document.getElementById("how-it-works").scrollIntoView({behavior:reduceMotion?"instant":"smooth"})}}>See how it works ↓</a></section>{watch?<Guide industry={industry} close={()=>setWatch(false)}/>:<Scene />}</div></div></div><Story begin={()=>go("Sample picker")}/></div>;
  else if (auth && site) body = <site.SignIn key={page} joining={page==="Register"} go={go} openDemo={()=>go("Sample picker")}/>;
  else if (auth) body = <>{title("Owner access", page === "Login" ? "Welcome back" : page === "Reset" ? "Reset password" : "Create account")}{hint}{page !== "Reset" && btn("Continue with Google · Demo", () => enterDemo("google"), lastUsed("google"), "outline")}{form(() => page === "Reset" ? S("Demo reset requested. A real link would expire in 15 minutes.") : enterDemo("email"), <><label>Email address {lastUsed("email")}<input type="email" required placeholder="you@example.com" /></label>{page !== "Reset" && <label>Demo password<div className="line"><input type={show ? "text" : "password"} required autoComplete="off" placeholder="Use a pretend password" />{btn(show ? "Hide" : "Show", () => V(!show), show ? <EyeOff /> : <Eye />, "plain")}</div></label>}</>, page === "Reset" ? "Preview reset" : page === "Login" ? "Sign in" : "Create account")}{page!=="Reset" && <Policies/>}<div className="actions">{page === "Login" ? <>{btn("Forgot password?", () => go("Reset"), null, "plain")}{btn("Create account", () => go("Register"), null, "plain")}</> : link("Login")}</div></>;
  else if (page === "Get started" || page === "Sample picker") body = <>
    {page==="Get started" ? <>
    {title("Welcome to Orma", "How would you like to start?")}
    <article>
      <h2>Set up your business</h2>
      <p>Tell Orma what you do, then start with an empty workspace.</p>
      {btn("Set up my business",()=>go("Setup"))}
    </article>
    </> : <><h1>Try the demo</h1><p>Choose a sample business. Use fictional details only. Changes disappear when you leave or reload.</p></>}
    <article>
      {page==="Get started" && <h2>Explore a sample business</h2>}
      {page==="Get started" && <p>Choose an industry to try its customer conversations and follow-ups.</p>}
      <label>Sample industry
        <select value={industry.name} onChange={e=>choose(industries.find(d=>d.name===e.target.value))}>
          {industries.map(d=><option key={d.name}>{d.name}</option>)}
        </select>
      </label>
      <div className="industry-preview" key={industry.name}>
        <strong>{industry.business}</strong>
        <span>{industry.jobs[0]} · {industry.people[0]}</span>
        <span>Waiting for {industry.people[0].split(" ")[0]} to {industry.waiting.toLowerCase()}.</span>
      </div>
      {btn(page==="Sample picker"?"Explore Orma":"Try a sample",()=>{site?.demoStarted?.();start(industry)},<ArrowRight/>,page==="Sample picker"?"primary":"outline")}
    </article>
  </>;
  else if (page === "Setup") body = <>
    {title("Business profile","Tell Orma about your business")}
    <p>Use fictional details for this demo. Your profile lasts until you exit or reload.</p>
    <form className="profile" onSubmit={e=>{
      e.preventDefault();
      const values=Object.fromEntries(new FormData(e.currentTarget));
      for(const key of Object.keys(values)) values[key]=values[key].trim();
      if(!values.owner || !values.business) return S("Enter your name and business name.");
      start(null,values);
    }}>
      <label>Your name<input name="owner" required pattern=".*\S.*" placeholder="e.g. Priya"/></label>
      <label>Business name<input name="business" required pattern=".*\S.*" placeholder="e.g. Cedar Studio"/></label>
      <label>Industry<select name="industry" required value={sector} onChange={e=>setSector(e.target.value)}>
        <option value="" disabled>Choose your industry</option>
        {industries.map(d=><option key={d.name}>{d.name}</option>)}<option>Other</option>
      </select></label>
      <label>Services (optional)<input name="services" placeholder={industries.find(d=>d.name===sector)?.jobs.slice(0,2).join(", ")||"What do you offer?"}/></label>
      <label>Location or service area (optional)<input name="area" placeholder="e.g. Kochi or online"/></label>
      <label>Business hours (optional)<input name="hours" placeholder="e.g. Mon–Fri, 10 am–6 pm IST"/></label>
      <p className="hint">Services, location and hours become saved answers in Memory. Review them there before using them in replies.</p>
      <button className="primary">Save and continue <ArrowRight/></button>
    </form>
  </>;
  else if (page === "Capture") body = <>{title("New update", "What happened?")}<p>Speak, type or paste your conversation. Review every detail before saving.</p><textarea aria-label="Update" value={note} onChange={(e) => N(e.target.value)} placeholder={sector==="Other"?"What did you and your customer agree to?":example.split("\n")[1]} /><div className="actions">{(mode==="Sample" || sector!=="Other") && btn("Use "+industry.name.toLowerCase()+" example", () => N(example), null, "plain")}{btn("Dictate", () => dictate(text => N(previous => [previous, text].filter(Boolean).join(" "))), <Mic />, "outline")}</div>{btn("Review update", () => {
    if (!note.trim()) return S("Enter an update first.");
    review(note);
  })}<p className="hint">Orma pre-fills common promise phrases. Check the customer, action and date before saving.</p></>;
  else if (page === "Add") body = <AddForm key={draft.add.text} customers={items.map((x,id)=>({...x,id})).filter((x,i,all)=>all.findIndex(y=>samePerson(x,y))===i)}
    customer={draft.add.customer} start={draft.add.start} save={addCustomer} asUpdate={draft.add.text && (()=>{N(draft.add.text);review(draft.add.text,true)})}
    price={<label>Price in rupees (optional)<input name="value" type="number" min="1"/></label>}/>;
  else if (page === "Confirm" && draft.news) {
    const {customer,task}=draft.news, who=items[customer], promise=who?.tasks[task];
    body = <>{title("Review update", promise ? "Did this happen?" : "Save this as a note?")}
      <article>{who && <small>{who.name}</small>}{promise && <h2>{promise[0]}</h2>}
        <p>From your update: “{draft.text}”</p>
        {promise && <p>{promise[2] ? who.name+" promised this." : "You promised this."} Marking it as done updates {who.name}’s page.</p>}
        {!who && <label>Who is this about?<select value="" onChange={e=>D({...draft,news:{customer:Number(e.target.value),task:-1}})}><option value="" disabled>Choose a customer</option>{items.map((x,i)=><option key={i} value={i}>{x.name}{items.some((y,j)=>j!==i && y.name===x.name) && x.job && " · "+x.job}</option>)}</select></label>}
      </article>
      <div className="actions">{promise && btn("Yes, mark as done",()=>saveNews(customer,task),<Check/>)}
        {who && btn("Save as a note",()=>saveNews(customer),null,promise?"outline":"primary")}
        {btn("It’s a new promise",()=>D(drafted(draft.text)),null,"plain")}</div></>;
  }
  else if (page === "Confirm") body = <>{title("Review update", "Check the details")}{draft.asked && <p>{draft.name} asked for this. Save it if you have agreed to do it.</p>}{form(save, <>{["name", "company", "job", "price"].map((k, i) => <div key={k}>{field(["Customer", "Company (optional)", "Project (optional)", "Amount in INR (optional)"][i], draft[k] ?? "", (v) => D({ ...draft, [k]: v }), i === 3 ? "number" : "text", i === 0)}</div>)}{draft.tasks.map((t, i) => <motion.article key={i} initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: "easeOut" }}>{field("Promise " + (i + 1), t[0], (v) => update(i, 0, v))}{field("Due date", t[1], (v) => update(i, 1, v), "date")}<div className="actions">{btn(t[2] ? "Customer: " + (draft.name || "Unspecified") : "Owner: " + owner, () => update(i, 2, !t[2]), <Users />, "outline")}{btn(t[3] ? "Shared" : "Private", () => update(i, 3, !t[3]), t[3] ? <Eye /> : <Lock />, "outline")}{draft.tasks.length > 1 && btn("Remove", () => D({ ...draft, tasks: draft.tasks.filter((_, j) => i !== j) }), <Trash2 />, "plain")}</div></motion.article>)}{btn("Add promise", () => D({ ...draft, tasks: [...draft.tasks, ["", "", false, false]] }), <Plus />, "plain")}</>, mode ? "Confirm and save" : "Sign in to save")}{btn("Edit original update", () => go("Capture"), <PenLine />, "plain")}</>;
  else if (["Home", "Customers", "Deals"].includes(page)) {
    const home = page === "Home", fresh = home && !items.length;
    const priorityRows=priorities(items,today);
    // The demo keeps one record per deal, so a person with two deals is counted once, under the first.
    const personOf=p=>items.findIndex(x=>samePerson(x,p));
    const directory = <div className="relationship-list">{list.map(customer => {
      const next = due(customer);
      const status = page==="Deals" ? statusNames[demoStatus(customer)] : customer.question ? "Reply needed" : next ? next[1] === today ? "Due today" : date(next[1]) : "Up to date";
      const summary = home ? customer.question || next?.[0] : page === "Deals" ? [customer.job, money(customer.price)].filter(Boolean).join(" / ") : customer.note || customer.job;
      return <motion.button {...rowFeedback} className="row" key={customer.i} onClick={() => open(customer.i)}>
        <b className="avatar">{customer.name.split(" ").map(part => part[0]).join("").slice(0, 2)}</b>
        <span><strong>{customer.name}</strong><span>{summary}</span></span>
        <small className={customer.question || next?.[1] <= today ? "amber" : "relationship-status"}>{status}</small><ChevronRight />
      </motion.button>;
    })}{!list.length && <div className="list-empty"><p>{items.length ? "No customers match this view." : page==="Deals" ? "No deals yet. Start one from a customer’s page." : "No customers yet. Add one, or save an update about them."}</p></div>}</div>;
    body = <>
      <header className="relationship-header">
        <div><p>{home ? date(today)+" \u00b7 "+biz : biz}</p><h1>{home ? "Hello, " + owner : pageLabel(page)}</h1></div>
        {!home && <div className="actions">{page==="Customers" && btn("Add customer",()=>add(),<Plus/>,"outline")}{btn("New update",capture,<Plus/>)}</div>}
        {home && !fresh && <TestDate sample={mode==="Sample"} today={today} baseline={mode==="Sample" ? "2026-12-25" : localDate(new Date())} change={H}/>}
      </header>
      {home && mode==="Sample" && <details key={industry.name} className="demo-menu"><summary>Demo controls</summary><div>
        <label className="switch-demo">Sample industry
        <select value={industry.name} onChange={e=>start(industries.find(d=>d.name===e.target.value))}>
          {industries.map(d=><option key={d.name} value={d.name}>{d.name} · {d.business}</option>)}
        </select>
      </label>
      <div className="actions">
        {site && btn("Create account",()=>exitDemo("Register"))}
        {btn("Next day (testing only)",()=>H(new Date(Date.parse(today)+864e5).toISOString().slice(0,10)),<CalendarDays/>,"plain")}
        {btn("Reset sample",()=>{if(confirm("Reset this industry’s sample data? Your changes to this sample will be lost.")) start(industry,null,true)},<RotateCcw/>,"plain")}
      </div></div></details>}
      {home && !fresh && mode==="Demo" && <p>{biz} · {sector}</p>}
      {home ? <motion.div key={industry.name} variants={overviewEntrance} initial={reduceMotion ? false : "hidden"} animate="visible">
        {fresh ? <section className="first-note"><h2>What did you last agree with a customer?</h2>
          <Composer dictate={dictate} submit={fromHome} placeholder="Type or speak…" example={firstExample}/>
          <div className="actions">{btn("Add a customer",()=>add(),<Plus/>,"outline")}{sector!=="Other" && btn("See an example",()=>{capture();N(example)},null,"plain")}</div>
        </section> : <>
        <Composer dictate={dictate} submit={fromHome}/>
        <Brief rows={priorityRows} open={open}/>
        <Week items={items} today={today}/>
        <motion.div className="relationship-grid" variants={reduceMotion ? undefined : panelEntrance}>
          <section><div className="section-heading"><h2>Follow up</h2></div>{directory}</section>
        </motion.div></>}
      </motion.div> : <>
        {page==="Customers" ? <Directory people={rows.filter(p=>personOf(p)===p.i).map(p=>({...p,id:p.i}))}
          deals={rows.filter(p=>p.job).map(p=>({id:personOf(p),page:p.i,title:p.job,value:p.price ? money(p.price) : "",amount:Number(p.price),closed:["completed","lost"].includes(demoStatus(p)),status:statusNames[demoStatus(p)]}))}
          tasks={priorities(items,today).map(row=>({...row,id:personOf(items[row.id]),page:row.id}))} open={open} history={p=>{const log=items.filter(x=>samePerson(x,p)).flatMap(x=>x.log);return log.length?log.map((line,i)=><p key={i}>{line}</p>):<p>No history yet.</p>}}>
        <input placeholder="Search customers or projects" aria-label="Search" value={query} onChange={event => Q(event.target.value)} />
          {directory}
        </Directory> : <>
        <input placeholder="Search customers or projects" aria-label="Search" value={query} onChange={event => Q(event.target.value)} />
        <DealFilters filter={filter} change={F} matching={key=>items.filter(x=>key==="all" || demoStatus(x)===key).map(x=>({value_amount:Number(x.price)}))}/>
        {directory}</>}
      </>}
    </>;
  }
  else if (page === "Memory") body = <>
    {title(biz, "Settings")}{guideLink}
    <p>Orma saves recurring answers here and can use them to draft replies. You review the final message before sending.</p>
    <h2>Saved answers for {biz}</h2><p>{mode==="Sample"?industry.name:sector}</p>
    {!rules.length && <p>No saved answers yet.</p>}
    {rules.map((rule, index) => <article key={index}>
      <small>{rule.source}</small>
      <h2>{rule.question}</h2>
      <p>{rule.answer}</p>
      <div className="actions">
        {btn("Edit", () => {
          const question = prompt("Customer question", rule.question)?.trim();
          if (!question) return;
          const answer = prompt("Answer for " + biz, rule.answer)?.trim();
          if (answer) updateRules(current => current.map((item, position) => position === index ? { question, answer, source: "Edited by owner" } : item));
        }, <PenLine />, "plain")}
        {btn("Delete", () => setMemory(previous => ({
          ...previous,
          rules: previous.rules.filter((_, position) => position !== index),
          removed: [...previous.removed, memoryIntent(rule.question)]
        })), <Trash2 />, "plain")}
      </div>
    </article>)}
    {btn("Add answer", () => {
      const question = prompt("Customer question")?.trim();
      if (!question) return;
      const answer = prompt("Answer for " + biz)?.trim();
      if (answer) updateRules(current => [...current, { question, answer, source: "Added by owner" }]);
    }, <Plus />)}
  </>;
  else if (guest) body = <>
    <small>Customer preview &middot; {biz}</small>
    <h1>Hi, {c.name.split(" ")[0]}</h1>
    <p>{owner} shared this proposal with you.</p>
    <article>
      <h2>{c.job || "Shared promises"}</h2>
      <strong>{money(c.price)}</strong>
      {!hasOffer(c) && <p>There is nothing to agree to yet. You can still send a message below.</p>}
      {c.tasks.filter(task => task[3]).map((task, index) =>
        <div key={index}><p>{task[2] ? "You" : owner} &middot; {task[0]}<br />{task[4] || date(task[1])}</p>
        {task[2] && !task[4] && !c.paused && <div className="actions">
          {btn("Request more time",()=>prepareReply("Could we move “"+task[0]+"” from "+date(task[1])+" to "),<CalendarDays/>,"outline")}
          {btn("Report completion",()=>prepareReply("I completed “"+task[0]+"”."),<Check/>,"outline")}
        </div>}</div>
      )}
    </article>
    {c.decision && <p role="status">You {c.decision} the proposal.</p>}
    {c.reply && <p>{owner} replied &middot; {c.reply}</p>}
    {hasOffer(c) && !c.paused && !c.decision && <div className="actions">
      {btn("Yes, accept", () => recordDecision("accepted"), <Check />)}
      {btn("No, decline", () => recordDecision("declined"), null, "outline")}
    </div>}
    <textarea aria-label="Reply" value={answer} onChange={event => A(event.target.value)} placeholder="Ask a question or request a change" />
    {btn("Send reply", () => {
      const message = answer.trim();
      if (!message) return S("Write a reply first.");
      event(c.name + " wrote: " + message, { question: message });
      A("");
      S("Reply recorded.");
    }, <Send />)}
    {btn("Talk to " + owner, () => {
      event(c.name + " requested a call.", { paused: true, question: "Please contact me directly." });
      S("Assistant paused. Contact request recorded in the demo.");
    }, null, "plain")}
    <p className="hint">Details supplied by {owner}. Orma is an AI assistant. Never share passwords, codes or payment information here.</p>
    {btn("Report this page", () => S("Demo only. No report was sent."), null, "plain")}
  </>;
  else if (page === "Customer") body = <><header className="customer-heading"><b className="avatar">{c.name.split(" ").map(part => part[0]).join("").slice(0, 2)}</b><div>{title(c.job || "Customer", c.name)}</div>{btn("New update",capture,<Plus/>)}</header><p>{money(c.price)} · {c.tasks.filter((t) => !t[4]).length} open promises</p>{c.decision && <p>Proposal {c.decision}</p>}{!hasOffer(c) && <p><strong>Nothing to agree to yet.</strong> Add a price or share a promise before you share the page.</p>}<div className="actions">{btn("Preview shared page", () => go("Shared"), <Eye />)}{btn("Simulate WhatsApp send", () => {
    event("Share simulated");
    S("Demo only. No message sent.");
  }, <Send />, "outline")}{btn("New deal", () => add({customer:{...c,id}}), <Plus />, "outline")}</div><div className="customer-tabs" role="group" aria-label="Customer views">
    {["Now", "History", "Facts", "Results"].map(view => <button key={view} aria-pressed={tab === view} onClick={() => T(view)}>
      {tab === view && <motion.span layoutId="customer-view-selection" className="view-selection" transition={selectionTransition} />}
      <span>{view}</span>
    </button>)}
  </div><motion.div key={tab} className="customer-panel" initial={reduceMotion ? false : { opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.26, ease: "easeOut" }}>{tab === "Now" ? <>{c.log.length>0 && <details className="latest"><summary>What changed most recently?</summary><p>{c.log[0]}</p><button className="plain" onClick={()=>T("History")}>View full history</button></details>}{c.note && <section className="customer-note"><h2>Remembered detail</h2><p>{c.note}</p>{btn("Edit note", () => T("Facts"), <PenLine />, "plain")}</section>}{c.question && <article><small>Reply needed</small><h2>{c.question}</h2>{matchingRule && <section className="memory-source">
    <small>From {biz} Memory</small>
    <p><strong>{matchingRule.question}</strong></p>
    <p>{matchingRule.answer}</p>
    <p>{matchingRule.source}</p>
    {btn("Use as draft", () => A(matchingRule.answer), <PenLine />, "outline")}
  </section>}<label>Reply to {c.name}<textarea aria-label="Owner response" placeholder="Write or edit the message before sending" value={answer} onChange={event => A(event.target.value)} /></label>{btn("Approve and send (demo)", () => {
    const message = answer.trim();
    if (message) {
      setMemory(previous => learnFromReply(previous, c.name, c.question, message));
      event(owner + " replied: " + message, { reply: message, question: "" });
      A("");
      S("Reply sent in this demo.");
    } else S("Write a response first.");
  }, <Send />)}</article>}{c.tasks.map((t, i) => t[4] ? null : <article key={i}><small>{t[2] ? c.name : "You"} · {t[3] ? "Shared" : "Private"} · {date(t[1])}</small><h2>{t[0]}</h2><LinkPromise record={c} task={t} change={value=>taskEdit(i,5,value)}/><div className="actions">{btn("Mark as done", () => taskEdit(i, 4, "Kept"), <Check />)}<form className="move" key={t[1]} onSubmit={event => {
    event.preventDefault();
    const newDate = new FormData(event.currentTarget).get("newDate");
    if (newDate && newDate !== t[1]) taskEdit(i, 1, newDate);
  }}><input aria-label="New due date" name="newDate" type="date" defaultValue={t[1]} required /><button className="outline">Change date</button></form>{btn("No longer needed", () => taskEdit(i, 4, "Closed"), null, "outline")}{btn("Ask about this", () => {setChosen(t[0]);setChatOpen(true)}, <MessageCircle />, "plain")}</div></article>)}{btn(c.paused ? "Resume assistant" : "Pause assistant", () => patch({ paused: !c.paused }), null, "outline")}</> : tab === "Facts" ? <article><h2>Customer details</h2>{c.job && <p>{c.job}</p>}<p>{money(c.price)}</p><form key={id} onBlur={event => {
    // Leaving without pressing Save used to lose what was typed.
    const [note, company] = ["relationship-note", "company"].map(name => event.currentTarget.elements[name].value.trim());
    if (note !== (c.note || "") || company !== (c.company || "")) patch({ note, company });
  }} onSubmit={event => {
    event.preventDefault();
    const [note, company] = ["relationship-note", "company"].map(name => event.currentTarget.elements[name].value.trim());
    patch({ note, company });
    setNoteSave(previous => previous + 1);
  }}><label>Company (optional)<input name="company" maxLength={60} defaultValue={c.company || ""} onChange={()=>setNoteSave(0)}/></label><label>Private note<textarea name="relationship-note" onChange={() => setNoteSave(0)} defaultValue={c.note || ""} placeholder="Add preferences or details to remember next time" /></label><div className="note-actions"><button className="primary">Save details</button>
    {noteSave > 0 && <motion.span key={noteSave} role="status" className="note-saved"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 440, damping: 20 }}><Check size={17} /> Details saved until you exit or reload</motion.span>}
    </div></form></article> : <article className="relationship-history">{(tab === "History" ? c.log : c.tasks.filter((t) => t[4]).map((t) => t[0] + " · " + t[4])).map((r, i) => <p key={i}>{r}</p>)}{(tab === "History" && !c.log.length || tab === "Results" && !c.tasks.some((t) => t[4])) && "No activity yet."}</article>}</motion.div></>;
  return <MotionConfig reducedMotion="user">{inside && <aside>{logo}<p>{biz} · {mode}</p><nav aria-label="Main navigation">
  {Object.entries(nav).map(([name, Icon]) => {
    const selected = page === name || (name === "Customers" && page === "Customer");
    return <button key={name} aria-current={selected ? "page" : undefined} onClick={() => go(name)}>
      {selected && <motion.span layoutId="navigation-selection" className="nav-selection" transition={selectionTransition} />}
      <Icon /><span>{pageLabel(name)}</span>
    </button>;
  })}
</nav>{btn("Exit demo", () => exitDemo("Welcome"), <RotateCcw />, "plain")}</aside>}
<motion.main key={page} initial={reduceMotion ? false : { opacity: 0, y: 11 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: "easeOut" }} className={inside ? "workspace" : ""}>{welcome ? body : <div className={watch?"split-guide":""}><div className={inside ? "content" : "narrow"}>{!guest && !inside && !watch && <div className="guide-bar">{guideLink}</div>}{!inside ? guest ? <div className="line"><b>{biz}</b>{btn("Back", () => go("Customer"), <ArrowLeft />, "plain")}</div> : top : !nav[page] && btn("Back", () => go(page === "Confirm" ? "Capture" : ["Capture","Add"].includes(page) ? back : "Home"), <ArrowLeft />, "plain")}{body}</div>{watch && <Guide industry={industry} close={()=>setWatch(false)}/>}</div>}</motion.main>{inside && <OrmaChat rows={chatRows} about={about} askAll={()=>setChosen("all")} open={chatOpen} setOpen={open=>{setChatOpen(open);if(open)setChosen(null)}} conversation={conversation} question={question} setQuestion={setQuestion} ask={text=>openAdd(text)||ask(text)} dictate={dictate}/>}<Feedback message={msg} clear={S}/></MotionConfig>;
}
