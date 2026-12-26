// The live site: Google sign-in and each owner's own saved data, drawn with the same parts as the demo.
import {useVoice} from "./voice.jsx";
import {AddForm, Directory} from "./companies.jsx";
import {readAddRequest,readForwardedAdd} from "./promise-draft.js";
import React, { useContext, useEffect, useRef, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import { ChevronDown, ArrowLeft, ArrowRight, BookOpen, Brain, Check, ChevronRight, Eye, House, MessageCircle, Mic, Plus, Send, UserRound, Users } from "lucide-react";
import { BusinessDetails } from "./business.jsx";
import { App, Brief, Composer, Elephant, Feedback, GuideDialog, OrmaChat, Site, TestDate, Week } from "./app.jsx";
import { matchCustomers } from "../src/deals.js";
import { call, chatSubject, clock, day, dealTitle, doneLabel, groupByCustomer, isoDay, isDoubtful, isOpen, livePriorities, messageWords, nameOf, planUse, reviewScore, shortDay, when } from "./live.mjs";
import { industries } from "./industries.mjs";
import { currentPush, disablePush, enablePush, pushSupport } from "./push.mjs";
import { maskDetails } from "../public/mask.js";

const sourceNames = { whatsapp: "WhatsApp", email: "Email", call: "Phone call", in_person: "In person" };
const owedNames = { owner: "You", customer: "Customer", unclear: "Not clear" };
import {DealFilters, statusNames} from "./deal-filters.jsx";
import { priceLabel, readAmount, rupees } from "../src/amounts.js";
import { noticeVersion } from "../src/notice.js";
const dealGroup = deal => deal.status === "closed" ? "closed" : deal.status;
const dealLabel = deal => deal.status === "closed" ? (deal.outcome === "lost" ? "Lost" : "Completed") : (deal.outcome === "accepted" ? "Confirmed · " : "") + statusNames[dealGroup(deal)];
const detailNames = { preference: "Preference", decider: "Who decides", question: "Question or worry", date: "Important date", contact: "How to reach them" };
const newsNames = { said_yes: "They said yes", said_no: "They said no", finished: "Everything is finished", value: "Price of the whole deal" };
const scopeNames = { included: "Included", on_hold: "On hold", dropped: "Not included" };
const scopeChange = (before, state) => [before, state].filter(Boolean).map(name => scopeNames[name]).join(" → ");
const newsOutcomes = { said_yes: "accepted", said_no: "lost", finished: "won" };
const languages = [["", "Detect automatically"], ["en-IN", "English"], ["hi-IN", "हिन्दी (Hindi)"], ["kn-IN", "ಕನ್ನಡ (Kannada)"], ["ml-IN", "മലയാളം (Malayalam)"], ["ta-IN", "தமிழ் (Tamil)"], ["te-IN", "తెలుగు (Telugu)"]];
const examples = [
  ["owner", "", "Spoke to Meera Nair about her kitchen and wardrobes for ₹2,50,000. I’ll send the first design by Friday. She’ll send the room measurements by Wednesday. She likes a matte finish."],
  ["customer", "Meera Nair", "Price is a bit high, my partner decides, and does it include installation? Maybe I’ll confirm by Friday."],
  ["customer", "Meera Nair", "Yes, let’s go ahead with the kitchen. I’ll pay the ₹25,000 advance on Friday."],
  ["owner", "", "Arun from Lotus Cafe wants a new signboard before the opening on 20 January 2027. I promised the samples by 5 January. He’ll choose the colours by 8 January. Call him only after 6 pm."],
];
// The saved data, the voice recorder and the way to report a change, for every part below.
const Live = React.createContext(null);
const go = hash => { location.hash = hash; };
const Option = ([value, label]) => <option key={value} value={value}>{label}</option>;
const NewUpdateButton = () => <button type="button" className="primary" onClick={() => go("#new")}>New update<Plus/></button>;
const Hint = ({ children }) => <p className="hint">{children}</p>;

// Runs one change, shows an error beside the button and lets the owner try again.
function Act({ children, run, ask, cl = "outline", icon, label }) {
  const { changed } = useContext(Live);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function click() {
    if (ask && !confirm(ask)) return;
    setBusy(true);
    setError("");
    try {
      await changed(await run());
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
  }
  return <span className="act"><button type="button" className={cl} aria-label={label} disabled={busy} onClick={click}>{children}{icon}</button>
    {error && <span className="error" role="alert">{error}</span>}</span>;
}

// A small form whose fields are read when it is sent. Without a label it has no button, because Save all sends it.
function Fill({ label, save, children, cl = "outline" }) {
  const { changed } = useContext(Live);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await changed(await save(name => String(fields.get(name) ?? "").trim(), fields));
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
  }
  return <form onSubmit={submit}>{children}{label && <button className={cl} disabled={busy}>{busy?"Saving…":label}</button>}{error && <p className="error" role="alert">{error}</p>}</form>;
}

/* Signing in */

function NoticeList({ contact }) {
  return <ul className="notice">
    <li><strong>What Orma saves:</strong> your email and Google account ID, and for each customer their name, company, deals (including which parts are included, on hold or dropped, and when that changed) and promises: what was promised, by whom, the date, amount, language, how certain it is, where it came from, and any follow-up Orma drafts. It also saves the customer details you confirm, such as preferences, who decides, questions, important dates and how to reach them, each with the few words it came from, plus your business profile, saved answers, private notes and the replies you save. It does not save the rest of the message you paste.</li>
    <li><strong>If you share a page with a customer:</strong> anyone with the link can see your name, your business, the customer’s first name, the deal’s title and price, and only the promises you mark as shared. What they send back is saved for you. You can pause or delete the page at any time.</li>
    <li><strong>What Orma remembers:</strong> which promises each customer kept, moved or cancelled, the replies you save, how you reword its drafts, and what you change, add or leave out when you check its suggestions. It uses these to read your next messages and to draft your next replies, including replies to other customers. It does not put one customer’s name in a draft for another. Only you can see this, and you can make it forget.</li>
    <li><strong>Who reads your text:</strong> OpenAI’s AI finds the names, promises, deals and details. When you add an update, ask a question, open a customer’s question or a promise is due, it also reads what you saved, including your earlier replies. OpenAI may keep the text for up to 30 days to check for misuse.</li>
    <li><strong>If you record a voice note or question:</strong> use made-up details. Sarvam AI turns it into text, and may keep recordings and use them to improve its AI. Orma does not keep the recording, and cannot hide spoken details first.</li>
    <li><strong>If you listen to a reply:</strong> Sarvam AI gets the text of that reply, which can include a customer’s name, and turns it into speech. Spoken replies are off until you turn them on or tap Read aloud.</li>
    <li><strong>Morning briefing:</strong> if something is due or a deal needs you, Orma sends one briefing at 9:15 am. If you turn on browser notifications on a device, Orma saves that device’s push address and sends a lock-screen-safe alert with no customer names. Otherwise, Orma emails you a short list with customer names and promises; Brevo sends it for us, so it handles your email address and that list, and every email has a link to stop them.</li>
    <li><strong>If you forward messages to Orma on WhatsApp:</strong> Orma only receives what you choose to forward, never your other chats. Those messages pass through Meta’s WhatsApp Business API (not end-to-end encrypted), OpenAI after phone numbers and emails are hidden, and Sarvam AI for voice notes. When a message does not say who it is from, Orma asks you in that chat and lists up to nine of your customers’ names and companies to tap, so Meta handles those too. Orma saves your WhatsApp number until you disconnect it in Settings. It keeps each forwarded message, or the words of a voice note, and what it found in it until you save or dismiss it, or for 7 days at most. It does not keep the voice note.</li>
    <li><strong>What Orma hides first:</strong> phone numbers, emails and other long numbers in your text. It does not hide names. Please change customer names before you add a message. Orma reads the text as soon as you paste or record.</li>
    <li><strong>Never paste:</strong> health, religion, bank, ID or children’s details.</li>
    <li><strong>Where it is kept:</strong> our database is on Supabase and the app runs on Railway. We count actions, such as “promise saved”, with PostHog, without any of your text. In the demo we count actions the same way, under a random number for that visit, and use a one-day cookie to see whether a signup follows a demo.</li>
    <li><strong>How long:</strong> until you delete it, or 31 January 2027 at the latest.</li>
    {contact && <li><strong>Questions or requests:</strong> <a href={"mailto:" + contact}>{contact}</a></li>}
  </ul>;
}
function Documents({ contact }) {
  const [open, setOpen] = useState("");
  return <div className="policies"><p>{["Terms", "Privacy Policy"].map((name, index) => <React.Fragment key={name}>{index > 0 && " · "}<button type="button" aria-expanded={open === name} onClick={() => setOpen(open === name ? "" : name)}>{name}</button></React.Fragment>)}</p>
    {open === "Terms" && <section><p>Orma is a student project in testing. You can use your real work, but change customer names and leave out phone numbers and private details. Use made-up details in voice notes. Only share material you have permission to use. Check every suggestion before you save it or act on it. Keep your own records during testing.</p></section>}
    {open === "Privacy Policy" && <section><NoticeList contact={contact}/><p>This browser remembers that you used Google to sign in. Clear site data to remove that label.</p></section>}</div>;
}
const signedInBefore = "orma.lastLogin";
const lastLogin = () => { try { return localStorage.getItem(signedInBefore); } catch { return null; } };

const query = new URLSearchParams(location.search);
const problems = {
  failed: "Google sign-in did not finish. Try again.",
  full: "Orma is full for now, so new people cannot join. If you joined before, sign in with the same Google account.",
};
// The short notice and its tick. The full text opens below it.
function Consent({ ticked, tick, contact }) {
  return <>
    <ul className="notice">
      <li>Orma saves your email, customers and promises, and AI services read what you add. Delete it all any time in Settings.</li>
      <li>Change customer names. Never add health, bank or ID details.</li>
    </ul>
    <Documents contact={contact}/>
    <label className="check"><input type="checkbox" checked={ticked} onChange={event => tick(event.target.checked)}/> I agree to the Terms and Privacy Policy. I’m allowed to use the messages I add, and I’ll remove details Orma doesn’t need.</label>
  </>;
}

// Google handles both, so the two pages differ only in what they say and in asking new people to agree.
function SignIn({ joining, go }) {
  const [ticked, tick] = useState(false);
  const problem = problems[query.get("signin")];
  const google = "/auth/google?" + new URLSearchParams(joining && ticked ? { agreed: noticeVersion } : {});
  return <>
    <h1>{joining ? "Create your Orma account" : "Welcome back"}</h1>
    {problem && <p className="error" role="alert">{problem}</p>}
    <p>{joining ? "A student project in testing. Free to join." : "Sign in to see your customers and promises."}</p>
    {joining ? <><Consent ticked={ticked} tick={tick}/>
      <button type="button" className="primary" disabled={!ticked} onClick={() => location.assign(google)}>Sign up with Google<ArrowRight/></button></>
      : <a className="primary" href={google}>Sign in with Google{lastLogin() === "google" && <span className="last-method">Last used</span>}<ArrowRight/></a>}
    <p className="policies">{joining ? "Already have an account? " : "New to Orma? "}<button type="button" onClick={() => go(joining ? "Login" : "Register")}>{joining ? "Sign in" : "Create an account"}</button></p>
  </>;
}

// Only for someone who signed in without agreeing on the sign-up page, or when the notice has changed.
function Agree({ me, done }) {
  const [ticked, tick] = useState(false);
  const [error, setError] = useState("");
  return <main><div className="narrow"><span className="brand"><Elephant/>Orma</span>
    <h1>Before you start</h1><Consent ticked={ticked} tick={tick} contact={me.contact}/>
    <button type="button" className="primary" disabled={!ticked} onClick={() => call("/api/agree", { noticeVersion }).then(done, problem => setError(problem.message))}>Agree and continue</button>
    {error && <p className="error" role="alert">{error}</p>}
  </div></main>;
}

/* Promises */

function CalendarLink({ title, dueAt, dueTime }) {
  const start = new Date(`${isoDay(dueAt)}T${dueTime?.slice(0, 5) ?? "09:00"}:00+05:30`);
  const stamp = date => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
  // Only the deal title goes to the calendar, not the promise or the name.
  return <a className="plain" target="_blank" rel="noopener" href={"https://calendar.google.com/calendar/render?" + new URLSearchParams({
    action: "TEMPLATE", text: title ? `Orma: ${title}` : "Orma: check a promise", dates: `${stamp(start)}/${stamp(new Date(+start + 15 * 60_000))}`, ctz: "Asia/Kolkata", details: location.origin,
  })}>Add to Google Calendar</a>;
}


function historyText(history) {
  const counts = [[history?.kept_on_time, "kept on time"], [history?.kept_late, "kept late"], [history?.date_changes, "moved to a new date"], [history?.cancelled, "cancelled"]]
    .filter(([count]) => count).map(([count, words]) => `${count} ${words}`);
  return counts.length ? `Their promises so far: ${counts.join(", ")}.` : "";
}
function remember(customer) {
  const useful = (customer?.details ?? []).filter(detail => ["preference", "decider", "contact"].includes(detail.kind));
  return useful.length ? `Remember: ${useful.map(detail => detail.text).join("; ")}.` : "";
}

// The server refuses a circle, so the list only leaves out the promise itself and finished ones.
function LinkPromise({ promise }) {
  const { saved, changed } = useContext(Live);
  const [error, setError] = useState("");
  const options = saved.promises.filter(other => other.customer_id === promise.customer_id && other.id !== promise.id && (isOpen(other) || other.id === promise.after_id));
  if (!options.length) return null;
  return <div className="link-promise"><label>What needs to happen first?<select value={promise.after_id ?? ""} onChange={async event => {
    setError("");
    try {
      await call("/api/promises/link", { promiseId: promise.id, afterId: event.target.value || null });
      await changed("Saved.");
    } catch (problem) {
      setError(problem.message);
    }
  }}><option value="">Nothing required</option>{options.map(other => Option([other.id, `${other.owed_by === "customer" ? "Customer" : "You"} · ${other.promise_text}`]))}</select></label>
    {error && <p className="error" role="alert">{error}</p>}</div>;
}

const markDone = async (promiseId, text) => {
  await call("/api/promises/result", { promiseId, result: "kept" });
  return { text: `Done: “${text}”.`, undo: async () => { await call("/api/promises/undo", { promiseId }); return "Undone. It is open again."; } };
};

function PromiseCard({ promise }) {
  const { saved } = useContext(Live);
  const [panel, setPanel] = useState("");
  const open = isOpen(promise);
  const step = open && saved.nextSteps.find(item => item.promise_id === promise.id);
  const result = body => call("/api/promises/result", { promiseId: promise.id, ...body });
  const quickDates = <div className="quick-dates" role="group" aria-label="Move to a new date"><span>Move to</span>{[["Tomorrow", 1], ["In 2 days", 2], ["Next week", 7]].map(([label, days]) =>
    <Act key={label} run={async () => {
      const dueDate = isoDay(Date.now() + days * 86_400_000);
      await result({ result: "moved", dueDate, dueTime: promise.due_time?.slice(0, 5) ?? null });
      setPanel("");
      return `Moved to ${day(`${dueDate}T12:00:00+05:30`)}.`;
    }}>{label}</Act>)}</div>;
  const toggle = (name, text) => <button type="button" className="plain" aria-expanded={panel === name} aria-label={`${text}: ${promise.promise_text}`} onClick={() => setPanel(panel === name ? "" : name)}>{text}<ChevronDown/></button>;
  const state = { open: "", due: "Due · ", kept: "Done · ", closed: "Closed · " }[promise.status];
  return <article className="promise">
    <small>{state}{owedNames[promise.owed_by]}{promise.certainty === "tentative" && " (maybe)"} · {promise.due_at ? when(promise.due_at, promise.due_time) : "No date"}</small>
    <h2>{promise.promise_text}</h2>
    {open && promise.after_id && <p className="hold">{promise.after_status === "kept" ? "✓ Ready. " : promise.after_status === "closed" ? "Check if this is still needed. Closed without being done: " : "On hold until this is done: "}{promise.after_text}</p>}
    <Hint>{[promise.price_text, `From ${sourceNames[promise.source] ?? "an earlier update"}`, open && promise.is_shared && "Shared with your customer"].filter(Boolean).join(" · ")}</Hint>
    {step && <section className="memory-source">
      {step.action_text !== promise.promise_text && <strong>{step.action_text}</strong>}
      <p>Why: {step.reason}</p>
      {historyText(step.history) && <p>{historyText(step.history)}</p>}
      {step.message && (step.sent_at ? <blockquote className="draft"><small>Message</small><p>{step.message}</p></blockquote> : <DraftMessage key={step.id} step={step}/>)}
      {step.sent_at && <p>You sent this. Orma checks again on {day(step.check_at)}.</p>}
      {step.check_at && !step.is_sample && step.sent_at && <CalendarLink title={step.deal_title} dueAt={step.check_at}/>}
    </section>}
    <div className="actions">
      {open && <Act label={`${doneLabel(promise.owed_by)}: ${promise.promise_text}`} icon={<Check/>} run={() => markDone(promise.id, promise.promise_text)}>{doneLabel(promise.owed_by)}</Act>}
      {open && promise.is_sample && promise.due_at && (!step || step.check_at) && <Act run={async () => { await call("/api/samples/jump", { promiseId: promise.id }); return "Jumped ahead. Review the next step above."; }}>{!step ? "Jump to due date" : step.sent_at ? "Jump 2 days (no reply)" : "Jump to next check"}</Act>}
      {open && toggle("move", "Move date")}
      {toggle("more", "More")}
    </div>
    {open && panel === "move" && <div className="promise-options">{quickDates}<Fill label="Save new date" save={async read => { await result({ result: "moved", dueDate: read("date"), dueTime: read("time") || null }); setPanel(""); return "New date saved."; }}>
      <div className="pair"><label>New date<input name="date" type="date" required defaultValue={promise.due_at ? isoDay(promise.due_at) : ""}/></label>
        <label>New time (optional)<input name="time" type="time" defaultValue={promise.due_time?.slice(0, 5) ?? ""}/></label></div>
    </Fill></div>}
    {panel === "more" && <div className="promise-options">
      {open && <><LinkPromise promise={promise}/>
        <div className="actions">
          {!promise.is_sample && promise.due_at && <CalendarLink title={promise.deal_title} dueAt={promise.due_at} dueTime={promise.due_time}/>}
          <Act run={async () => { await result({ result: "closed" }); return "Closed. Orma will stop following up on this."; }}>No longer needed</Act></div></>}
      <Act cl="danger" ask="Delete this promise for good?" run={async () => { await call("/api/promises/delete", { promiseId: promise.id }); return "Promise deleted. The change is saved."; }}>Delete</Act>
    </div>}
  </article>;
}

/* Home, deals and customers */

const Avatar = ({ customer }) => <b className="avatar" aria-hidden="true">{(customer.name ?? customer.company).split(/\s+/).map(word => [...word][0]).join("").slice(0, 2).toUpperCase()}</b>;
const Pill = ({ deal }) => <small className={deal.status === "needs_you" ? "amber" : "relationship-status"}>{dealLabel(deal)}</small>;
const Row = ({ customer, title, text, deal }) => <button className="row" onClick={() => go(`#customer/${customer.id}`)}>
  <Avatar customer={customer}/><span><strong>{title}</strong><span>{text}</span></span>{deal && <Pill deal={deal}/>}<ChevronRight/></button>;

function CustomerRows({ customers, empty }) {
  const { saved } = useContext(Live);
  return <div className="relationship-list">{customers.map(customer => {
    const deals = saved.deals.filter(deal => deal.customer_id === customer.id);
    const main = deals.find(deal => deal.status === "needs_you") ?? deals.find(deal => deal.status !== "closed") ?? deals[0];
    return <Row key={customer.id} customer={customer} title={nameOf(customer)} deal={main} text={[deals.map(dealTitle).join(", ") || "No deals yet", customer.is_sample && "Made up"].filter(Boolean).join(" · ")}/>;
  })}{!customers.length && <div className="list-empty"><p>{empty}</p></div>}</div>;
}

// Messages forwarded on WhatsApp. All are listed, so none waits unseen behind another.
function WhatsAppInbox() {
  const { saved, openForwarded } = useContext(Live);
  const items = saved.inbox ?? [];
  if (!items.length) return null;
  return <section className="wa-inbox"><h2>{items.length === 1 ? "1 message" : `${items.length} messages`} from WhatsApp</h2>
    {items.map(item => <article key={item.id} className="page-message"><small>{item.customer_id && `${nameOf(saved.customers.find(customer => customer.id === item.customer_id))} · `}Forwarded {day(item.created_at)}</small><p>{item.text.length > 200 ? `${item.text.slice(0, 200)}…` : item.text}</p>
      <div className="actions"><button type="button" className="primary" onClick={() => openForwarded(item)}>Review<ArrowRight/></button>
        <Act cl="plain" run={async () => { await call("/api/inbox/done", { id: item.id }); return "Message dismissed."; }}>Dismiss</Act></div></article>)}
  </section>;
}

function Home() {
  const { saved, dictate, startUpdate, startAdd, me, changed } = useContext(Live);
  const pasted = useRef(false);
  const {voice}=useContext(Live);
  const {previewDate,setPreviewDate} = useContext(Live);
  const actual = isoDay(Date.now());
  const today = previewDate || actual;
  const rows = livePriorities(saved, today);
  const week = [{ tasks: saved.promises.filter(promise => promise.due_at).map(promise => [promise.promise_text, isoDay(promise.due_at), promise.owed_by === "customer", false, isOpen(promise) ? null : promise.status]) }];
  function paste(event) {
    if (event.target.value.trim()) return;
    const text = event.clipboardData.getData("text");
    // A pasted chat has several lines, and the one-line box would run them together.
    if (text.trim().includes("\n")) {
      event.preventDefault();
      startUpdate(text, "customer");
    } else pasted.current = true;
  }
  const fresh = !saved.customers.length && !rows.length;
  const box = more => <div onPaste={paste} onInput={event => { if (!event.target.value) pasted.current = false; }}>
    <Composer {...more} recording={!!voice.phase} dictate={dictate} submit={text => {
      if (pasted.current) startUpdate(text, "customer");
      else startAdd(text) || startUpdate(text, "owner");
      pasted.current = false;
    }}/>
  </div>;
  return <>
    <header className="relationship-header"><div><p>{day(today)}{saved.business && ` · ${saved.business.name}`}</p><h1 tabIndex={-1}>{saved.business ? `Hello, ${saved.business.owner}` : "What needs you today"}</h1></div>
      {!fresh && <TestDate live today={today} baseline={actual} change={value=>setPreviewDate(value===actual ? "" : value)}/>}
      </header>
    <div className="home-actions">
    <WhatsAppInbox/>
    {fresh ? <section className="first-note"><h2>What did you last agree with a customer?</h2>
      {box({ placeholder: me.voice ? "Type, speak or paste a chat…" : "Type or paste a chat…" })}
      <div className="actions"><button type="button" className="outline" onClick={() => go("#add")}>Add a customer<Plus/></button>
        <button type="button" className="plain" onClick={() => go("#new")}>See an example</button></div>
    </section> : <>{box()}<Brief rows={rows} open={id => go(`#customer/${id}`)} done={row => markDone(row.promiseId, row.action).then(changed, problem => changed(problem.message))}/></>}

    {!saved.business && <article className="setup-reminder"><h2>Finish setting up your business</h2><p>Add your name and business name so Orma can personalise your workspace.</p>
      <button type="button" className="outline" onClick={() => go("#business")}>Set up my business<ArrowRight/></button></article>}
    {!fresh && <Week items={week} today={today}/>}
    </div>
  </>;
}

const dealStatuses = Object.keys(statusNames);
function DealBoard({ saved, filter }) {
  const byStatus = status => saved.deals.filter(deal => dealGroup(deal) === status);
  const openDeal = deal => go(`#customer/${deal.customer_id}`);
  const statuses = filter === "all" ? dealStatuses : [filter];
  return <section className="deal-board" aria-label="Deals by status">
    <div className="deal-board-columns">
      {statuses.map(status => {
        const deals = byStatus(status);
        return <section key={status} className={"deal-board-column" + (filter === "all" && !deals.length ? " empty" : "")} aria-labelledby={`deal-status-${status}`}>
          <header><h2 id={`deal-status-${status}`}>{statusNames[status]}</h2><span>{deals.length}</span></header>
          <div className="deal-board-cards">
            {deals.map(deal => {
              const customer = saved.customers.find(item => item.id === deal.customer_id);
              const next = deal.next && `Next: ${deal.next.promise_text}`;
              const summary = [deal.value_text, next || deal.why].filter(Boolean).join(" · ");
              return customer && <button type="button" className="deal-board-card" key={deal.id} onClick={() => openDeal(deal)}>
                <strong>{dealTitle(deal)}</strong>
                <span>{nameOf(customer)}</span>
                {deal.status === "closed" && <em className={deal.outcome === "lost" ? "deal-outcome lost" : "deal-outcome completed"}>{deal.outcome === "lost" ? "Lost" : "Completed"}</em>}
                {summary && <small>{summary}</small>}
                <ChevronRight aria-hidden="true" />
              </button>;
            })}
            {!deals.length && <p className="deal-board-empty">No deals here yet.</p>}
          </div>
        </section>;
      })}
    </div>
  </section>;
}

// Each status is its own page, so the chosen view is kept outside it.
let dealView = "list";
function Deals({ part }) {
  const { saved } = useContext(Live);
  const [view, showView] = useState(dealView);
  const setView = name => showView(dealView = name);
  const filter = Object.hasOwn(statusNames, part ?? "") ? part : "all";
  const matching = name => saved.deals.filter(deal => name === "all" || dealGroup(deal) === name);
  const rank = Object.keys(statusNames);
  const deals = matching(filter).sort((one, other) => rank.indexOf(dealGroup(one)) - rank.indexOf(dealGroup(other)));
  return <><div className="section-heading"><h1 tabIndex={-1}>Deals</h1><div className="actions"><div className="deal-view-toggle" role="group" aria-label="Deals view"><button type="button" className={view === "board" ? "active" : ""} aria-pressed={view === "board"} onClick={() => setView("board")}>Board</button><button type="button" className={view === "list" ? "active" : ""} aria-pressed={view === "list"} onClick={() => setView("list")}>List</button></div><button type="button" className="outline" onClick={() => go("#add/deal")}>New deal<Plus/></button></div></div><p>Open a deal to see what you promised, what you’re waiting for and why.</p>
    <DealFilters filter={filter} matching={matching} change={name=>go(name==="all"?"#deals":"#deals/"+name)}/>
    {view === "board" && saved.deals.length ? <DealBoard saved={saved} filter={filter}/> : <div className="relationship-list deal-list">{deals.map(deal => {
      const customer = saved.customers.find(item => item.id === deal.customer_id);
      const next = deal.next && `Next: ${deal.next.promise_text} (${owedNames[deal.next.owed_by].toLowerCase()}${deal.next.due_at ? `, ${shortDay(deal.next.due_at)}` : ""})`;
      return customer && <Row key={deal.id} customer={customer} title={nameOf(customer)} deal={deal} text={[dealTitle(deal), deal.value_text, deal.status === "needs_you" ? deal.why : next || deal.why].filter(Boolean).join(" · ")}/>;
    })}{!deals.length && <div className="list-empty"><p>{saved.deals.length ? "No deals here." : "No deals yet. Choose New deal to get started."}</p></div>}</div>}</>;
}

function Customers() {
  const { saved } = useContext(Live);
  const [search, setSearch] = useState("");
  return <><div className="section-heading"><h1 tabIndex={-1}>Customers</h1><div className="actions"><button type="button" className="outline" onClick={() => go("#add")}>Add customer<Plus/></button></div></div>
    <Directory people={saved.customers.map(p=>({...p,note:[p.note,remember(p)].filter(Boolean).join(" ")}))}
      deals={saved.deals.map(d=>({id:d.customer_id,title:dealTitle(d),closed:d.status==="closed",status:dealLabel(d),value:d.value_text,amount:d.value_amount}))}
      tasks={livePriorities(saved,isoDay(Date.now()))} open={id=>go("#customer/"+id)} history={p=><History id={p.id}/>}>
      <input type="search" aria-label="Search customers" placeholder="Search customers" value={search} onChange={event => setSearch(event.target.value)}/>
      <CustomerRows customers={saved.customers.filter(customer => nameOf(customer).toLowerCase().includes(search.trim().toLowerCase()))} empty={saved.customers.length ? "No customer matches." : "No customers yet. Add one, or save an update about them."}/>
    </Directory></>;
}

// #add for someone new, #add/<customer> for a new deal, or opened by typing “add a new customer Rohan”.
function Add({ id, start: request }) {
  const { saved, changed, startUpdate } = useContext(Live);
  const customer = saved.customers.find(item => item.id === id);
  const newDeal = id === "deal";
  if (id && !newDeal && !customer) return <><h1 tabIndex={-1}>Customer not found</h1><p>This customer no longer exists.</p></>;
  async function save(read, customerId) {
    const added = await call("/api/customers/add", { customerId, person: read("name"), company: read("company"), deal: read("title"), value: read("value"), amount: readAmount(read("amount")), isSample: Boolean(read("sample")) });
    await changed(added.dealId ? "Deal saved." : customerId ? "Already saved. This is their page." : "Customer saved.");
    go(`#customer/${added.customerId}`);
  }
  return <AddForm newDeal={newDeal} customers={saved.customers} customer={customer} start={request?.start} save={save} asUpdate={request && (() => startUpdate(request.text, "owner", request.inboxId))}
    price={<PriceInputs label="Price (optional)"/>}
    sample={<label className="check"><input type="checkbox" name="sample"/> This is made up. I’m only trying Orma.</label>}/>;
}

// What a customer sent from the shared page. Nothing changes until the owner chooses.
function PageMessage({ message }) {
  const done = reply => call("/api/messages/handled", { messageId: message.id, reply });
  const act = (label, run, text) => <Act run={async () => { await run(); await done(); return text; }}>{label}</Act>;
  const result = more => call("/api/promises/result", { promiseId: message.promise_id, ...more });
  const outcome = value => call("/api/deals/outcome", { dealId: message.deal_id, outcome: value });
  return <article className="page-message"><small>From the shared page · {shortDay(message.created_at)}</small><h2>{messageWords(message)}</h2>
    {message.new_date && <p>New date they asked for: {day(`${message.new_date}T12:00:00+05:30`)}</p>}
    {message.kind !== "message" && message.text && <p>“{message.text}”</p>}
    {message.kind === "message" && <Fill label="Save reply on the page" save={async read => { await done(read("reply")); return "Reply saved. Your customer sees it on the shared page."; }}><label>Your reply<textarea name="reply" required maxLength={500}/></label></Fill>}
    {message.kind === "report" && <p>The page is paused. Check it before you resume it.</p>}
    <div className="actions">
      {message.kind === "accept" && act("Record their yes", () => outcome("accepted"), "Saved. This deal is in progress.")}
      {message.kind === "decline" && act("Close this deal as lost", () => outcome("lost"), "Saved. This deal is closed as lost.")}
      {message.kind === "done" && act("Yes, mark as done", () => result({ result: "kept" }), "Saved as done.")}
      {message.kind === "more_time" && act("Agree to the new date", () => result({ result: "moved", dueDate: message.new_date, dueTime: null }), "New date saved.")}
      <Act cl="plain" run={async () => { await done(); return "Saved. Nothing else changed."; }}>{message.kind === "call" ? "I have called them" : "Dismiss"}</Act>
    </div></article>;
}

// One promise on the shared page or off it.
function ShareTick({ promise }) {
  const { changed } = useContext(Live);
  const [busy, setBusy] = useState(false);
  async function set(shared) {
    setBusy(true);
    try {
      await call("/api/promises/share", { promiseId: promise.id, shared });
      await changed(shared ? "Saved. Your customer can see this promise on the page." : "Saved. This promise is private.");
    } catch (problem) {
      await changed(problem.message);
    }
    setBusy(false);
  }
  return <label className="check"><input type="checkbox" checked={promise.is_shared} disabled={busy} onChange={event => set(event.target.checked)}/> {promise.promise_text}</label>;
}

function ShareBox({ deal, promises }) {
  const { saved, me } = useContext(Live);
  const change = (action, text) => async () => { await call("/api/shares/change", { dealId: deal.id, action }); return text; };
  const shared = promises.filter(promise => promise.is_shared && promise.status !== "closed").length;
  const url = deal.share && `${location.origin}/p/${deal.share.token}`;
  return <details className="share"><summary>Share a page with this customer{deal.share && (deal.share.paused ? " (paused)" : " (on)")}</summary>
    <p>They see your name, your business, this deal’s title and price, and the promises you tick below ({shared} now). They can reply, but nothing changes until you confirm it.</p>
    {promises.filter(promise => isOpen(promise) || (promise.is_shared && promise.status !== "closed")).map(promise => <ShareTick key={promise.id} promise={promise}/>)}
    {!deal.value_text && !shared && <p><strong>Nothing to agree to yet.</strong> Add a price or tick a promise first, and your customer can say yes or no.</p>}
    {!saved.business ? <button type="button" className="outline" onClick={() => go("#business")}>Add your name and business first<ArrowRight/></button>
      : !deal.share ? <Act icon={<Send/>} run={change("on", "Saved. The link is ready.")}>Create the link</Act> : <>
        {me.demo ? <Hint>In the real app you get a link to send on WhatsApp. In the demo, open the page here and reply as the customer.</Hint> : <label>Link<input readOnly value={url} onFocus={event => event.target.select()}/></label>}
        <div className="actions">{me.demo ? <button type="button" className="outline" onClick={() => me.demo.preview(deal.share.token)}>Preview shared page<Eye/></button> : <><a className="outline" target="_blank" rel="noopener" href={url}>Preview shared page</a>
          <a className="outline" target="_blank" rel="noopener" href={"https://wa.me/?text=" + encodeURIComponent(`Here is what we agreed${deal.title ? ` for ${deal.title}` : ""}: ${url}`)}>Send on WhatsApp</a></>}
          {deal.share.paused ? <Act run={change("resume", "Saved. The page is on.")}>Resume page</Act> : <Act run={change("pause", "Saved. The page is paused.")}>Pause page</Act>}
          <Act cl="danger" ask="Delete this link for good? Replies sent from the page are deleted too." run={change("stop", "Link deleted. The change is saved.")}>Delete link</Act></div></>}
  </details>;
}

// The owner writes the reply and sends it themselves. Every reply they save teaches the next draft.
function AnswerQuestion({ detail }) {
  const { saved } = useContext(Live);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState(detail.draft);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (detail.draft) return setDraft(detail.draft);
    let here = true;
    call("/api/details/draft", { detailId: detail.id }).then(found => here && setDraft(found), error => here && setProblem(error.message));
    return () => { here = false; };
  }, [detail.id, detail.draft]);
  useEffect(() => { if (draft?.status === "ready") setText(current => current || draft.text); }, [draft]);
  const source = (draft?.from ?? []).map(id => {
    const customer = saved.customers.find(item => item.details.some(other => other.id === id));
    return customer ? `your reply to ${customer.name ?? customer.company}` : saved.answers.some(item => item.id === id) ? "your saved answers" : "an earlier reply";
  });
  return <>
    {!draft && !problem && <Hint>Looking at your earlier replies…</Hint>}
    {problem && <Hint>No draft this time. {problem}</Hint>}
    {draft?.status === "check" && <section className="memory-source"><small>Orma needs one fact from you</small><p><strong>{draft.check}</strong></p><Hint>Write your reply below. Orma will remember it for next time.</Hint></section>}
    <label>{draft?.status === "ready" ? "Draft reply (not sent)" : "Your reply"}<textarea maxLength={500} value={text} onChange={event => setText(event.target.value)} placeholder="Write or edit the message before sending"/></label>
    {draft?.status === "ready" && <Hint>Based on {[...new Set(source)].join(" and ") || "your business profile"}.</Hint>}
    {draft?.one_off && <p className="error">Check the amount or date. It comes from what you told someone else.</p>}
    <div className="actions">{text.trim() && <a className="outline" target="_blank" rel="noopener" href={"https://wa.me/?text=" + encodeURIComponent(text.trim())}>Open in WhatsApp</a>}
      <Act icon={<Check/>} run={async () => {
        await call("/api/details/answered", { detailId: detail.id, reply: text });
        return text.trim() ? "Saved. Orma will use this reply to draft similar ones." : "Saved. Orma will stop reminding you about this.";
      }}>I have answered this</Act></div></>;
}

// The owner can reword the draft here, which is how Orma learns their style.
function DraftMessage({ step }) {
  const { saved } = useContext(Live);
  const [text, setText] = useState(step.message);
  return <><label>Draft message (not sent)<textarea maxLength={1000} value={text} onChange={event => setText(event.target.value)}/></label>
    <Hint>{saved.style_edits > 1 ? "Written in the style of messages you reworded before. Edit it here, so Orma keeps learning." : "Edit it here before you send it, so Orma learns how you write."}</Hint>
    <div className="actions">{text.trim() && <a className="outline" target="_blank" rel="noopener" href={"https://wa.me/?text=" + encodeURIComponent(text.trim())}>Open in WhatsApp</a>}
      <Act run={async () => `Saved as sent. Orma checks again on ${day((await call("/api/next-steps/sent", { stepId: step.id, message: text })).checkAt)}.`}>I sent this message</Act></div></>;
}

// What is part of the work now. Changing a part keeps the old state in the history.
function Scope({ deal }) {
  const { changed } = useContext(Live);
  const [error, setError] = useState("");
  async function save(item, state) {
    setError("");
    try {
      await call("/api/deals/scope", { dealId: deal.id, item, state });
      await changed("Saved.");
    } catch (problem) {
      setError(problem.message);
    }
  }
  return !!deal.scope.length && <div className="scope"><h3>Parts of this work</h3>
    {deal.scope.map(part => <label key={part.item}><span>{part.item}</span><select value={part.state} onChange={event => save(part.item, event.target.value || null)}>
      {Object.entries(scopeNames).map(Option)}<option value="">Remove from this list</option></select></label>)}
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}

function Changes({ id }) {
  const { saved } = useContext(Live);
  const changes = saved.changes.filter(change => change.customer_id === id).slice(0, 5);
  return !!changes.length && <section className="customer-note"><h2>What changed</h2>
    {changes.map((change, index) => <p key={index}><small>{shortDay(change.at)}</small> {eventWords[change.kind](change)}</p>)}</section>;
}

// The owner's own words for a price, and the rupee amount used in totals. New words get a new amount.
function PriceInputs({ label, at = "", text, amount }) {
  const [words, setWords] = useState(text ?? "");
  const [digits, setDigits] = useState(amount ? String(amount) : "");
  const counted = readAmount(digits);
  return <><label>{label}<input name={at + "value"} maxLength={60} value={words} onChange={event => { setWords(event.target.value); setDigits(String(readAmount(event.target.value) ?? "")); }}/></label>
    {words.trim() && <><label>In rupees, for totals<input name={at + "amount"} inputMode="decimal" maxLength={20} value={digits} onChange={event => setDigits(event.target.value)} placeholder="Such as 45000"/></label>
      <Hint>{counted ? `Counts as ${rupees(counted)} in your totals.` : "Orma is not sure of the exact amount. Type it in digits, or leave it empty to keep it out of your totals."}</Hint></>}</>;
}

function DealCard({ deal }) {
  const { saved } = useContext(Live);
  const promises = saved.promises.filter(promise => promise.deal_id === deal.id);
  const finished = promises.filter(promise => !isOpen(promise));
  // The same rule as the shared page: with no price and no promise, there is nothing to agree to or finish.
  const started = deal.value_text || promises.length > 0 || deal.outcome === "accepted";
  const outcome = (label, value, message, ask) => <Act ask={ask} run={async () => { await call("/api/deals/outcome", { dealId: deal.id, outcome: value }); return message; }}>{label}</Act>;
  return <section className="deal"><div className="section-heading"><h2>{dealTitle(deal)}</h2><Pill deal={deal}/></div>
    {deal.value_text && <p>{priceLabel(deal.value_text, deal.value_amount)}</p>}<Hint>Why: {deal.why}</Hint>
    <Scope deal={deal}/>
    {saved.messages.filter(message => message.deal_id === deal.id).map(message => <PageMessage key={message.id} message={message}/>)}
    {promises.filter(isOpen).map(promise => <PromiseCard key={promise.id} promise={promise}/>)}
    <details className="deal-menu"><summary>Update this deal</summary>
    <div className="actions">{deal.status === "closed" ? outcome("Reopen this deal", "open", "Reopened. The change is saved.") : <>
      {started && (deal.outcome === "accepted" ? outcome("They have not said yes", "open", "Change saved.") : outcome("They said yes", "accepted", "Saved. This deal is in progress."))}
      {started && outcome("Finished", "won", "Saved. This deal is closed as won.")}
      {outcome("They said no", "lost", "Saved. This deal is closed as lost.", "Close this deal as lost? Its open promises close too.")}</>}</div>
    <details><summary>Change title or price</summary><Fill label="Save" save={async read => { await call("/api/deals/save", { dealId: deal.id, title: read("title"), value: read("value"), amount: readAmount(read("amount")) }); return "Saved."; }}>
      <label>What they are buying<input name="title" maxLength={60} defaultValue={deal.title ?? ""}/></label>
      <PriceInputs key={`${deal.value_text}/${deal.value_amount}`} label="Price of the whole deal" text={deal.value_text} amount={deal.value_amount}/></Fill></details>
    <ShareBox deal={deal} promises={promises}/></details>
    {!!finished.length && <details><summary>Finished promises ({finished.length})</summary>{finished.map(promise => <PromiseCard key={promise.id} promise={promise}/>)}</details>}
  </section>;
}

// The boxes for one detail. readDetail turns them back into what the server saves.
function DetailFields({ detail = {}, at = "" }) {
  const [kind, setKind] = useState(detail.kind ?? "preference");
  return <>
    {!detail.id && <label>Kind<select name={at + "kind"} value={kind} onChange={event => setKind(event.target.value)}>{Object.entries(detailNames).map(Option)}</select></label>}
    <label>Detail<input name={at + "text"} required maxLength={160} defaultValue={detail.text ?? ""}/></label>
    {kind === "date" && <label>Date<input name={at + "date"} type="date" defaultValue={detail.date ?? ""}/></label>}
    {kind === "contact" && <label>Not before (optional)<input name={at + "time"} type="time" defaultValue={(detail.contact_time ?? detail.time)?.slice(0, 5) ?? ""}/></label>}
  </>;
}
const readDetail = (read, detail = {}, at = "") => ({ kind: read(at + "kind") || detail.kind, text: read(at + "text"), date: read(at + "date") || null, time: read(at + "time") || null, evidence: detail.evidence });

function DetailCard({ detail }) {
  return <article><small>{[detailNames[detail.kind], detail.date && day(`${detail.date}T12:00:00+05:30`), detail.contact_time && `not before ${clock(detail.contact_time)}`, detail.resolved_at && "answered"].filter(Boolean).join(" · ")}</small>
    <h2>{detail.text}</h2>{detail.quote && <Hint>From your message: “{detail.quote}”</Hint>}
    {detail.reply && <p>You replied: “{detail.reply}”</p>}
    {detail.kind === "question" && !detail.resolved_at && <AnswerQuestion detail={detail}/>}
    <details><summary>Change</summary><Fill label="Save" save={async read => { await call("/api/details/save", { ...readDetail(read, detail), detailId: detail.id }); return "Saved."; }}><DetailFields detail={detail}/></Fill>
      <Act cl="danger" run={async () => { await call("/api/details/delete", { detailId: detail.id }); return "Detail deleted. The change is saved."; }}>Delete</Act></details>
  </article>;
}

const eventWords = {
  promise: event => `${event.info === "owner" ? "You" : "They"} promised: ${event.text}`,
  kept: event => `Done: ${event.text}`,
  moved: event => `Moved ${event.info.split("/").map(date => date && shortDay(`${date}T12:00:00+05:30`)).filter(Boolean).join(" → ")}: ${event.text}`,
  page: event => `From the shared page, ${{ accept: "they said yes", decline: "they said no", done: "they say it is done", more_time: "they want more time", message: "they wrote", call: "they asked for a call", report: "the page was reported" }[event.info]}${event.text ? `: ${event.text}` : ""}`,
  closed: event => `No longer needed: ${event.text}`,
  scope: event => `${scopeChange(...event.info.split("/"))}: ${event.text}`,
  sent: event => `You sent: “${event.text}”`,
  detail: event => `${detailNames[event.info]}: ${event.text}`,
  answered: event => `You answered: ${event.text}${event.info ? ` “${event.info}”` : ""}`,
  deal: event => `${{ open: "Reopened", accepted: "They said yes", won: "Finished", lost: "They said no" }[event.info]}: ${event.text}`,
};
function History({ id }) {
  const { saved } = useContext(Live);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    call(`/api/customers/events?id=${id}`).then(data => { if (current) setEvents(data.events); }, problem => { if (current) setError(problem.message); });
    return () => { current = false; };
  }, [id, saved]);
  return <article className="relationship-history">{error ? <p className="error">{error}</p> : !events ? <p>Loading…</p> : !events.length ? <p>Nothing yet.</p>
    : events.map((event, index) => <p key={index}><small>{shortDay(event.at)}</small> {eventWords[event.kind](event)}</p>)}</article>;
}

function Customer({ id, part }) {
  const { saved } = useContext(Live);
  const customer = saved.customers.find(item => item.id === id);
  if (!customer) return <><h1 tabIndex={-1}>Customer not found</h1><p>This customer no longer exists.</p></>;
  const deals = saved.deals.filter(deal => deal.customer_id === id).sort((one, other) => (one.status === "closed") - (other.status === "closed"));
  const tab = ["history", "knows"].includes(part) ? part : "now";
  return <>
    <header className="customer-heading"><Avatar customer={customer}/><div>{customer.name && customer.company && <small>{customer.company}</small>}<h1 tabIndex={-1}>{customer.name ?? customer.company}</h1></div><NewUpdateButton/></header>
    {customer.is_sample && <Hint>Made up, for trying Orma.</Hint>}
    <div className="customer-tabs" role="group" aria-label="Customer views">{[["now", "Now"], ["history", "History"], ["knows", "What Orma knows"]].map(([key, label]) =>
      <button key={key} aria-pressed={tab === key} onClick={() => go(`#customer/${id}/${key}`)}>{tab === key && <span className="view-selection"/>}<span>{label}</span></button>)}</div>
    {tab === "history" ? <History id={id}/> : tab === "knows" ? <>
      <p>{historyText(customer.history) || "No finished promises yet, so Orma cannot say how reliable they are."}</p>
      <article><Fill label="Save note" save={async read => { await call("/api/customers/note", { customerId: id, note: read("note") }); return "Note saved."; }}>
        <label>Private note<textarea name="note" maxLength={1000} defaultValue={customer.note ?? ""} placeholder="Anything to remember next time. Leave out health, religion, bank and ID details."/></label></Fill></article>
      {customer.details.map(detail => <DetailCard key={detail.id} detail={detail}/>)}
      <details><summary>Add a detail</summary><Fill label="Add" save={async read => { await call("/api/details/save", { ...readDetail(read), customerId: id }); return "Saved."; }}><DetailFields/></Fill></details>
      <details><summary>Change name or company</summary><Fill label="Save" save={async read => { await call("/api/customers/save", { customerId: id, person: read("person"), company: read("company") }); return "Saved."; }}>
        <label>Person<input name="person" maxLength={60} defaultValue={customer.name ?? ""}/></label><label>Company<input name="company" maxLength={60} defaultValue={customer.company ?? ""}/></label></Fill></details>
      <Act cl="danger" ask={`Delete ${nameOf(customer)} and all their deals, promises and details for good?`} run={async () => { await call("/api/customers/delete", { customerId: id }); go("#customers"); return "Customer deleted. The change is saved."; }}>Delete this customer</Act>
      <Hint>Orma knows only what you told it here. It does not look people up.</Hint>
    </> : <>
      {customer.warnings.map(text => <p key={text} className="error">Check the date: {text}</p>)}
      <Changes id={id}/>
      {(customer.note || remember(customer)) && <section className="customer-note">{customer.note && <p>{customer.note}</p>}{remember(customer) && <p>{remember(customer)}</p>}</section>}
      {customer.details.filter(detail => detail.kind === "question" && !detail.resolved_at).map(detail => <DetailCard key={detail.id} detail={detail}/>)}
      {deals.map(deal => <DealCard key={deal.id} deal={deal}/>)}{!deals.length && <p>No deals yet.</p>}
      <div className="actions"><button type="button" className="outline" onClick={() => go(`#add/${id}`)}>New deal<Plus/></button></div>
      {customer.drafts_paused && <><Act run={async () => { await call("/api/customers/pause", { customerId: id, paused: false }); return "Saved. Orma will draft messages again."; }}>Resume assistant</Act>
        <Hint>Paused. You still get reminders, without drafted messages.</Hint></>}
    </>}
  </>;
}

/* Memory and account */

const AnswerForm = ({ item }) => <Fill label="Save answer" save={async read => { await call("/api/answers/save", { id: item?.id, question: read("question"), answer: read("answer") }); return "Answer saved."; }}>
  <label>Customer question<input name="question" required maxLength={200} defaultValue={item?.question ?? ""}/></label>
  <label>Your answer<textarea name="answer" required maxLength={500} defaultValue={item?.answer ?? ""}/></label></Fill>;

function Business() {
  const { saved,finishSetup,first } = useContext(Live);
  const mine = saved.business ?? {};
  const [sector, setSector] = useState(mine.industry ?? "");
  const text = (name, label, placeholder, required, max = 200) => <label>{label}<input name={name} required={required} maxLength={max} placeholder={placeholder} defaultValue={mine[name] ?? ""}/></label>;
  return <><h1 tabIndex={-1}>{first?"Let’s set up your business":"Your business"}</h1><p>Your name and business appear on pages you share. {first?"You can add your services and hours later.":"Services, area and hours become saved answers in Settings."}</p>
    <Fill cl="primary" label={first?"Save and continue":"Save"} save={async read => { await call("/api/business/save", Object.fromEntries(["owner", "name", "industry", "services", "area", "hours"].map(name => [name, read(name)]))); finishSetup(); return "Business profile saved."; }}>
      {text("owner", "Your name", "e.g. Priya", true, 60)}{text("name", "Business name", "e.g. Cedar Studio", true, 60)}
      <label>Industry<select name="industry" required value={sector} onChange={event => setSector(event.target.value)}><option value="" disabled>Choose your industry</option>{[...industries.map(item => item.name), "Other"].map(name => Option([name, name]))}</select></label>
      {!first && <BusinessDetails industry={sector} saved={mine}/>}</Fill></>;
}

const quoted = list => list.slice(0, 3).map(text => `“${text}”`).join(", ");
function Memory() {
  const { saved } = useContext(Live);
  const score = reviewScore(saved.reviews);
  const learned = saved.lessons.length || Object.values(saved.habits).some(list => list.length);
  return <><h1 tabIndex={-1}>Saved answers and learning</h1><h2>Saved answers</h2><p>Answers you give often. Orma uses them to draft replies, and you check each one before sending.</p>
    {saved.answers.map(item => <article key={item.id}><small>{{ profile: "From your business profile", owner: "Written by you", reply: "Saved from a reply" }[item.source]}</small><h2>{item.question}</h2><p>{item.answer}</p>
      {item.source === "profile" ? <button type="button" className="plain" onClick={() => go("#business")}>Change in business profile</button> : <details><summary>Change</summary><AnswerForm item={item}/>
        <Act cl="danger" run={async () => { await call("/api/answers/delete", { id: item.id }); return "Answer deleted. The change is saved."; }}>Delete</Act></details>}</article>)}
    <details key={saved.answers.length}><summary>Add an answer</summary><AnswerForm/></details>
    <h2>Replies Orma learns from</h2><p>Orma uses the replies you save to draft the next ones. It checks your business area first, and asks you when a fee, price or place is not clear.</p>
    {saved.customers.flatMap(customer => customer.details.filter(detail => detail.reply).map(detail => [customer, detail])).map(([customer, detail]) => <article key={detail.id}><small>Your reply to {nameOf(customer)}{!detail.learn && " · not used"}</small><h2>{detail.text}</h2><p>{detail.reply}</p>
      <Act cl="plain" run={async () => { await call("/api/details/learn", { detailId: detail.id, learn: !detail.learn }); return detail.learn ? "Saved. Orma will not use this reply." : "Saved. Orma will use this reply again."; }}>{detail.learn ? "Do not use this for drafts" : "Use this for drafts"}</Act></article>)}
    {!saved.customers.some(customer => customer.details.some(detail => detail.reply)) && <article><p>Nothing yet. Reply to a customer’s question on their page.</p></article>}
    <h2>How well Orma reads for you</h2>
    <article>{score.last ? <><p><strong>{score.last.right} of your last {score.last.total} promises needed no changes.</strong></p>
      {score.before && <p>The ten before that: {score.before.right} of {score.before.total}.</p>}
      <Hint>Made-up examples do not count.</Hint></> : <p>No promises reviewed yet. Made-up examples do not count.</p>}</article>
    <h2>What Orma learned from you</h2><p>When you correct the same thing twice, Orma remembers it and uses it next time.</p>
    <article>{saved.lessons.map(({ kind, words, means }) => <p key={kind + words}>{kind === "who" ? `Promises like “${words}” are for ${means === "owner" ? "you" : "the customer"} to do.` : kind === "name" || kind === "deal" ? `“${words}” is saved as “${means}”.` : `“${words}” means ${kind === "time" ? clock(means) : means}.`}</p>)}
      {!!saved.habits.removed.length && <p>You usually leave out things like {quoted(saved.habits.removed.map(item => item.text))}.</p>}
      {!!saved.habits.missed.length && <p>Orma looks harder for promises like {quoted(saved.habits.missed)}.</p>}
      {!!saved.habits.wording.length && <p>Orma words items the way you rewrote these: {quoted(saved.habits.wording.map(item => item.to))}.</p>}
      {saved.style_edits > 1 && <p>Orma writes follow-ups in your style, from {saved.style_edits} messages you reworded.</p>}
      {learned || saved.style_edits ? <Act run={async () => { await call("/api/lessons/forget", {}); return "Forgotten. The change is saved."; }}>Forget all of this</Act> : <p>Nothing yet.</p>}</article>
    <Hint>What Orma knows about each customer is on that customer’s page.</Hint></>;
}
// Connects the number an owner forwards from. The code goes from their own WhatsApp, which proves the number is theirs.
function WhatsAppSetting() {
  const { me } = useContext(Live);
  const [linked, setLinked] = useState(me.whatsapp.linked);
  const [link, setLink] = useState(null);
  const check = () => call("/api/me").then(({ whatsapp }) => { setLinked(whatsapp?.linked ?? null); if (whatsapp?.linked) setLink(null); }, () => {});
  // The owner leaves for WhatsApp and comes back, so it is checked again then.
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && check();
    check();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  return <article className="preferences"><h2>WhatsApp</h2>
    {linked ? <><p>Connected to your number ending {linked}.</p>
      <Hint>Forward a customer’s message or voice note to Orma on WhatsApp. Save it from Orma’s reply, or check it on Home.</Hint>
      <div className="actions"><Act run={async () => { await call("/api/whatsapp/unlink", {}); setLinked(null); return "WhatsApp disconnected."; }}>Disconnect</Act></div></>
    : link ? <><p>Send this message to Orma from the WhatsApp number you will forward from:</p><p><strong>LINK {link.code}</strong></p>
      <Hint>It works once, for 10 minutes. Orma’s number is +{link.number}.</Hint>
      <div className="actions"><a className="primary" href={`https://wa.me/${link.number}?text=LINK%20${link.code}`} target="_blank" rel="noreferrer">Open WhatsApp<ArrowRight/></a>
        <button type="button" className="outline" onClick={check}>I’ve sent it</button></div></>
    : <><Hint>Forward customers’ messages to Orma and they wait on Home for you to check, with nothing to paste.</Hint>
      <div className="actions"><Act run={async () => { setLink(await call("/api/whatsapp/link", {})); }}>Connect WhatsApp</Act></div></>}
  </article>;
}

function PushSetting() {
  const [support] = useState(pushSupport);
  const [state, setState] = useState("checking");
  const [note, setNote] = useState("");
  useEffect(() => {
    if (support !== "ready") return;
    if (Notification.permission === "denied") return setState("denied");
    currentPush().then(sub => setState(sub ? "on" : "off"), () => setState("off"));
  }, [support]);
  async function toggle(turnOn) {
    setState("busy");
    setNote("");
    try {
      if (turnOn) { await enablePush(); setState("on"); setNote("Saved. One morning briefing at 9:15 am when something is due."); }
      else { await disablePush(); setState("off"); setNote("Turned off on this device."); }
    } catch (error) {
      setState(Notification.permission === "denied" ? "denied" : "off");
      setNote(error.message);
    }
  }
  return <article className="preferences"><h2>Morning briefing on this device</h2>
    {support === "ios-install" && <Hint>On iPhone, tap Share and choose Add to Home Screen first. Then open Orma from your Home Screen to turn on the 9:15 am briefing.</Hint>}
    {support === "unsupported" && <Hint>This browser does not support notifications. Orma uses your morning email instead.</Hint>}
    {support === "ready" && state === "denied" && <Hint>Notifications are blocked for this site. Turn them on in your browser settings to get the 9:15 am briefing.</Hint>}
    {support === "ready" && state !== "denied" && <>
      <Hint>{state === "on" ? "On for this device. One briefing at 9:15 am only when something is due. No customer names show on the lock screen." : "Get one briefing at 9:15 am only when something is due. If off or unavailable, Orma falls back to email."}</Hint>
      <div className="actions">{state === "on"
        ? <button type="button" className="outline" onClick={() => toggle(false)}>Turn off</button>
        : <button type="button" className="outline" disabled={state === "checking" || state === "busy"} onClick={() => toggle(true)}>{state === "busy" ? "Turning on…" : "Turn on morning briefing"}</button>}</div></>}
    {note && <p role="status">{note}</p>}</article>;
}

function Account() {
  const { me,voice,saved,plan,setGuide } = useContext(Live);
  const leave = path => async () => { await call(path, {}); location.replace("/"); return ""; };
  return <><h1 tabIndex={-1}>Settings</h1><p>{me.demo ? "You are in the demo. Everything here is made up and disappears when you leave or reload." : `Signed in as ${me.email}`}</p>
    <article className="preferences">
      <button onClick={()=>setGuide(true)}>Quick guide<BookOpen/></button>
      <button onClick={()=>go("#business")}>Business profile<ChevronRight/></button>
      <button onClick={()=>go("#memory")}>Saved answers and learning<ChevronRight/></button>
    </article>
    {me.whatsapp && <WhatsAppSetting/>}
    {!me.demo && me.push && <PushSetting/>}
    <article className="preferences"><h2>Voice on this device</h2>
      {me.voice && <label>Spoken input<select value={voice.language} onChange={e=>voice.setLanguage(e.target.value)}>{languages.map(Option)}</select></label>}
      <label>Spoken replies<select value={voice.mode} onChange={e=>voice.changeMode(e.target.value)}>
        <option value="silent">Silent</option><option value="smart">Smart voice</option><option value="always">Always speak</option>
      </select></label>
      <Hint>Smart voice reads replies to dictated questions. Always speak reads every reply. {me.demo ? "The demo uses a voice on this device," : "Sarvam AI speaks the reply. If it is unavailable, Orma uses a voice on this device,"} and the answer always stays on screen. These preferences stay on this browser.</Hint>
    </article>
    {plan && <article className="preferences"><h2>Your plan: Free</h2><p>Used this month:</p>
      <ul className="notice">{plan.lines.map(line => <li key={line}>{line}</li>)}</ul>
      <Hint>These start again on {plan.reset}. Orma is free during testing, so you can go over them. Reminders and saved promises always keep working. A paid plan with higher limits is planned at ₹299 a month.</Hint></article>}
    {me.demo ? <div className="actions"><button type="button" className="primary" onClick={() => me.demo.leave("Register")}>Create account<ArrowRight/></button>
      <button type="button" className="outline" onClick={() => me.demo.leave("Sample picker")}>Try another business</button><button type="button" className="plain" onClick={() => me.demo.leave("Welcome")}>Exit demo</button></div> : <>
    <div className="actions"><Act run={leave("/api/sign-out")}>Sign out</Act>
      <Act cl="danger" ask="Delete your account and everything you saved for good? This cannot be undone." run={leave("/api/account/delete")}>Delete my account and data</Act></div>
    <details><summary>What Orma saves and who reads it</summary><NoticeList contact={me.contact}/></details></>}</>;
}

/* A new update. Nothing is saved until the owner says so. */

// One thing Orma found, with a tick to leave it out. Boxes that are left out are not read.
// short: one line with a Change button, for owners whose reviews are usually right.
// short: the line and the smaller text under it, shown until the owner chooses Edit.
function Found({ title, quote, at, children, off = false, short }) {
  const [on, setOn] = useState(!off);
  const [open, setOpen] = useState(!short);
  return <article className="found"><div className="found-short"><label className="check"><input type="checkbox" checked={on} onChange={event => setOn(event.target.checked)}/> <strong>{open ? title : short[0]}</strong></label>
    {on && !open && <button type="button" className="plain" aria-label={`Edit: ${short[0]}`} onClick={() => setOpen(true)}>Edit</button>}</div>
    {off && !on && <Hint>Left out, because you removed similar items before. Tick it to keep it: “{quote}”</Hint>}
    {on && !open && <Hint>{short[1]}</Hint>}
    <fieldset disabled={!on} hidden={!on || !open}><input type="hidden" name={at + "on"} value="1"/>{children}{quote && <Hint>From your message: “{quote}”</Hint>}</fieldset></article>;
}

const blankPromise = { text: "", owed_by: null, certainty: "firm", date_text: null, due_date: null, due_time: null, price_text: null, price_words: null, evidence: "", english: {}, learned: [], like_left_out: [], added: true };

// A tick for “this waits for that”, so the owner confirms the order before Orma follows it.
function LinkTick({ promise, at }) {
  const { link } = promise;
  if (!link) return null;
  return <><label className="check"><input type="checkbox" name={at + "link"} value="1" defaultChecked/> <span>{link.relation === "after" ? `Start this only after: “${link.text}”` : `Do this first. This waits for it: “${link.text}”`}</span></label>
    <Hint>Because the message says “{link.words}”.{link.dated && " Orma set the date to fit. Change it if you like."}</Hint></>;
}

function PromiseInputs({ promise, at, who = true }) {
  return <>
    <label>What<input name={at + "text"} required maxLength={300} defaultValue={promise.text}/></label>
    <div className="pair"><label>Due date<input name={at + "date"} type="date" defaultValue={promise.due_date ?? ""}/></label><label>Time (optional)<input name={at + "time"} type="time" defaultValue={promise.due_time?.slice(0, 5) ?? ""}/></label></div>
    {who ? <div className="who" role="radiogroup" aria-label="Who will do this?"><span>Who will do this?</span>{[["customer", "Customer"], ["owner", "Me"]].map(([value, label]) =>
      <label key={value}><input type="radio" name={at + "who"} value={value} required defaultChecked={promise.owed_by === value}/>{label}</label>)}</div> : <input type="hidden" name={at + "who"} value="owner"/>}
    <label>Amount (optional)<input name={at + "amount"} maxLength={60} defaultValue={promise.price_text ?? ""}/></label>
    <LinkTick promise={promise} at={at}/>
    {promise.learned.map(words => <p key={words}>Learned from you: {words}.</p>)}
  </>;
}

// What a customer asked for is not a promise until the owner agrees to it.
function RequestFields({ promise, at }) {
  const [choice, setChoice] = useState("later");
  return <article className="found"><strong>They asked: {promise.text}</strong><Hint>From your message: “{promise.evidence}”</Hint>
    <div className="who" role="radiogroup" aria-label={`Will you do this? ${promise.text}`}><span>Will you do this?</span>{[["yes", "Yes, I will"], ["later", "Not decided yet"], ["no", "No, leave it out"]].map(([value, label]) =>
      <label key={value}><input type="radio" name={at + "choice"} value={value} checked={choice === value} onChange={() => setChoice(value)}/>{label}</label>)}</div>
    {choice === "yes" && <><input type="hidden" name={at + "on"} value="1"/><PromiseInputs promise={promise} at={at} who={false}/></>}
    {choice === "later" && <Hint>Orma keeps this as an open question from your customer.</Hint>}</article>;
}

function PromiseFields({ promise, at, short }) {
  const line = [owedNames[promise.owed_by], promise.due_date ? when(`${promise.due_date}T12:00:00+05:30`, promise.due_time) : "No date", promise.price_text, promise.link && `${promise.link.relation === "after" ? "after" : "before"} “${promise.link.text}”`].filter(Boolean).join(" · ");
  return <Found at={at} title={promise.added ? "Promise you are adding" : promise.certainty === "tentative" ? "Maybe a promise" : "Promise"} quote={promise.evidence} off={promise.like_left_out.length > 0} short={short && [promise.text, line]}>
    <PromiseInputs promise={promise} at={at}/>
  </Found>;
}
const readPromise = (read, promise, at) => ({
  ref: promise.ref, request: promise.request,
  text: read(at + "text"), owed_by: read(at + "who"), certainty: promise.certainty, date_text: promise.date_text, due_date: read(at + "date") || null, due_time: read(at + "time") || null,
  price_text: read(at + "amount") || null, price_words: promise.price_words, added: promise.added,
  suggested: promise.added ? undefined : { text: promise.text, owed_by: promise.owed_by, due_date: promise.due_date, due_time: promise.due_time, price_text: promise.price_text },
  english: read(at + "text") === promise.text ? promise.english : { ...promise.english, action: null },
});

function Group({ group, context, language, questions, at: readAt }) {
  const { saved } = useContext(Live);
  const [done, setDone] = useState(null);
  const [added, setAdded] = useState(0);
  const chosen = saved.customers.find(customer => customer.id === context.customerId);
  const person = chosen ? nameOf(chosen) : [group.person ?? context.person, group.company].filter(Boolean).join(", ");
  const [editing, setEditing] = useState(!person);
  const [typed, setTyped] = useState({ name: group.person ?? context.person ?? "", company: group.company ?? "" });
  // The same rule as saving, so the owner knows beforehand if this adds a customer.
  const matches = chosen ? [chosen] : matchCustomers(saved.customers, typed);
  const newName = [typed.name, typed.company].map(text => text.trim()).filter(Boolean).join(", ");
  const status = matches.length > 1 ? "You have more than one customer with this name. Add the company." : matches.length ? `Saved customer: ${nameOf(matches[0])}` : newName && `New customer: ${newName}`;
  if (done?.nothingSaved) return <section className="deal"><p>{done.declined ? "Nothing was saved." : "Left out. Orma will remember what you do not need."}</p></section>;
  if (done) return <section className="deal"><h2>Saved</h2><button type="button" className="outline" onClick={() => go(`#customer/${done.customerId}`)}>Open the customer page<ArrowRight/></button>
    {done.promises.map(({ id, dueAt }) => { const promise = saved.promises.find(item => item.id === id); return promise && <React.Fragment key={id}><PromiseCard promise={promise}/>{!dueAt && <Hint>No date, so Orma will not remind you.</Hint>}</React.Fragment>; })}</section>;
  const promises = [...group.promises, ...Array(added).fill(blankPromise)];
  // Anything unclear opens in full, so it is not missed.
  const short = promise => !isDoubtful(promise, questions);
  const kept = (items, prefix, read, make) => items.flatMap((item, index) => (read(`${prefix}${index}.on`) ? [make(read, item, `${prefix}${index}.`)] : []));
  return <section className="deal"><Fill save={async read => {
    const isOn = (prefix, index) => Boolean(read(`${prefix}${index}.on`));
    const removed = (items, prefix) => items.filter((item, index) => !item.added && !item.request && !item.like_left_out.length && !isOn(prefix, index));
    const [lostPromises, lostDetails] = [removed(promises, "p"), removed(group.details, "d")];
    // A request the owner has not decided on stays an open question.
    const undecided = promises.filter((promise, index) => promise.request && read(`p${index}.choice`) === "later")
      .map(promise => ({ kind: "question", text: promise.evidence.slice(0, 160), evidence: promise.evidence }));
    const links = kept(promises, "p", read, (reader, { ref, link }, at) => (reader(at + "link") ? (link.relation === "after" ? { promise: ref, after: link.to } : { promise: link.to, after: ref }) : null)).filter(Boolean);
    const nothing = ![["p", promises], ["d", group.details], ["n", group.news], ["s", group.scope]].some(([prefix, items]) => items.some((_, index) => isOn(prefix, index)));
    if (nothing && !undecided.length && !lostPromises.length && !lostDetails.length && promises.some(promise => promise.request)) {
      setDone({ nothingSaved: true, declined: true });
      return "Nothing was saved.";
    }
    const result = await call("/api/confirm", {
      customerId: chosen?.id, person: read("person"), company: read("company"), deal: read("deal"), source: context.source, language, isSample: context.isSample,
      promises: kept(promises, "p", read, readPromise), links,
      scope: kept(group.scope, "s", read, (reader, part, at) => ({ item: reader(at + "item"), state: reader(at + "state"), evidence: part.evidence })),
      details: [...undecided, ...kept(group.details, "d", read, (reader, detail, at) => ({ ...readDetail(reader, detail, at), suggested: { kind: detail.kind, text: detail.text } }))],
      ...Object.assign({}, ...kept(group.news, "n", read, (_, news, at) => (news.news === "value" ? { value: read(at + "value"), amount: readAmount(read(at + "amount")) } : { outcome: newsOutcomes[news.news] }))),
      // What the owner left out, added or renamed teaches the next reading.
      removed: [...lostPromises.map(promise => promise.english?.action || promise.text), ...lostDetails.map(detail => `${detail.kind}: ${detail.text}`)], removedPromises: lostPromises.length,
      restored: [...promises.filter((_, index) => isOn("p", index)), ...group.details.filter((_, index) => isOn("d", index))].flatMap(item => item.like_left_out),
      suggested: { person: chosen ? null : group.person, deal: group.deal }, seconds: (Date.now() - readAt) / 1000,
    });
    setDone(result);
    return result.nothingSaved ? "Nothing was saved." : "Update saved.";
  }}>
    <div className="found-short"><h2>{editing && !chosen ? "Who is this about?" : status}</h2>{!editing && <button type="button" className="plain" aria-label={`Edit: ${person}`} onClick={() => setEditing(true)}>Edit</button>}</div>
    {!editing && group.deal && <Hint>{group.deal}</Hint>}
    <fieldset hidden={!editing}>{!chosen && <div className="pair"><label>Person<input name="person" maxLength={60} defaultValue={typed.name} onChange={event => setTyped({ ...typed, name: event.target.value })}/></label>
      <label>Company (optional)<input name="company" maxLength={60} defaultValue={typed.company} onChange={event => setTyped({ ...typed, company: event.target.value })}/></label></div>}
      {!chosen && status && <p role="status"><strong>{status}</strong></p>}
      {(promises.length || group.news.length || group.scope.length || group.details.some(detail => detail.kind === "question")) ? <label>What they are buying (optional)<input name="deal" list="deal-titles" maxLength={60} defaultValue={group.deal ?? ""}/></label> : null}</fieldset>
    {group.news.map((news, index) => <Found key={index} at={`n${index}.`} title={newsNames[news.news]} quote={news.evidence}>{news.news === "value" && <PriceInputs label="Price" at={`n${index}.`} text={news.value_text} amount={news.value_amount}/>}</Found>)}
    {group.scope.map((part, index) => <Found key={index} at={`s${index}.`} title={`${part.item}: ${scopeChange(part.before, part.state)}`} quote={part.evidence} short={[`${part.item}: ${scopeChange(part.before, part.state)}`, "Part of the work"]}>
      <div className="pair"><label>Part of the work<input name={`s${index}.item`} required maxLength={60} defaultValue={part.item}/></label><label>Now<select name={`s${index}.state`} defaultValue={part.state}>{Object.entries(scopeNames).map(Option)}</select></label></div></Found>)}
    {promises.map((promise, index) => (promise.request ? <RequestFields key={index} promise={promise} at={`p${index}.`}/> : <PromiseFields key={index} promise={promise} at={`p${index}.`} short={short(promise)}/>))}
    {group.details.map((detail, index) => <Found key={index} at={`d${index}.`} title={detailNames[detail.kind]} quote={detail.evidence} off={detail.like_left_out.length > 0}
      short={(detail.kind !== "date" || detail.date) && [detail.text, [detailNames[detail.kind], detail.date && day(`${detail.date}T12:00:00+05:30`), detail.contact_time && `not before ${clock(detail.contact_time)}`].filter(Boolean).join(" · ")]}><DetailFields detail={detail} at={`d${index}.`}/></Found>)}
    <button type="button" className="plain" onClick={() => setAdded(added + 1)}><Plus/> Add a promise Orma missed</button>
  </Fill></section>;
}

function UpdateCard({ update }) {
  const [done, setDone] = useState("");
  const words = { kept: "Done", moved: `New date, ${update.dueDate && when(`${update.dueDate}T09:00:00+05:30`, update.dueTime)}`, closed: "No longer needed" }[update.result];
  if (done) return <article><small>{update.customer}</small><h2>{update.text}</h2><p><Check size={16}/> {done}</p></article>;
  return <Fill save={async read => {
    if (!read("u.on")) { setDone("Left as it was"); return ""; }
    const { dueAt } = await call("/api/promises/result", { promiseId: update.promiseId, result: update.result, dueDate: update.dueDate, dueTime: update.dueTime });
    setDone("Saved");
    return dueAt ? `Saved. The new date is ${when(dueAt, update.dueTime)}.` : "Saved. Orma will stop following up on this.";
  }}><article className="found"><small>{update.customer}</small><label className="check"><input type="checkbox" name="u.on" value="1" defaultChecked/> <strong>{words}: {update.text}</strong></label>
    <Hint>From your message: “{update.evidence}”</Hint></article></Fill>;
}

const usualSpeaker = source => (["call", "in_person"].includes(source) ? "owner" : "customer");
function industryExamples(name){
  const d=industries.find(item=>item.name===name);
  if(!d)return examples;
  const person=d.people[0];
  return [
    ["owner","", "I’ll "+d.actions[0].toLowerCase()+" for "+person+" by Friday for the "+d.jobs[0].toLowerCase()+". "+person+" will "+d.waiting.toLowerCase()+" on Saturday."],
    ["customer",person,d.question],
    ["customer",person,"I’ll "+d.waiting.toLowerCase()+" on Monday instead of Saturday."]
  ];
}
function NewUpdate({ start }) {
  const { saved, me, dictate, startAdd, askOrma, language, setLanguage,voice,countPlan } = useContext(Live);
  const [form, setForm] = useState({ text: start?.text ?? "", speaker: start?.speaker ?? "customer", source: "whatsapp", customerId: start?.customerId ?? "", isSample: false });
  // A forwarded message was already read on the day it came, so it is not read again.
  const [found, setFound] = useState(() => start?.found ? { data: start.found, context: { person: "", customerId: start.customerId, source: "whatsapp", isSample: false }, speaker: start.speaker, at: Date.now() } : null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [byHand, setByHand] = useState(false);
  const chosen = useRef(false);
  const lastRead = useRef(start?.found ? start.text : "");
  const reading = useRef(false);
  const results = useRef(null);
  const set = more => setForm(previous => ({ ...previous, ...more }));

  async function read(more = {}, person = "", asUpdate = false) {
    if (reading.current) return;
    // Hidden in the box itself, so the owner sees exactly what was sent.
    const next = { ...form, ...more };
    next.text = maskDetails(next.text);
    setForm(next);
    if (!next.text.trim()) return setStatus("Paste or type an update first.");
    if (!asUpdate && startAdd(next.text)) return;
    reading.current = true;
    setBusy(true);
    lastRead.current = next.text;
    setFound(null);
    setByHand(false);
    setStatus("Reading the update…");
    try {
      const known = person && saved.customers.find(customer => customer.name === person);
      const context = { person, customerId: next.customerId || known?.id, source: next.source, isSample: next.isSample };
      const data = await call("/api/read-update", { customerId: context.customerId, source: next.source, isSample: next.isSample, speaker: next.speaker, message: next.text });
      setFound({ data, context, speaker: next.speaker, at: Date.now() });
      countPlan();
      setStatus("");
      requestAnimationFrame(() => results.current?.scrollIntoView());
    } catch (error) {
      setStatus(error.message);
    }
    reading.current = false;
    setBusy(false);
  }
  useEffect(() => { if (start?.found) requestAnimationFrame(() => results.current?.scrollIntoView()); else if (start) read({}, "", true); }, []);

  function edit(event) {
    const input = event.nativeEvent.inputType ?? "";
    // Pasted words are usually the customer's; typed words are the owner's own. A choice made by hand wins.
    const isNew = !form.text.trim() || (input === "insertFromPaste" && form.text === lastRead.current);
    const speaker = !chosen.current && isNew && input.startsWith("insert") ? (input === "insertFromPaste" ? usualSpeaker(form.source) : "owner") : form.speaker;
    if (input === "insertFromPaste") read({ text: event.target.value, speaker });
    else set({ text: event.target.value, speaker });
  }
  const fromMessage = found ? groupByCustomer(found.data) : [];
  const groups = found && !fromMessage.length && byHand ? [{ person: null, company: null, deal: null, promises: [], details: [], news: [], scope: [] }] : fromMessage;
  const nothing = found && !groups.length && !found.data.updates.length;
  // How many things Save all would save. null when there is nothing left to check.
  const [ticked, setTicked] = useState(null);
  const forms = () => [...(results.current?.querySelectorAll(".review > form, .review > .deal > form") ?? [])];
  const count = () => {
    const open = forms();
    setTicked(open.length ? open.reduce((sum, form) => sum + [...new FormData(form)].filter(([name, value]) => name.endsWith(".on") || (name.endsWith(".choice") && value === "later")).length, 0) : null);
  };
  useEffect(count);
  const recount = () => requestAnimationFrame(count);
  // All are checked first, so a missing answer in one stops the rest from being saved without it.
  const saveAll = () => { const open = forms(); if (open.every(form => form.reportValidity())) open.forEach(form => form.requestSubmit()); };
  return <><h1 tabIndex={-1}>Tell Orma what happened</h1>
    <details open={!saved.customers.length && !start?.text && !found}><summary>Try a made-up example</summary>{industryExamples(saved.business?.industry).map(([speaker, person, text]) => <button key={text} type="button" className="memory-entry" disabled={busy} onClick={() => read({ text, speaker, customerId: "", isSample: true }, person)}><span>{text}</span></button>)}</details>
    <p>Share a decision, a promise or both in one message. For example, “The customer approved the quote. I’ll send the invoice tomorrow.”</p>
    <label>Customer update<textarea maxLength={6000} value={form.text} onChange={edit} placeholder="Include the customer’s name and what changed"
      onPaste={event => { if (form.text === lastRead.current) event.target.select(); }}/></label>
    <Hint>Orma reads a pasted message straight away, and you check everything before it is saved.</Hint>
    <div className="actions"><button type="button" className={ticked === null ? "primary" : "outline"} disabled={busy} onClick={() => read()}>{busy ? "Reading…" : "Read this update"}<ArrowRight/></button>
      {me.voice && <button type="button" className="outline" disabled={busy} onClick={() => dictate(words => read({ text: [form.text === lastRead.current ? "" : form.text.trim(), words].filter(Boolean).join("\n"), speaker: "owner" }))}>{voice.phase==="Listening"?"Stop recording":"Record a voice note"}<Mic/></button>}</div>
    <details><summary>Who, where from, and language</summary>
      <div className="pair"><label>Who wrote this?<select value={form.speaker} onChange={event => { chosen.current = true; set({ speaker: event.target.value }); }}>{[["customer", "My customer"], ["owner", "Me, in my own words"], ["both", "Both of us (a chat)"]].map(Option)}</select></label>
        <label>Where did this come from?<select value={form.source} onChange={event => set({ source: event.target.value, ...(chosen.current ? {} : { speaker: usualSpeaker(event.target.value) }) })}>{Object.entries(sourceNames).map(Option)}</select></label></div>
      <label>Who is it about?<select value={form.customerId} onChange={event => set({ customerId: event.target.value })}><option value="">Let Orma work it out</option>{saved.customers.map(customer => Option([customer.id, nameOf(customer)]))}</select></label>
      {me.voice && <><label>Language for voice notes<select value={language} onChange={event => setLanguage(event.target.value)}>{languages.map(Option)}</select></label>
        <Hint>{me.demo ? "Use made-up details. Your browser may process speech online." : "Use made-up details in voice notes. Sarvam AI turns them into text, and may keep recordings and use them to improve its AI."}</Hint></>}
      <label className="check"><input type="checkbox" checked={form.isSample} onChange={event => set({ isSample: event.target.checked })}/> This is made up. I’m only trying Orma.</label>
    </details>
    <div ref={results} className="results"><p role="status">{status}</p>
      {found && <React.Fragment key={found.at}>
        {found.speaker === "owner" && /[?？]\s*$/.test(form.text) && <p>Is this a question for Orma? <button type="button" className="plain" onClick={() => askOrma(form.text.trim())}>Ask Orma this question<MessageCircle/></button></p>}
        {nothing && <><p>Nothing to save was found.</p><button type="button" className="outline" onClick={() => setByHand(true)}>Add what Orma missed<Plus/></button></>}
        {(!!groups.length || !!found.data.updates.length) && <h2>Check the details</h2>}
        {found.data.questions.map(text => <p key={text} className="error">Question for you: {text}</p>)}
        <div className="review" onChange={recount} onClick={recount}>
        {found.data.updates.map(update => <UpdateCard key={update.promiseId} update={update}/>)}
        {groups.map((group, index) => <Group key={index} group={group} context={found.context} language={found.data.language} questions={found.data.questions} at={found.at}/>)}
        </div>
        {ticked !== null && <div className="save-bar"><button type="button" className="primary" onClick={saveAll}>{ticked > 1 ? `Save all (${ticked})` : ticked ? "Save" : "Leave all of it out"}<Check/></button></div>}
        {found.data.notes.map(text => <p key={text}>Check: {text}</p>)}
        {nothing && found.speaker === "customer" && <><p>Orma read this as your customer’s words.</p>
          <button type="button" className="outline" onClick={() => read({ speaker: "owner" })}>I wrote this myself</button></>}
      </React.Fragment>}</div>
    <datalist id="deal-titles">{[...new Set(saved.deals.filter(deal => deal.status !== "closed" && deal.title).map(deal => deal.title))].map(title => <option key={title} value={title}/>)}</datalist>
  </>;
}

/* The signed-in workspace */

const pages = { home: Home, deals: Deals, customers: Customers, customer: Customer, memory: Memory, business: Business, account: Account, new: NewUpdate, add: Add };
const navigation = [["home", "Home", House], ["deals", "Deals", BookOpen], ["customers", "Customers", Users], ["account","Settings",UserRound]];
const readHash = () => { const [name, ...parts] = location.hash.slice(1).split("/"); return Object.hasOwn(pages, name) ? [name, ...parts] : ["home"]; };

// me.demo is set only in the demo: how to leave it, and the shared page opened in place.
export function Workspace({ me: person, signedOut }) {
  const [preview, setPreview] = useState(null);
  const [offer, setOffer] = useState(null);
  const [pushAsk, setPushAsk] = useState(false);
  const me = person.demo ? { ...person, demo: { ...person.demo, preview: setPreview } } : person;
  const [saved, setSaved] = useState(null);
  const [route, setRoute] = useState(readHash);
  const [message, setMessage] = useState("");
  const [undo, setUndo] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [conversation, setConversation] = useState([]);
  const [question, setQuestion] = useState("");
  const [pending,setPending]=useState(false);
  const [update, setUpdate] = useState(null);
  const [adding, setAdding] = useState(null);
  const voice=useVoice(me.voice,setMessage,route[0],chatOpen);
  const {language,setLanguage,dictate}=voice;
  const [guide,setGuide]=useState(Boolean(me.demo?.guide));
  const [previewDate,setPreviewDate]=useState("");
  const [plan,setPlan]=useState(null);
  const checked=useRef(false);
  const firstVisit=useRef(false);
  const asking = useRef(false);

  async function load() {
    try {
      const data=await call("/api/overview");
      if (!checked.current) {
        checked.current=true;
        firstVisit.current=!me.welcomed && !data.business;
        if (firstVisit.current) {
          history.replaceState(null,"","#business");
          setRoute(["business"]);
        }
      }
      setSaved(data);
      return true;
    } catch (error) {
      if (error.status === 401) signedOut();
      else setMessage(error.message);
    }
  }
  // Extra information only, so a failure is not shown.
  const countPlan = () => call("/api/usage").then(usage => setPlan(planUse(usage)), () => {});
  // Counts again after a voice note, an answer or a reply read aloud.
  useEffect(() => { if (!voice.phase && !voice.speaking && !pending) countPlan(); }, [voice.phase, voice.speaking, pending]);
  // result: the words to show, or { text, undo } when the change can be put back.
  async function changed(result) {
    // Something from a forwarded message was saved or left out, so it stops waiting on Home.
    const waiting = result && (update ?? adding)?.inboxId;
    if (waiting) {
      await call("/api/inbox/done", { id: waiting }).catch(() => {});
      for (const set of [setUpdate, setAdding]) set(previous => previous && { ...previous, inboxId: null });
    }
    const { text, undo: run } = result?.text ? result : { text: result };
    const ok=await load();
    if (!text || !ok) return;
    // Shown on the next visit to Home, so the page does not move under the finger that just tapped.
    if (me.demo) setOffer(previous => previous ?? "ready");
    else if (me.push && /saved/i.test(text) && pushSupport() === "ready" && Notification.permission === "default") {
      let dismissed = false;
      try { dismissed = localStorage.getItem("orma.pushDismissed") === "1"; } catch {}
      if (!dismissed) setPushAsk(true);
    }
    setMessage(text);
    setUndo(run ? { text, run } : null);
  }
  async function putBack() {
    setUndo(null);
    try { await changed(await undo.run()); } catch (error) { setMessage(error.message); }
  }
  useEffect(() => {
    load();
    const move = () => { setOffer(previous => previous === "ready" ? "open" : previous); setGuide(false);setRoute(readHash()); setChatOpen(false); setChosen(null); if (!location.hash.startsWith("#new")) setUpdate(null); if (location.hash !== "#add") setAdding(null); };
    // Forwarding happens in WhatsApp, so Home looks for new messages when the owner comes back.
    const back = () => me.whatsapp && document.visibilityState === "visible" && readHash()[0] === "home" && load();
    addEventListener("hashchange", move);
    document.addEventListener("visibilitychange", back);
    return () => { removeEventListener("hashchange", move); document.removeEventListener("visibilitychange", back); };
  }, []);
  const place = route.slice(0, 2).join("/");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    scrollTo(0, 0);
    document.querySelector("main h1")?.focus({ preventScroll: true });
  }, [place]);

  // What the chat is about: the customer or deal chosen in the chat, the open customer, or everything.
  const [chosen, setChosen] = useState(null);
  const about = saved && chatSubject(saved, chosen ?? (route[0] === "customer" ? { customerId: route[1] } : {}));
  const chatRows = saved ? livePriorities(saved, isoDay(Date.now())).filter(row => !about || row[about.field] === about.id) : [];
  async function ask(text,spoken=false) {
    const ticket=voice.generation.current;
    const prompt = maskDetails(text.trim());
    if (!prompt || asking.current) return;
    asking.current = true;setPending(true);voice.stopSpeech();
    setChatOpen(true);
    setQuestion("");
    setConversation(previous => [...previous, { prompt, about: about?.key, summary: "Checking what you saved…" }]);
    const earlier = conversation.filter(item => item.playable && item.about === about?.key).slice(-3).map(item => ({ question: item.prompt, answer: item.summary }));
    let reply;
    try {
      const { answer, promises, lines } = await call("/api/ask", { question: prompt, about: about && { [about.field]: about.id }, earlier });
      reply = { prompt, about: about?.key, playable:true, summary: answer, lines: lines ?? promises.map(promise => `${promise.customer_name} · ${promise.promise_text} · ${promise.due_at ? when(promise.due_at, promise.due_time) : "No date"}`) };
    } catch (error) {
      reply = { prompt, about: about?.key, summary: error.message };
    }
    asking.current = false;setPending(false);
    if(reply.playable)voice.autoplay(reply,spoken,ticket);
    setConversation(previous => [...previous.slice(0, -1), reply]);
  }
  // Someone who types a question on Home gets it in the chat, ready to send.
  function askOrma(text) {
    setQuestion(text);
    setChatOpen(true);
  }
  function startUpdate(text, speaker, inboxId) {
    setUpdate({ text, speaker, inboxId });
    setChatOpen(false);
    go("#new");
  }
  function openForwarded({ id, text, found, customer_id: customerId }) {
    const start = readForwardedAdd(text, found?.promises);
    if (start) setAdding({ start, text, inboxId: id });
    else setUpdate({ text, speaker: "customer", found, customerId, inboxId: id });
    go(start ? "#add" : "#new");
  }
  // Opens the Add form when the message asks for a new customer or deal. Nothing is saved until the owner checks it.
  function startAdd(text) {
    const start = readAddRequest(text);
    if (!start) return false;
    setAdding({ start, text });
    setChatOpen(false);
    go("#add");
    return true;
  }

  const [name, id, part] = route;
  const Page = pages[name];
  function finishSetup(){
    if(firstVisit.current){
      firstVisit.current=false;
      setGuide(true);
      call("/api/welcomed",{}).catch(()=>setMessage("Could not save your onboarding progress. Setup may appear again."));
      history.replaceState(null,"","#home");
      setRoute(["home"]);
    } else go("#home");
  }
  if (preview) return <><div className="shared-back"><button type="button" className="outline" onClick={() => { setPreview(null); load(); }}><ArrowLeft/>Back to {saved.business.name}</button><span>This is what your customer sees.</span></div><SharedPage token={preview}/></>;
  // The first business page stands alone. Orma’s own screens come after it.
  const settingUp = name==="business" && firstVisit.current;
  const mood=voice.phase==="Listening"?"listening":voice.phase||pending?"thinking":voice.speaking?"speaking":/saved|done/i.test(message)?"saved":chatOpen && conversation.at(-1)?.summary.endsWith("?")?"curious":"idle";
  return <Live.Provider value={{ me, saved, changed, dictate, askOrma, startUpdate, startAdd, openForwarded, language, setLanguage, voice,setGuide,previewDate,setPreviewDate,finishSetup,plan,countPlan,first:firstVisit.current }}>
    {!settingUp && <aside className="live-sidebar" data-mood={mood}><span className="brand"><Elephant/>Orma</span><p>{me.email}</p>
      <nav aria-label="Main navigation">{navigation.map(([key, label, Icon]) => {
        const selected = key === name || (key==="account" && ["business","memory"].includes(name)) || (key === "customers" && ["customer","add"].includes(name));
        return <button key={key} aria-current={selected ? "page" : undefined} onClick={() => go("#" + key)}>{selected && <motion.span layoutId="navigation-selection" className="nav-selection"/>}<Icon/><span>{label}</span></button>;
      })}</nav>
      {me.demo && <button type="button" className="plain" onClick={() => me.demo.leave("Welcome")}>Exit demo</button>}
    </aside>}
    <main className={"workspace live-work"+(settingUp?" first-setup":"")}><div key={place} className="content">
      {settingUp && <span className="brand"><Elephant/>Orma</span>}
      {settingUp && <button className="plain" onClick={finishSetup}>Skip for now <ArrowRight/></button>}
      {["customer","new","add","business","memory"].includes(name) && !settingUp && <button className="plain" onClick={() => go(name === "add" && id === "deal" ? "#deals" : name === "add" && id ? `#customer/${id}` : ["customer","add"].includes(name) ? "#customers" : ["memory","business"].includes(name)?"#account":"#home")}><ArrowLeft/>Back</button>}
      {offer === "open" && name === "home" && <article className="demo-offer"><p><strong>Use this with your own customers.</strong> What you save in the demo is not kept.</p>
        <div className="actions"><button type="button" className="primary" onClick={() => me.demo.leave("Register")}>Create account<ArrowRight/></button><button type="button" className="plain" onClick={() => setOffer("closed")}>Not now</button></div></article>}
      {pushAsk && !me.demo && me.push && <article className="demo-offer"><p><strong>Get one 9:15 am briefing on this device?</strong> Only sent when something is due. No customer names on the lock screen.</p>
        <div className="actions"><button type="button" className="primary" onClick={() => enablePush().then(() => { setPushAsk(false); setMessage("Morning briefing turned on for this device."); }, error => { setPushAsk(false); setMessage(error.message); })}>Turn on</button>
          <button type="button" className="plain" onClick={() => { setPushAsk(false); try { localStorage.setItem("orma.pushDismissed", "1"); } catch {} }}>Not now</button></div></article>}
      {["home","new"].includes(name) && plan?.notes.map(note => <p key={note} className="plan-note" role="status">{note}</p>)}
      {saved ? <Page key={place + (adding?.text ?? "") + (update?.text ?? "")} id={id} part={name === "deals" ? id : part} start={name === "add" ? adding : update}/> : <p role="status">{message ? <button className="outline" onClick={load}>Try again</button> : "Loading…"}</p>}
    </div></main>
    {!chatOpen && voice.indicator}
    {!settingUp && <OrmaChat voice={voice} mood={mood} busy={pending} rows={chatRows} about={about} subjects={(saved?.customers ?? []).flatMap(customer => [{ customerId: customer.id }, ...saved.deals.filter(deal => deal.customer_id === customer.id).map(deal => ({ dealId: deal.id }))]).map(target => ({ target, ...chatSubject(saved, target) }))} choose={setChosen} saveUpdate={text => startUpdate(text, "customer")} open={chatOpen} setOpen={open => { setChatOpen(open); if (open) setChosen(null); }} conversation={conversation} ask={(text, spoken) => startAdd(text) || ask(text, spoken)} question={question} setQuestion={setQuestion} dictate={dictate}
      />}
    {guide && <GuideDialog industry={industries.find(item => item.name === saved?.business?.industry) ?? industries[0]} close={() => setGuide(false)}/>}
    <Feedback message={message} clear={setMessage} undo={undo?.text === message ? putBack : null}/>
  </Live.Provider>;
}

/* The page a customer opens from a link, without signing in */

export function SharedPage({ token }) {
  const [page, setPage] = useState(null);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { call(`/api/shared?token=${token}`).then(setPage, problem => setError(problem.message)); }, [token]);
  async function send(body, text) {
    setBusy(true);
    setError("");
    setSent("");
    try {
      setPage(await call("/api/shared", { token, ...body }));
      setSent(text);
      setBusy(false);
      return true;
    } catch (problem) {
      setError(problem.message);
    }
    setBusy(false);
  }
  const frame = children => <main><div className="narrow shared"><span className="brand"><Elephant/>Orma</span>{children}
    {error && <p className="error" role="alert">{error}</p>}<p role="status">{sent}</p></div></main>;
  if (!page) return frame(error ? <h1>This page is not available</h1> : <p>Loading…</p>);
  if (page.paused) return frame(<><h1>This page is paused</h1><p>Please contact {page.owner} at {page.business} directly.</p></>);
  const said = page.messages.find(message => ["accept", "decline"].includes(message.kind));
  const offer = Boolean(page.value_text || page.promises.length);
  const about = (promise, kind) => page.messages.find(message => message.promise_id === promise.id && message.kind === kind && !message.seen);
  return frame(<><small>{page.business}</small><h1>Hi, {page.customer}</h1><p>{page.owner} shared this with you.</p>
    <article><h2>{page.title ?? "What we agreed"}</h2>{page.value_text && <strong>{page.value_text}</strong>}
      {page.promises.map(promise => <div className="shared-promise" key={promise.id}><p><strong>{promise.owed_by === "customer" ? "You" : page.owner}</strong> · {promise.text}<br/>{promise.status === "kept" ? "✓ Done" : promise.due_at ? when(promise.due_at, promise.due_time) : "No date"}</p>
        {promise.owed_by === "customer" && promise.status !== "kept" && (about(promise, "done") ? <Hint>You said this is done. Waiting for {page.owner} to confirm.</Hint> : <>
          {about(promise, "more_time") && <Hint>You asked for {day(`${about(promise, "more_time").new_date}T12:00:00+05:30`)}. Waiting for {page.owner} to confirm.</Hint>}
          <button type="button" className="outline" disabled={busy} onClick={() => send({ kind: "done", promiseId: promise.id }, "Sent.")}>This is done<Check/></button>
          <details><summary>Ask for more time</summary><form onSubmit={event => { event.preventDefault(); send({ kind: "more_time", promiseId: promise.id, newDate: new FormData(event.currentTarget).get("date") }, "Sent."); }}>
            <label>New date<input type="date" name="date" required min={isoDay(Date.now())}/></label><button className="outline" disabled={busy}>Ask for this date</button></form></details></>)}</div>)}
      {!offer && <p>There is nothing to agree to yet. You can still send a message below.</p>}</article>
    {said && <p>You said {said.kind === "accept" ? "yes" : "no"}.{!said.seen && ` Waiting for ${page.owner} to confirm.`}</p>}
    {offer && (!said || !said.seen) && <div className="actions">{said?.kind !== "accept" && <button type="button" className="primary" disabled={busy} onClick={() => send({ kind: "accept" }, "Sent.")}>Yes, go ahead<Check/></button>}
      {said?.kind !== "decline" && <button type="button" className="outline" disabled={busy} onClick={() => send({ kind: "decline" }, "Sent.")}>No, thank you</button>}</div>}
    {page.messages.filter(message => message.kind === "message").map((message, index) => <article key={index}><p>You: {message.text}</p>{message.reply ? <p><strong>{page.owner}:</strong> {message.reply}</p> : <Hint>Waiting for a reply.</Hint>}</article>)}
    <form onSubmit={event => { event.preventDefault(); const form = event.currentTarget; send({ kind: "message", text: new FormData(form).get("text") }, "Sent.").then(ok => { if (ok) form.reset(); }); }}>
      <label>Ask a question or request a change<textarea name="text" required maxLength={500}/></label><button className="primary" disabled={busy}>Send<Send/></button></form>
    <div className="actions"><button type="button" className="plain" disabled={busy} onClick={() => send({ kind: "call" }, `Sent. ${page.owner} will see that you want to talk.`)}>Ask {page.owner} to call me</button>
      <button type="button" className="plain" disabled={busy} onClick={() => { if (confirm("Report this page? It will be paused.")) send({ kind: "report" }, "Reported."); }}>Report this page</button></div>
    <Hint>{page.business} wrote what is on this page, using Orma, a student project in testing. What you send is saved for them until they delete it, or 31 January 2027 at the latest. Phone numbers and emails are hidden. Never share passwords, codes, or bank, ID or health details here.</Hint></>);
}

// Counts only that an action happened in one demo, never what was typed. session is a random number for this visit, not saved.
const countDemo = (session, action) => {
  fetch("/api/demo-action", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, action }) }).catch(() => {});
};

export function Root() {
  // undefined while checking, null when signed out.
  const [me, setMe] = useState(undefined);
  const [error, setError] = useState("");
  async function check() {
    setError("");
    try {
      setMe(await call("/api/me"));
      try { localStorage.setItem(signedInBefore, "google"); } catch {}
    } catch (problem) {
      if (problem.status === 401) setMe(null);
      else setError(problem.message);
    }
  }
  useEffect(() => { check(); }, []);
  if (error) return <main><div className="narrow"><span className="brand"><Elephant/>Orma</span><p className="error" role="alert">{error}</p><button className="primary" onClick={check}>Try again</button></div></main>;
  if (me === undefined) return <p role="status" className="narrow">Loading…</p>;
  if (me === null) return <Site.Provider value={{ SignIn, Policies: Documents, countDemo, startPage: query.has("signin") ? "Login" : "Welcome" }}><App Workspace={Workspace}/></Site.Provider>;
  return <MotionConfig reducedMotion="user">{me.agreed ? <Workspace me={me} signedOut={() => setMe(null)}/> : <Agree me={me} done={check}/>}</MotionConfig>;
}
