// The optional business details, chosen instead of typed. Each part sends one hidden line of text, the same as before.
import React, { useState } from "react";
import { clock } from "./live.mjs";

const servicesFor = {
  "Interior design": ["Full home interiors", "Kitchens", "Wardrobes and storage", "Living rooms", "Renovation", "Offices and shops"],
  "Photography": ["Weddings", "Family and portraits", "Events", "Products", "Albums and prints"],
  "Catering": ["Weddings and receptions", "Office meals", "Birthdays and small parties", "Festival meals", "Live counters"],
  "Travel": ["India holidays", "International holidays", "Honeymoons", "Group tours", "Flights and hotels"],
  "Web development": ["Business websites", "Online stores", "Booking sites", "Landing pages", "Website care"],
  "Consulting": ["Business strategy", "Finance and tax", "Marketing", "Operations", "Training"],
};
const reaches = { "My city only": "", "My city and nearby towns": " and nearby towns", "My city and online": " and online" };
const wide = ["Online", "Across India"];
const cities = ["Ahmedabad", "Bengaluru", "Bhopal", "Bhubaneswar", "Chandigarh", "Chennai", "Coimbatore", "Dehradun", "Delhi", "Faridabad", "Ghaziabad", "Goa", "Gurugram", "Guwahati", "Hyderabad", "Indore", "Jaipur", "Kannur", "Kanpur", "Kochi", "Kolkata", "Kollam", "Kottayam", "Kozhikode", "Lucknow", "Ludhiana", "Madurai", "Mangaluru", "Mumbai", "Mysuru", "Nagpur", "Nashik", "Navi Mumbai", "Noida", "Palakkad", "Patna", "Puducherry", "Pune", "Raipur", "Rajkot", "Ranchi", "Salem", "Surat", "Thane", "Thiruvananthapuram", "Thrissur", "Tiruchirappalli", "Tirupati", "Udaipur", "Vadodara", "Varanasi", "Vijayawada", "Visakhapatnam"];
const openDays = ["Monday to Friday", "Monday to Saturday", "Tuesday to Sunday", "Every day"];
const Options = ({ list }) => list.map(name => <option key={name}>{name}</option>);

function Services({ industry, saved }) {
  const choices = servicesFor[industry] ?? [];
  const before = saved.split(",").map(item => item.trim()).filter(Boolean);
  const [picked, pick] = useState(before.filter(item => choices.includes(item)));
  const [other, setOther] = useState(before.filter(item => !choices.includes(item)).join(", "));
  const chosen = choices.filter(item => picked.includes(item)).join(", ");
  return <fieldset className="choices"><legend>Services (optional)</legend>
    {choices.map(item => <label key={item}><input type="checkbox" checked={picked.includes(item)} onChange={event => pick(event.target.checked ? [...picked, item] : picked.filter(name => name !== item))}/>{item}</label>)}
    <label className="other">{choices.length ? "Other services" : "Your services"}<input maxLength={200 - (chosen && chosen.length + 2)} value={other} onChange={event => setOther(event.target.value)} placeholder="Only if yours is not listed"/></label>
    <input type="hidden" name="services" value={[chosen, other.trim()].filter(Boolean).join(", ")}/>
  </fieldset>;
}

function Area({ saved }) {
  // Longest ending first, so “Kochi and online” is not read as a city called that.
  const reachOf = Object.keys(reaches).reverse().find(name => saved.endsWith(reaches[name]) && cities.includes(saved.slice(0, saved.length - reaches[name].length)));
  const custom = saved && !reachOf && !wide.includes(saved) ? saved : "";
  const [reach, setReach] = useState(reachOf ?? saved);
  const [city, setCity] = useState(reachOf ? saved.slice(0, saved.length - reaches[reachOf].length) : "");
  const [typed, setTyped] = useState("");
  const local = reach in reaches;
  const place = city === "Other" ? typed.trim() : city;
  return <><label>Where do you work? (optional)<select aria-label="Where do you work?" value={reach} onChange={event => setReach(event.target.value)}>
      <option value="">Not set</option>{custom && <option>{custom}</option>}<Options list={[...Object.keys(reaches), ...wide]}/></select></label>
    {local && <label>City<select aria-label="City" required value={city} onChange={event => setCity(event.target.value)}><option value="" disabled>Choose your city</option><Options list={cities}/><option value="Other">Not listed</option></select></label>}
    {local && city === "Other" && <label>City or town name<input required maxLength={60} pattern=".*\S.*" value={typed} onChange={event => setTyped(event.target.value)}/></label>}
    <input type="hidden" name="area" value={local ? place && place + reaches[reach] : reach}/></>;
}

function to24(text) {
  const [, hour, minute = "00", half] = text.match(/^(\d{1,2})(?::(\d\d))?\s*([ap])m$/i);
  return `${String(hour % 12 + (/p/i.test(half) ? 12 : 0)).padStart(2, "0")}:${minute}`;
}
const short = time => clock(time).replace(":00", "");

function Hours({ saved }) {
  const time = "(\\d{1,2}(?::\\d\\d)?\\s*[ap]m)";
  const known = saved.match(new RegExp(`^(${openDays.join("|")}), ${time} to ${time}$`, "i"));
  const [days, setDays] = useState(known?.[1] ?? saved);
  const [opens, setOpens] = useState(known ? to24(known[2]) : "10:00");
  const [closes, setCloses] = useState(known ? to24(known[3]) : "18:00");
  const listed = openDays.includes(days);
  return <><label>Open days (optional)<select aria-label="Open days" value={days} onChange={event => setDays(event.target.value)}>
      <option value="">Not set</option>{saved && !known && <option>{saved}</option>}<Options list={openDays}/></select></label>
    {listed && <div className="pair"><label>Opens<input type="time" required value={opens} onChange={event => setOpens(event.target.value)}/></label>
      <label>Closes<input type="time" required value={closes} onChange={event => setCloses(event.target.value)}/></label></div>}
    <input type="hidden" name="hours" value={listed ? opens && closes && `${days}, ${short(opens)} to ${short(closes)}` : days}/></>;
}

export const BusinessDetails = ({ industry, saved = {} }) => <>
  <Services key={industry} industry={industry} saved={saved.services ?? ""}/>
  <Area saved={saved.area ?? ""}/>
  <Hours saved={saved.hours ?? ""}/>
</>;
