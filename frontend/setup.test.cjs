const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const {industries}=await import("./industries.mjs");
 const b=await chromium.launch();
 try{
 const p=await b.newPage({viewport:{width:390,height:844}});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 p.setDefaultTimeout(3500);
 const click=name=>p.getByRole("button",{name,exact:true}).first().click();
 async function login(){
 await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href);
 await click("Sign in");
 await p.getByRole("button",{name:/Continue with Google/}).click();
 }
 await login();
 await p.locator("select").selectOption("Photography");
 await click("Quick guide");
 await p.getByText(/Wedding album .* Demo/).waitFor();
 await click("Skip guide");
 await click("Try a sample");
 const nav=name=>p.locator("nav").getByText(name).click();
 for(const d of industries){
 await nav("Settings");await click("Try another business");await p.locator("select").selectOption(d.name);await click("Explore Orma")
 await p.locator(".brief").getByText(d.question).waitFor();
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await nav("Settings");await click("Saved answers and learning");
 await p.getByText(d.faq[1],{exact:true}).first().waitFor();
 // The one-tap examples must all read well.
 for(let example=0;example<3;example++){
 await nav("Deals");await p.getByRole("heading",{name:"Deals",exact:true}).waitFor();await p.evaluate(()=>{location.hash="#new"});
 await p.getByText("Try a made-up example").click();
 await p.locator(".memory-entry").nth(example).click();
 await p.getByText("Check the details").waitFor();
 }
 console.log(d.name,"passed");
 }
 await click("Exit demo");
 await login();
 await click("Set up my business");
 for(const [key,value] of Object.entries({owner:"Dev",business:"Camera Club"})) await p.locator('[name='+key+']').fill(value);
 await p.locator("[name=industry]").selectOption("Photography");
 assert.equal(await p.locator("form :is(input,select):visible").count(),3);
 await click("Save and continue");await click("Skip guide");
 await p.getByRole("heading",{name:"Hello, Dev"}).waitFor();
 // The rest is added later, from Settings. Services, area and hours are chosen, not typed.
 assert.equal(await p.getByRole("button",{name:"Add details"}).count(),0);
 await click("Settings");await click("Business profile");
 await p.getByLabel("Family and portraits").check();await p.getByLabel("Events").check();
 await p.getByLabel("Where do you work?").selectOption("My city and nearby towns");await p.getByLabel("City",{exact:true}).selectOption("Kochi");
 await p.getByLabel("Open days").selectOption("Monday to Saturday");await p.getByLabel("Opens").fill("09:30");await p.getByLabel("Closes").fill("18:00");
 await click("Save");
 await click("Home");await p.getByRole("heading",{name:"Hello, Dev"}).waitFor();
 assert.equal(await p.locator(".brief").count(),0);
 await p.getByLabel("Your update").fill("I will send Meera a quote tomorrow.");
 await click("Review update");
 await p.getByText("Check the details").waitFor();
 await click("Settings");await click("Saved answers and learning");
 for(const answer of ["Family and portraits, Events","Kochi and nearby towns",/^Monday to Saturday, 9:30\sam to 6\spm$/]) await p.getByText(answer,{exact:true}).first().waitFor();
 await click("Home");
 assert.equal(await p.locator(".brief").count(),0);
 assert.deepEqual(errors,[]);
 console.log("profile passed");
 }finally{await b.close()}
})();
