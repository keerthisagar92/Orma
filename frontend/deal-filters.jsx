import React from "react";

export const statusNames = {
  needs_you:"Needs you", waiting:"Waiting for customer", in_progress:"In progress",
  talking:"Talking", closed:"Closed"
};
export function DealFilters({filter,matching,change}) {
  // Keep every stage visible so an empty pipeline state is still discoverable.
  const shown=["all",...Object.keys(statusNames)];
  return <div className="filters" role="group" aria-label="Show deals">
    {shown.map(key=>{
      const deals=matching(key);
      return <button key={key} aria-pressed={filter===key} onClick={()=>change(key)}>{statusNames[key] || "All"} {deals.length}</button>;
    })}
  </div>;
}
