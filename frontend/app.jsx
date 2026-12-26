import { readAddRequest } from "./promise-draft.js";
import { answerWith } from "./live.mjs";
import { startDemo } from "./demo-server.js";
import React, { useEffect, useState as state } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { Minus, BookOpen, ArrowRight, ArrowLeft, Mic, Check, ChevronRight, Send, Eye, EyeOff, MessageCircle } from "lucide-react";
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
      <input ref={input} aria-label="Update or question" readOnly={recording} placeholder={placeholder} value={text} onPaste={()=>{if(!value) setChoice("update")}} onChange={e=>{spoken.current=false;edit(e.target.value)}}/>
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
export function Brief({rows,open,done}) {
  const [busy,setBusy]=state(false);
  const canFinish=r=>r.promiseId && !["On hold","Review","Reply needed"].includes(r.label);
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
    {!!rows.length && <div className="filters">{["All","Your next steps","Waiting"].map(f=>
      <button key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);expand(false)}}>{f}</button>)}</div>}
    {(expanded?shown:shown.slice(0,4)).map(r=>
      <div className="priority-row" key={(r.promiseId??r.id)+r.action+r.label}><button className="priority" onClick={()=>open(r.id)}>
        <span className={"tag rank"+r.rank}>{r.label}{r.lateDays>0 && " \u00b7 "+r.lateDays+(r.lateDays===1?" day":" days")+(r.label==="Overdue"?"":" late")}</span>
        <span><strong>{r.name} · {r.action}</strong><em>{r.ready && <b className="ready-label">Ready to proceed</b>}{r.reason}</em></span>
        <span>{r.due && date(r.due).slice(0,-5)} <ChevronRight size={16}/></span>
      </button>
      {canFinish(r) && <button className="outline quick-done" disabled={busy} aria-label={"Mark as done: "+r.action} onClick={async()=>{setBusy(true);await done(r);setBusy(false)}}>Done<Check/></button>}</div>)}
    {!shown.length && <p>{rows.length?"Nothing in this view.":"No open promises. Type what you agreed in the box above."}</p>}
    {shown.length>4 && <button className="plain" onClick={()=>expand(!expanded)}>{expanded?"Show fewer":"Show all "+shown.length}</button>}
  </section>;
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
import {industries} from "./industries.mjs";
const money = (n) => n ? "₹" + Number(n).toLocaleString("en-IN") : "Price pending";
const date = (d) => (/* @__PURE__ */ new Date(d + "T12:00")).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export function OrmaChat({open,setOpen,conversation,ask,question,setQuestion,dictate,rows,about,subjects=[],choose,saveUpdate,voice,busy=false,mood=""}) {
  const spoken=React.useRef(false);
  const [pasted,setPasted]=state("");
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
      {!!subjects.length && <label className="chat-about"><span>About</span><select aria-label="About" value={about?.key??""} disabled={busy} onChange={e=>choose(subjects.find(item=>item.key===e.target.value)?.target??{})}>
        <option value="">Everything</option>{subjects.map(item=><option key={item.key} value={item.key}>{item.label}</option>)}</select></label>}
      {voice?.indicator}
      {pasted && question.trim() && <p className="chat-save"><button type="button" className="outline" disabled={busy} onClick={()=>{
        // The one-line box drops line breaks, so the pasted text is used unless it was changed.
        const same=text=>text.replace(/\s+/g,"");
        setPasted("");setQuestion("");saveUpdate(same(pasted)===same(question)?pasted:question);
      }}>Save this as an update<ArrowRight/></button></p>}
      <form onSubmit={e=>{e.preventDefault();if(!busy&&!voice?.phase){ask(question,spoken.current);spoken.current=false;setPasted("")}input.current.focus()}}>
        <input ref={input} aria-label="Your question" placeholder="Ask a question…" value={question} readOnly={!!voice?.phase} disabled={busy} onPaste={e=>{if(!question.trim()) setPasted(e.clipboardData.getData("text"))}} onChange={e=>{spoken.current=false;if(!e.target.value) setPasted("");setQuestion(e.target.value)}} required/>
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
  return <div className="policies"><p>{["Terms","Privacy Policy"].map((name,i)=><React.Fragment key={name}>
      {!!i && " · "}<button type="button" aria-expanded={policy===name} onClick={()=>setPolicy(policy===name?"":name)}>{name}</button>
    </React.Fragment>)}</p>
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
  const [nudge,setNudge]=state(0);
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
    <section className="turn-page card-first"><div className="story-row">
      <div><h2>No reply? Orma remembers.</h2>
        <p>When a customer’s promise is due, Orma drafts a follow-up. If they stay quiet, it reminds you again and tries a different, easier question. You send every message.</p></div>
      <div className="story-card interactive">
        <div aria-live="polite" key={nudge}>
          <div className="sample-line"><b>Meera’s room measurements</b><strong>{["Due today","No reply yet","Two messages, no reply"][nudge]}</strong></div>
          <p>{["First message","Second message","Third message, easier to answer"][nudge]}</p>
          <blockquote>{["“Hi Meera, could you send the room measurements today?”","“Hi Meera, just checking on the room measurements. I need them to finish your design.”","“Hi Meera, measuring can be a bother. Shall I come and measure on Saturday? A yes or no is fine.”"][nudge]}</blockquote>
        </div>
        <button className="primary" onClick={()=>setNudge((nudge+1)%3)}>{["Two days later, no reply","Still no reply","See it again"][nudge]}<ArrowRight/></button>
      </div>
    </div></section>
    <section className="turn-page"><div className="story-row">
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
    <section className="turn-page card-first"><div className="story-row">
      <div><h2>The more you use it, the more it works like you.</h2>
        <p>Orma learns from your corrections, your usual answers and the way you write, then uses them with your next customer.</p>
        <p>Try it: choose the same time twice for an evening call.</p></div>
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
// The guide on top of the page. Skip, Finish and Escape all close it.
export function GuideDialog({close,industry}) {
  const box=React.useRef(null);
  useEffect(()=>{ box.current.showModal(); },[]);
  return <dialog ref={box} className="guide-dialog" aria-label="Quick guide" onClose={close}><Guide industry={industry} close={()=>box.current.close()}/></dialog>;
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
  return <p className="counts"><span>{count("Today","Overdue","Follow up","Check status")} due today{overdue>0 && " ("+overdue+" overdue)"}</span> <span>{count("Waiting","On hold")} waiting</span> <span>{count("Upcoming","No date","Quiet")} pending</span></p>;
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
// undo: puts the last change back. Its message stays longer, so there is time to tap it.
export function Feedback({message,clear,undo}) {
  const success = /saved|recorded|moved|closed|^(?:un)?done\b/i.test(message);
  useEffect(()=>{
    if (!success) return;
    const timer=setTimeout(()=>clear(""),undo?9000:3600);
    return ()=>clearTimeout(timer);
  },[message,clear,success]);
  return <AnimatePresence>{message && <motion.div className="toast-wrap" key={message}
    initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:6}}>
    <button className="toast" onClick={()=>clear("")} style={success?{}:{background:"#ffe4ad"}}>
      {success && <Check/>}<span role="status">{message}</span> ×
    </button>
    {undo && <button className="toast undo" onClick={undo}>Undo</button>}
  </motion.div>}</AnimatePresence>
}
// The welcome page, sign-in and choosing a demo business. Workspace is the live site's own, with startDemo in place of the server.
export function App({Workspace}) {
  const site=React.useContext(Site);
  const reduceMotion=useReducedMotion();
  const [page,P]=state(site?.startPage || "Welcome");
  const [msg,S]=state("");
  const [show,V]=state(false);
  const [industry,choose]=state(industries[0]);
  const [sector,setSector]=state("");
  const [watch,setWatch]=state(false);
  const [demo,setDemo]=state(null);
  const auth=["Login","Register","Reset"].includes(page), welcome=page==="Welcome";
  const guideLink=watch?null:<button className="plain guide-link" onClick={()=>setWatch(true)}><BookOpen/> Quick guide</button>;
  function go(p) {
    setWatch(false);
    P(p);
    S("");
    V(false);
    window.scrollTo(0,0);
  }
  function start(sample,profile) {
    const session=site && crypto.randomUUID(), counted=new Set();
    const count=action=>{
      if(!site || counted.has(action)) return;
      counted.add(action);
      site.countDemo(session,action);
    };
    const business=profile && {...profile,name:profile.business};
    answerWith(startDemo({sample,business,count}));
    count("started demo");
    history.replaceState(null,"","#home");
    window.scrollTo(0,0);
    function leave(destination) {
      if(destination==="Register") count("chose create account");
      answerWith(null);
      history.replaceState(null,"",location.pathname+location.search);
      setDemo(null);
      setSector("");
      go(destination);
    }
    setDemo({email:(sample?.business||business.name)+" · Demo",agreed:true,welcomed:true,voice:window.SpeechRecognition||window.webkitSpeechRecognition?"browser":false,demo:{leave,guide:Boolean(profile)}});
  }
  const btn = (label, fn, icon = <ArrowRight />, cl = "primary") => <button type="button" className={cl} onClick={fn}>{label}{icon}</button>;
  const form = (fn, body2, label) => <form onSubmit={(e) => {
    e.preventDefault();
    fn();
  }}>{body2}<button className="primary">{label}<ArrowRight /></button></form>;
  const title = (a, b) => <><small>{a}</small><h1>{b}</h1></>;
  const logo = <span className="brand"><Elephant/>Orma</span>;
  const link = (p) => <button className="link" onClick={() => go(p)}>{p}</button>;
  const top = <div className="line">{logo}{welcome ? <div className="welcome-links">{guideLink}{btn("Sign in",()=>go("Login"),null,"plain")}</div> : btn(page === "Get started" && !site ? "Sign out" : "Back", () => go(page==="Setup" ? "Get started" : "Welcome"), <ArrowLeft />, "plain")}</div>;
  function enterDemo(method){
    try {localStorage.setItem(methodKey,method)} catch {}
    // A new account starts with the business details.
    go(page==="Register" ? "Setup" : "Get started");
  }
  const lastUsed=method=>previousMethod()===method?<span className="last-method">Last used</span>:null;
  const hint = <p className="hint">Interactive demo · Use fictional details only. No account is created or email sent.</p>;
  let body;
  if (welcome) body = <div className="landing"><div className="turn-page"><div>{top}<div className="hero"><section><h1>What you promised.<br/><em>What you’re waiting on.</em></h1><p>Leads go quiet when follow-ups stop. Orma remembers what you and your customer promised, tells you when to follow up, and drafts the message for you to send.</p><div className="actions">{btn("Try the demo", () => go("Sample picker"))}{btn("Create account", () => go("Register"), <ArrowRight />, "outline")}</div><a className="explore" href="#how-it-works" onClick={event=>{event.preventDefault();document.getElementById("how-it-works").scrollIntoView({behavior:reduceMotion?"instant":"smooth"})}}>See how it works ↓</a></section>{watch?<Guide industry={industry} close={()=>setWatch(false)}/>:<Scene />}</div></div></div><Story begin={()=>go("Sample picker")}/></div>;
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
      {btn(page==="Sample picker"?"Explore Orma":"Try a sample",()=>start(industry),<ArrowRight/>,page==="Sample picker"?"primary":"outline")}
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
      <p className="hint">You can add your services and hours later.</p>
      <button className="primary">Save and continue <ArrowRight/></button>
    </form>
  </>;
  if (demo) return <MotionConfig reducedMotion="user"><Workspace me={demo}/></MotionConfig>;
  return <MotionConfig reducedMotion="user"><motion.main key={page} initial={reduceMotion ? false : { opacity: 0, y: 11 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: "easeOut" }}>{welcome ? body : <div className={watch?"split-guide":""}><div className="narrow">{!watch && <div className="guide-bar">{guideLink}</div>}{top}{body}</div>{watch && <Guide industry={industry} close={()=>setWatch(false)}/>}</div>}</motion.main><Feedback message={msg} clear={S}/></MotionConfig>;
}
