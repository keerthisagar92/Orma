// Existing demo tuple: action, date, customer, shared, outcome, prerequisite.
export const blocker = (record, task) => task[5] && record.tasks.find(t=>t[0]===task[5] && t[4]!=="Kept");

export function choices(record, task) {
  return record.tasks.filter(other=>{
    if(other[4]) return false;
    const visited=new Set([task]);
    while(other){
      if(visited.has(other)) return false;
      visited.add(other);
      other=blocker(record,other);
    }
    return true;
  });
}

export function priorities(records,today){
  const result=[];
  records.forEach((record,id)=>{
    const add=(rank,label,action,reason,due="",task)=>result.push({rank,label,action,reason,due,task,id,name:record.name,job:record.job});
    if(record.question) add(1,"Reply needed","Review customer message",record.question);
    for(const task of record.tasks){
      const [action,due,customer,,outcome]=task;
      if(outcome) continue;
      const before=blocker(record,task);
      const unlocks=record.tasks.filter(t=>!t[4] && t[5]===action).map(t=>t[0]);
      const why=unlocks.length?"Needed before “"+unlocks.join("”, “")+"”.":"";
      if(before){
        if(before[4] || before[1]>due) add(1,"Review","Review timing · "+action,before[4]?"“"+before[0]+"” was closed without confirmation. Check if it’s still needed.":"“"+before[0]+"” is due later than this promise.",due,action);
        else add(5,"On hold",action,"Waiting for "+(before[2]?record.name:"you")+" to complete “"+before[0]+"”.",due,action);
      } else if(customer){
        add(due<today?2:4,due<today?"Check status":"Waiting",action,(due<today?"Check whether this arrived before following up. ":"Customer commitment. ")+why,due,action);
      } else {
        add(due<today?0:due===today?2:3,due<today?"Overdue":due===today?"Today":"Upcoming",action,why||"You agreed to this in "+(record.job||"the customer record")+".",due,action);
      }
    }
  });
  return result.sort((a,b)=>a.rank-b.rank||a.due.localeCompare(b.due));
}
