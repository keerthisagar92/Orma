// Fictional workspaces. Dates are relative to the day the sample starts.
export const industries = [
  {
    name:"Interior design", business:"Mira Studio", owner:"Anu",
    people:["Meera Nair","Arun Das","Leela Roy","Dev Shah"],
    jobs:["Kitchen & wardrobes","Living room","Study nook","Dining room"],
    prices:[250000,85000,42000,60000],
    actions:["Send first design","Share wood samples","Prepare estimate","Confirm site visit"],
    waiting:"Send measurements", question:"Does the quote include installation?",
    notes:["Prefers a matte finish and wants installation listed separately.","Compare light oak and walnut in daylight."],
    faq:["How should I send my room measurements?","Send a photo of the room with the measurements marked."],
    hours:"Monday to Friday, 10 am to 5 pm"
  },
  {
    name:"Photography", business:"Softlight Stories", owner:"Diya",
    people:["Aisha Khan","Vikram Rao","Neha Paul","Abin Jose"],
    jobs:["Wedding album","Family portraits","Product shoot","Engagement"],
    prices:[95000,14000,35000,28000],
    actions:["Send proof gallery","Confirm sunset slot","Share shot list","Book second photographer"],
    waiting:"Select album photos",question:"Can we add extra album pages?",
    notes:["Wants a linen album with candid portraits.","Prefers an outdoor session before sunset."],
    faq:["When will I receive the photos?","Edited galleries are ready within three weeks of the shoot."],
    hours:"Tuesday to Sunday, 9 am to 6 pm"
  },
  {
    name:"Catering", business:"Pepper Leaf Kitchen", owner:"Ravi",
    people:["Nisha Roy","Arya Dev","Sameer Ali","Liya Thomas"],
    jobs:["Reception buffet","Office lunch","Birthday tea","Onam feast"],
    prices:[135000,32000,18000,76000],
    actions:["Send tasting menu","Confirm delivery window","Share dessert options","Reserve serving staff"],
    waiting:"Confirm guest count",question:"Can you add a live dosa counter?",
    notes:["Separate vegetarian buffet requested.","Delivery via the west entrance."],
    faq:["When do you need the final guest count?","Please confirm the guest count five days before the event."],
    hours:"Monday to Saturday, 8 am to 6 pm"
  },
  {
    name:"Travel", business:"Blue Fern Holidays", owner:"Reena",
    people:["Kabir Menon","Sara Mathew","Nikhil Rao","Riya Pal"],
    jobs:["Kerala holiday","Goa weekend","Ladakh tour","Coorg retreat"],
    prices:[82000,36000,126000,47000],
    actions:["Send itinerary","Check hotel availability","Arrange airport pickup","Share resort shortlist"],
    waiting:"Approve travel dates",question:"Can we add a houseboat night?",
    notes:["Prefers quiet hotels near the water.","Needs a late check-in."],
    faq:["Are flights included?","Flight costs are shown separately from the land package."],
    hours:"Monday to Saturday, 9 am to 7 pm"
  },
  {
    name:"Web development", business:"Pixel Grove Studio", owner:"Maya",
    people:["Tara Bose","Joel George","Ira Sen","Manu Lal"],
    jobs:["Online store","Portfolio site","Booking portal","Landing page"],
    prices:[180000,45000,95000,23000],
    actions:["Share homepage preview","Send layout options","Demo booking flow","Prepare launch checklist"],
    waiting:"Supply product images",question:"Can customers pay by UPI?",
    notes:["Mobile checkout is the launch priority.","Wants a minimal image gallery."],
    faq:["How many revisions are included?","Two rounds of design revisions are included."],
    hours:"Monday to Friday, 10 am to 6 pm"
  },
  {
    name:"Consulting", business:"Northstar Advisory", owner:"Aman",
    people:["Anjali Iyer","Rahul Das","Sana Noor","Kiran Jain"],
    jobs:["Operations audit","Strategy workshop","Hiring plan","Market review"],
    prices:[110000,48000,67000,90000],
    actions:["Send audit outline","Confirm workshop agenda","Share role scorecard","Draft findings"],
    waiting:"Share process map",question:"Can our team attend the review?",
    notes:["Wants recommendations grouped by team.","Prefers short remote workshops."],
    faq:["What should I bring to the first call?","Bring your project goals and a summary of the current process."],
    hours:"Monday to Thursday, 9 am to 5 pm"
  }
];

export function workspace(industry, today){
  const d=industry;
  const day=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);
  const first=d.people[0].split(" ")[0];
  const records=d.people.map((name,i)=>({
    company:i<2?"Willow House":i===2?"Hillview Group":"",
    name, job:d.jobs[i],price:String(d.prices[i]), note:d.notes[i]||"",question:i?"":d.question,
    tasks:[[d.actions[i],day([0,0,3,4][i]),false,true],...(i?[]:[
      [d.waiting,day(1),true,true],["Call "+first,day(4),false,false,null,d.waiting]
    ])],
    log:i?[]:["Call "+first+" after this customer step · "+d.waiting+" · Sample agreement"]
  }));
  return {
    records,
    rules:[["What are your business hours?",d.hours+" IST."],d.faq].map(([question,answer])=>({question,answer,source:d.business+" · Sample business information"})),
    example:d.people[0]+" · "+d.jobs[0]+" · ₹"+d.prices[0].toLocaleString("en-IN")+"\nToday I’ll "+d.actions[0].toLowerCase()+". Tomorrow "+first+" will "+d.waiting.toLowerCase()+". I’ll call in four days, after that."
  };
}
