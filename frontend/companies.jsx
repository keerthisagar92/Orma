import React, {useRef, useState} from "react";
import {similarCustomers} from "../src/deals.js";
import {totalLabel} from "../src/amounts.js";

export function Directory({people, deals, tasks, open, history, children}) {
  const [companies,setCompanies] = useState(false);
  const [query,setQuery] = useState("");
  const [selected,select] = useState("");
  const groups = new Map();
  for (const person of people) {
    const name = person.company?.trim().replace(/\s+/g," ");
    if (!name) continue;
    const key = name.toLowerCase();
    if (!groups.has(key)) groups.set(key,{name,key,contacts:[]});
    groups.get(key).contacts.push(person);
  }
  const match = query.trim().toLowerCase();
  const list = [...groups.values()].filter(g=>g.key.includes(match)||g.contacts.some(p=>p.name?.toLowerCase().includes(match))).sort((a,b)=>a.name.localeCompare(b.name));
  const company = groups.get(selected);
  return <>
    <div className="customer-tabs" role="group" aria-label="Customer views">
      {["People","Companies"].map(label=><button key={label} aria-pressed={companies===(label==="Companies")} onClick={()=>{setCompanies(label==="Companies");select("")}}><span>{label}</span></button>)}
    </div>
    {!companies ? children : company ? <section>
      <button className="plain" onClick={()=>select("")}>← All companies</button>
      <Company key={selected} {...company} deals={deals} tasks={tasks} open={open} history={history}/>
    </section> : <>
      <input type="search" aria-label="Search companies or contacts" placeholder="Search companies or contacts" value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="relationship-list">{list.map(g=><button className="company-row" key={g.key} onClick={()=>select(g.key)}>
        <strong>{g.name}</strong><span>{g.contacts.length} {g.contacts.length===1?"contact":"contacts"} ›</span>
      </button>)}</div>
      {!list.length && <p>{groups.size?"No matching companies.":"Add a company name to a customer to see them here."}</p>}
    </>}
  </>;
}

function Company({name,contacts,deals,tasks,open,history}) {
  const members = new Map(contacts.map(p=>[p.id,p.name || "Company contact"]));
  const work = deals.filter(d=>members.has(d.id));
  const pending = tasks.filter(t=>members.has(t.id));
  const value = totalLabel(work.map(d=>d.amount));
  return <>
    <h2>{name}</h2>
    <p>{work.length} deals · {pending.length} open items{value && " · Total deal value "+value}</p>
    <h3>Contacts</h3>
    {contacts.map(p=><article key={p.id}>
      <button className="plain" onClick={()=>open(p.id)}>{members.get(p.id)} ›</button>
      {p.note && <p>{p.note}</p>}
      <ContactHistory render={()=>history(p)}/>
    </article>)}
    <h3>Promises and follow-ups</h3>
    {!pending.length && <p>No open items.</p>}
    {pending.map((t,i)=><button key={i} className="company-row" onClick={()=>open(t.page??t.id)}>
      <span>{t.action}<small>{members.get(t.id)}</small></span><span>{[t.label,t.due].filter(Boolean).join(" · ")}</span>
    </button>)}
    { [false,true].map(closed=><React.Fragment key={String(closed)}>
      <h3>{closed?"Closed deals":"Active deals"}</h3>
      {!work.some(d=>d.closed===closed) && <p>None yet.</p>}
      {work.filter(d=>d.closed===closed).map((d,i)=><button key={i} className="company-row" onClick={()=>open(d.page??d.id)}>
        <span>{d.title}<small>{members.get(d.id)} · {d.status}</small></span><span>{d.value || "Price pending"}</span>
      </button>)}
    </React.Fragment>)}
  </>;
}

function ContactHistory({render}) {
  const [show,setShow] = useState(false);
  return <details onToggle={e=>setShow(e.currentTarget.open)}><summary>History</summary>{show && render()}</details>;
}

// One form for a new customer, a new deal, or both. customer is set when it opens from their page, and start holds what was typed.
// save gets a reader for the boxes and the saved customer the owner chose, if any.
export function AddForm({customers,customer,newDeal,start,price,sample,save,asUpdate}) {
  const label=p=>[p.name,p.company].filter(Boolean).join(", ");
  const [picked,pick]=useState(()=>{
    if(customer) return customer;
    const known=start?.deal ? similarCustomers(customers,start) : [];
    return known.length===1 ? known[0] : null;
  });
  const [same,setSame]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const form=useRef(null);
  async function send(checked,id){
    const fields=new FormData(form.current);
    const read=name=>String(fields.get(name)??"").trim();
    setError("");
    if(!picked && !read("name") && !read("company")) return setError("Add their name or company first.");
    if(newDeal && !read("title")) return setError("Enter what they are buying.");
    if(read("value") && !read("title")) return setError("Add what they are buying, so the price has a deal.");
    const known=picked||checked ? [] : similarCustomers(customers,{name:read("name"),company:read("company")});
    setSame(known);
    if(known.length) return;
    setBusy(true);
    try { await save(read,picked?.id??id); }
    catch(problem){ setError(problem.message); setBusy(false); }
  }
  return <><h1 tabIndex={-1}>{picked||newDeal||start?.deal?"New deal":"Add a customer"}</h1>
    <form ref={form} onInput={()=>setSame([])} onSubmit={event=>{event.preventDefault();send()}}>
      {newDeal && customers.length>0 && <label>Customer
        <select value={picked?.id ?? ""} onChange={event=>{
          pick(customers.find(item=>String(item.id)===event.target.value) ?? null);
          setSame([]); setError("");
        }}>
          <option value="">Add a new customer</option>
          {customers.map(item=><option key={item.id} value={item.id}>{label(item)}</option>)}
        </select>
      </label>}
      {picked ? !newDeal && <p>For <strong>{label(picked)}</strong>{!customer && <button type="button" className="plain" onClick={()=>pick(null)}>Someone else</button>}</p> : <>
        <label>Name<input name="name" maxLength={60} defaultValue={start?.name}/></label>
        <label>Company (optional)<input name="company" maxLength={60} defaultValue={start?.company}/></label></>}
      <label>What are they buying?{!picked && !newDeal && " (optional)"}<input name="title" required={!!picked || newDeal} maxLength={60} defaultValue={start?.title} placeholder="Such as kitchen design"/></label>
      {price}{!picked && sample}
      {!same.length && <button className="primary" disabled={busy}>{busy?"Saving…":"Save"}</button>}
    </form>
    {!!same.length && <article role="alert"><h2>Is this someone you’ve already saved?</h2><div className="actions">
      {same.map(p=><button type="button" className="outline" key={p.id} disabled={busy} onClick={()=>send(true,p.id)}>Yes, {label(p)}</button>)}
      <button type="button" className="outline" disabled={busy} onClick={()=>send(true)}>No, add someone new</button></div></article>}
    {error && <p className="error" role="alert">{error}</p>}
    {asUpdate && <button type="button" className="plain" onClick={asUpdate}>Read what I typed as an update instead</button>}
  </>;
}
