import React, {useState} from "react";

export function total(deals) {
  const amounts = deals.map(d => String(d.value ?? "").trim());
  if (!amounts.length || amounts.some(v => !/^(?:₹|INR)\s*(?:\d+|\d{1,3}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/i.test(v))) return null;
  const sum = amounts.reduce((n,v) => n + Math.round(Number(v.replace(/[^\d.]/g,""))*100),0);
  return Number.isSafeInteger(sum) ? "₹"+(sum/100).toLocaleString("en-IN") : null;
}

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
  const value = total(work);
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
    {pending.map((t,i)=><button key={i} className="company-row" onClick={()=>open(t.id)}>
      <span>{t.action}<small>{members.get(t.id)}</small></span><span>{[t.label,t.due].filter(Boolean).join(" · ")}</span>
    </button>)}
    { [false,true].map(closed=><React.Fragment key={String(closed)}>
      <h3>{closed?"Closed deals":"Active deals"}</h3>
      {!work.some(d=>d.closed===closed) && <p>None yet.</p>}
      {work.filter(d=>d.closed===closed).map((d,i)=><button key={i} className="company-row" onClick={()=>open(d.id)}>
        <span>{d.title}<small>{members.get(d.id)} · {d.status}</small></span><span>{d.value || "Price pending"}</span>
      </button>)}
    </React.Fragment>)}
  </>;
}

function ContactHistory({render}) {
  const [show,setShow] = useState(false);
  return <details onToggle={e=>setShow(e.currentTarget.open)}><summary>History</summary>{show && render()}</details>;
}
