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
 for(const d of industries){
 await p.locator(".demo-menu").evaluate(el=>el.open=true); await p.locator(".switch-demo select").selectOption(d.name);
 await p.locator(".brief").getByText(d.question,{exact:true}).waitFor();
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await click("Settings");
 await p.getByText(d.faq[1],{exact:true}).waitFor();
 await click("Deals");
 await click("New update");
 await click("Use "+d.name.toLowerCase()+" example");
 assert.ok((await p.locator("textarea").first().inputValue()).includes(d.people[0]));
 await click("Home");
 console.log(d.name,"passed");
 }
 await click("Exit demo");
 await login();
 await click("Set up my business");
 for(const [key,value] of Object.entries({owner:"Dev",business:"Camera Club",hours:"9 to 5",services:"Portraits",area:"Kochi"})) await p.locator('[name='+key+']').fill(value);
 await p.locator("select").selectOption("Photography");
 await click("Save and continue");
 await p.getByRole("heading",{name:"Hello, Dev"}).waitFor();
 assert.equal(await p.locator(".row").count(),0);
 await p.getByLabel("Update or question").fill("I will send Meera a quote tomorrow.");
 await click("Review update");
 await p.getByText("Check the details").waitFor();
 await click("Settings");
 await p.getByText("Portraits",{exact:true}).waitFor();
 await click("Home");
 assert.equal(await p.locator(".row").count(),0);
 assert.deepEqual(errors,[]);
 console.log("profile passed");
 }finally{await b.close()}
})();
