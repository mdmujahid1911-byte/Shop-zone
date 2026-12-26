const chatEl=document.querySelector("#chat"), input=document.querySelector("#input"), send=document.querySelector("#send");
const KEY="mujahid-ai-history-v2", history=[];
function add(role,content,save=true){
 document.querySelector("#welcome")?.remove();
 const row=document.createElement("div");row.className=`message ${role}`;
 const av=document.createElement("div");av.className="avatar";av.textContent=role==="user"?"You":"M";
 const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=content;
 row.append(av,bubble);chatEl.append(row);chatEl.scrollTop=chatEl.scrollHeight;
 if(save){history.push({role,content});localStorage.setItem(KEY,JSON.stringify(history.slice(-30)));}
 return bubble;
}
function restore(){try{const a=JSON.parse(localStorage.getItem(KEY)||"[]");if(Array.isArray(a))a.slice(-30).forEach(m=>{if(["user","assistant"].includes(m.role)&&typeof m.content==="string")add(m.role,m.content);});}catch{}}
function openImageStudio(){
 document.querySelector("#welcome")?.remove();
 document.querySelector("#imageStudio")?.remove();
 const panel=document.createElement("section");panel.id="imageStudio";panel.className="image-studio";
 const title=document.createElement("h2");title.textContent="🎨 Mujahid AI Image Generator";
 const note=document.createElement("p");note.textContent="अपनी कल्पना लिखें और AI से तस्वीर बनाएँ। सुरक्षित API connection जरूरी है; generation पर शुल्क लग सकता है।";
 const form=document.createElement("form");form.id="imageForm";
 const prompt=document.createElement("textarea");prompt.className="image-prompt";prompt.id="imagePrompt";prompt.maxLength=1000;prompt.placeholder="उदाहरण: पहाड़ों के पीछे उगता सूरज, शांत झील और रंगीन आसमान…";prompt.required=true;
 const actions=document.createElement("div");actions.className="image-actions";
 const make=document.createElement("button");make.className="primary";make.type="submit";make.textContent="Generate Image";
 const status=document.createElement("span");status.className="image-status";status.id="imageStatus";status.textContent="एक prompt लिखकर Generate दबाएँ।";
 actions.append(make);form.append(prompt,actions,status);panel.append(title,note,form);chatEl.prepend(panel);chatEl.scrollTop=0;prompt.focus();
 form.addEventListener("submit",async e=>{
  e.preventDefault();const value=prompt.value.trim();if(value.length<4)return;
  make.disabled=true;make.textContent="Generating…";status.textContent="तस्वीर तैयार हो रही है…";
  panel.querySelector(".image-result")?.remove();panel.querySelector(".download-image")?.remove();
  try{
   const r=await fetch("/api/generate-image",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:value})});
   const data=await r.json();if(!r.ok)throw new Error(data.error||"Generation failed");
   const img=document.createElement("img");img.className="image-result";img.alt="Mujahid AI generated image";img.src=data.image;panel.append(img);
   const link=document.createElement("a");link.className="download-image";link.href=data.image;link.download="mujahid-ai-image.png";link.textContent="Download image";panel.append(link);
   status.textContent="तस्वीर तैयार है।";
  }catch(err){status.textContent="समस्या: "+err.message;}
  finally{make.disabled=false;make.textContent="Generate Image";}
 });
}

function quiz(){
 const qs=[
  ["पौधों में भोजन बनाने की प्रक्रिया क्या कहलाती है?",["श्वसन","प्रकाश संश्लेषण","वाष्पोत्सर्जन","पाचन"],1],
  ["बल की SI इकाई क्या है?",["जूल","वाट","न्यूटन","पास्कल"],2],
  ["भारत का संविधान कब लागू हुआ?",["15 अगस्त 1947","26 जनवरी 1950","2 अक्टूबर 1950","26 नवंबर 1949"],1],
  ["जल का रासायनिक सूत्र क्या है?",["CO₂","O₂","H₂O","NaCl"],2],
  ["सौरमंडल का सबसे बड़ा ग्रह कौन है?",["पृथ्वी","मंगल","शनि","बृहस्पति"],3]
 ];
 let score=0;const answers=qs.map((q,i)=>{const n=Number(prompt(`${i+1}. ${q[0]}\n${q[1].map((x,j)=>`${j+1}. ${x}`).join("\n")}\n\nअपना उत्तर 1-4 लिखें:`));if(n-1===q[2])score++;return `${i+1}. सही उत्तर: ${q[1][q[2]]}`;});
 add("assistant",`आपका Quiz पूरा हुआ!\nScore: ${score}/${qs.length}\n\n${answers.join("\n")}`);
}
function localCommand(text){
 const [cmd,...parts]=text.trim().split(/\s+/),arg=parts.join(" ");
 if(cmd==="/clear"){clear();return {done:true};}
 if(cmd==="/time")return {reply:"समय: "+new Date().toLocaleTimeString()};
 if(cmd==="/date")return {reply:"तारीख: "+new Date().toLocaleDateString("hi-IN",{dateStyle:"full"})};
 if(cmd==="/help")return {reply:"Mujahid AI Commands:\n/help — commands सूची\n/study [विषय] — पढ़ाई में मदद\n/code [काम] — coding सहायता\n/translate [text] — अनुवाद\n/summarize [text] — सारांश\n/quiz — 5 सवालों का MCQ quiz\n/time — समय\n/date — तारीख\n/clear — चैट साफ़"};
 if(cmd==="/quiz"){quiz();return {done:true};}
 const prompts={"/study":"इसे विद्यार्थी को सरल भाषा में समझाओ: ","/code":"इस coding काम में मदद करो: ","/translate":"इसका अनुवाद करो: ","/summarize":"इसका सारांश बनाओ: "};
 if(prompts[cmd])return {prompt:prompts[cmd]+(arg||"कृपया विषय बताएं।")};
 return null;
}
async function sendMessage(raw){
 const text=raw.trim();if(!text||send.disabled)return;add("user",text);input.value="";input.style.height="auto";
 let query=text;
 if(text.startsWith("/")){const result=localCommand(text);if(result?.done)return;if(result?.reply){add("assistant",result.reply);return;}if(result?.prompt){query=result.prompt;history[history.length-1].content=query;localStorage.setItem(KEY,JSON.stringify(history.slice(-30)));}}
 const bubble=add("assistant","जवाब तैयार हो रहा है…",false);bubble.classList.add("typing");send.disabled=true;
 try{
  const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:[...history.slice(0,-1),{role:"user",content:query}],language:"Hindi + English"})});
  const data=await r.json();if(!r.ok)throw Error(data.error||"Request failed");
  bubble.classList.remove("typing");bubble.textContent=data.reply;
  history.push({role:"assistant",content:data.reply});localStorage.setItem(KEY,JSON.stringify(history.slice(-30)));
 }catch(e){bubble.classList.remove("typing");bubble.textContent="समस्या: "+e.message;}
 finally{send.disabled=false;chatEl.scrollTop=chatEl.scrollHeight;}
}
function clear(){history.length=0;localStorage.removeItem(KEY);chatEl.innerHTML=`<div class="welcome" id="welcome"><div class="spark">✦</div><h1>नमस्ते! मैं Mujahid AI हूँ।</h1><p>आज मैं आपकी किस तरह मदद कर सकता हूँ?</p><div class="cards"><button data-prompt="कक्षा 10 विज्ञान में प्रकाश संश्लेषण समझाओ">📚 <b>पढ़ाई में मदद</b><small>Science और Maths समझें</small></button><button data-prompt="मुझे 5 सामान्य ज्ञान के MCQ दो">❓ <b>MCQ Quiz</b><small>प्रश्नों से अभ्यास करें</small></button><button data-prompt="एक साधारण HTML वेबसाइट का code लिखो">⌨ <b>Coding Assistant</b><small>कोड सीखें</small></button><button data-prompt="जल संरक्षण पर छोटा निबंध लिखो">✍ <b>Writing Helper</b><small>नोट्स और निबंध</small></button></div></div>`;}
restore();
document.querySelector("#form").addEventListener("submit",e=>{e.preventDefault();sendMessage(input.value);});
input.addEventListener("input",()=>{input.style.height="auto";input.style.height=Math.min(input.scrollHeight,150)+"px";});
input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();document.querySelector("#form").requestSubmit();}});
document.querySelector("#newChat").onclick=clear;document.querySelector("#clear").onclick=clear;
document.querySelector("#openImages").onclick=openImageStudio;
document.querySelector("#welcomeImages")?.addEventListener("click",openImageStudio);
document.querySelector("#menu").onclick=()=>document.querySelector("#sidebar").classList.toggle("open");
document.querySelector(".sidebar").addEventListener("click",e=>{const b=e.target.closest("[data-cmd]");if(!b)return;input.value=b.dataset.cmd;input.focus();document.querySelector("#sidebar").classList.remove("open");});
chatEl.addEventListener("click",e=>{const b=e.target.closest("[data-prompt]");if(b)sendMessage(b.dataset.prompt);});
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,voice=document.querySelector("#voice");
if(SR){voice.onclick=()=>{const rec=new SR();rec.lang="hi-IN";rec.onresult=e=>{input.value=e.results[0][0].transcript;input.focus();};rec.start();};}else{voice.disabled=true;voice.title="इस browser में voice typing उपलब्ध नहीं है";}
fetch("/api/status").then(r=>r.json()).then(s=>{document.querySelector("#status").textContent=s.hostedAI?"AI + Image API ready":"Demo mode · API needed";document.querySelector(".sidefoot i").style.background=s.hostedAI?"#35d88a":"#e6b64f";}).catch(()=>document.querySelector("#status").textContent="Status unavailable");
