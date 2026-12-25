import React from "react";
import {totalLabel} from "../src/amounts.js";

export const statusNames = {
  needs_you:"Needs you", waiting:"Waiting for customer", in_progress:"In progress",
  talking:"Talking", completed:"Completed", lost:"Lost"
};
export function DealFilters({filter,matching,change}) {
  // A stage with no deals is hidden, unless it is the one being shown.
  const shown=["all",...Object.keys(statusNames)].filter(key=>key==="all" || key===filter || matching(key).length);
  return <div className="filters" role="group" aria-label="Show deals">
    {shown.map(key=>{
      const deals=matching(key);
      const amount=["completed","lost"].includes(key) && totalLabel(deals.map(d=>d.value_amount));
      return <button key={key} aria-pressed={filter===key} onClick={()=>change(key)}>{statusNames[key] || "All"} {deals.length}{amount && " · "+amount}</button>;
    })}
  </div>;
}
