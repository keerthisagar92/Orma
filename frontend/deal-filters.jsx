import React, {useState} from "react";
import {totalLabel} from "../src/amounts.js";

export const statusNames = {
  needs_you:"Needs you", waiting:"Waiting for customer", in_progress:"In progress",
  talking:"Talking", completed:"Completed", lost:"Lost"
};
const explanations = {
  all:"All deals, including completed and lost work.",
  needs_you:"You have a task, reply or decision due, or a quiet deal to check on.",
  waiting:"The customer has the next step, such as approving a quote.",
  in_progress:"The customer agreed to go ahead and the work is still open.",
  talking:"You’re discussing the work. The customer hasn’t confirmed yet.",
  completed:"The work is finished and nothing is left to do or collect.",
  lost:"The customer declined or cancelled the deal."
};

export function DealFilters({filter,matching,change}) {
  const [preview,setPreview]=useState(null);
  const hint=React.useId();
  return <>
    <div className="actions" role="group" aria-label="Show deals">
      {Object.keys(explanations).map(key=>{
        const deals=matching(key);
        const amount=["completed","lost"].includes(key) && totalLabel(deals.map(d=>d.value_amount));
        return <button key={key} className={filter===key?"primary":"plain"} aria-pressed={filter===key}
          aria-describedby={hint} onMouseEnter={()=>setPreview(key)} onMouseLeave={()=>setPreview(null)}
          onFocus={()=>setPreview(key)} onBlur={()=>setPreview(null)} onClick={()=>{setPreview(null);change(key)}}>
          {statusNames[key] || "All"} {deals.length}{amount && " · "+amount}
        </button>;
      })}
    </div>
    <p id={hint} role="status">{explanations[preview || filter]}</p>
  </>;
}
