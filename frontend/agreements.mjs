// A cleared dependency does not change the deadline or sort order.
export function priorityContext({label,due,today,completed,unlocks,reason,owner,moves}){
  const lateDays = due && due < today && ["Overdue","Follow up","Check status"].includes(label)
    ? (Date.parse(today)-Date.parse(due))/86400000 : 0;
  const ready = Boolean(owner && completed && ["Overdue","Today","Upcoming","No date"].includes(label));
  if (ready) reason = '"'+completed+'" is done, so you can start this now.';
  else if (unlocks && !["On hold","Review","Waiting"].includes(label))
    reason = '"'+unlocks+'" can only start once this is done.';
  else if (moves >= 2 && ["Follow up","Check status"].includes(label))
    reason = "The date has moved "+moves+" times, so check whether the latest date still works.";
  if (!reason) {
    const explanations = {
      Overdue: "The agreed date has passed and this is still open.",
      Today: "You promised to finish this today.",
      Upcoming: "You have time before the agreed deadline.",
      "No date": "No deadline was recorded for this promise.",
      "Follow up": "Check whether the customer has delivered before following up.",
      "Check status": "Check whether the customer has delivered before following up.",
      Waiting: unlocks ? 'You need this before "'+unlocks+'".' : "The next step is with your customer."
    };
    reason = explanations[label];
  }
  return {ready,lateDays,reason};
}
