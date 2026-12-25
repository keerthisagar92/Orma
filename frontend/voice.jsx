import React, {useState,useRef,useEffect} from "react";
import {Volume2, Square} from "lucide-react";
import {call} from "./live.mjs";

function read(key) {
  try {return localStorage.getItem("orma."+key)||""} catch {return ""}
}
function remember(key,value){
  try {localStorage.setItem("orma."+key,value)} catch {}
}
const scripts=[["ml",/[ഀ-ൿ]/],["hi",/[ऀ-ॿ]/],["ta",/[஀-௿]/],["te",/[ఀ-౿]/],["kn",/[ಀ-೿]/]];
export function useVoice(enabled,notify,route,chatOpen){
  const [language,setLang]=useState(()=>read("language"));
  const [mode,setMode]=useState(()=>read("speech")||"silent");
  const [phase,setPhase]=useState("");
  const [level,setLevel]=useState(0);
  const [speaking,setSpeaking]=useState(null);
  const active=useRef(null);
  const utterance=useRef(null);
  const synth=window.speechSynthesis;
  const available=useRef([]);
  const generation=useRef(0);
  const audio=useRef(null);
  const clips=useRef(new WeakMap()); // A reply played again uses the same sound, so it is paid for once.
  useEffect(()=>{
    if(!synth)return;
    const voices=()=>{available.current=synth.getVoices().filter(v=>v.localService)};
    voices();
    synth.addEventListener("voiceschanged",voices);
    return ()=>synth.removeEventListener("voiceschanged",voices);
  },[synth]);
  function stopSpeech(){
    if(utterance.current){utterance.current=null;synth.cancel()}
    if(audio.current){audio.current.pause();audio.current=null}
    setSpeaking(null);
  }
  // Sarvam's voice first. If it is not set up, over today's limit or unreachable, the device's own voice reads instead.
  async function speak(reply){
    stopSpeech();
    if(active.current)return;
    if(enabled!==true)return speakOffline(reply);
    const player=audio.current=new Audio();
    setSpeaking(reply);
    try{
      if(!clips.current.has(reply)){
        const response=await fetch("/api/speech",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:reply.summary})});
        if(!response.ok)throw Error();
        clips.current.set(reply,URL.createObjectURL(await response.blob()));
      }
      if(audio.current!==player)return;
      player.src=clips.current.get(reply);
      player.onended=()=>{if(audio.current===player)stopSpeech()};
      await player.play();
    }catch{if(audio.current===player){stopSpeech();speakOffline(reply)}}
  }
  function speakOffline(reply){
    const lang=scripts.find(([,pattern])=>pattern.test(reply.summary))?.[0]||"en";
    const choices=available.current.filter(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang);
    const voice=choices.find(v=>v.lang.endsWith("IN"))||choices[0];
    if(!voice)return notify("No matching offline voice on this device. You can still read the reply.");
    const speech=new SpeechSynthesisUtterance(reply.summary);
    speech.lang=voice.lang;
    speech.voice=voice;
    speech.onend=speech.onerror=event=>{
      if(utterance.current!==speech)return;
      utterance.current=null;
      setSpeaking(null);
      if(event.type==="error")notify("Playback unavailable. Try the speaker again.");
    };
    utterance.current=speech;
    setSpeaking(reply);
    try{synth.speak(speech)}catch{stopSpeech();notify("This browser could not play the reply.")}
  }
  function release(session){
    clearTimeout(session.timer);
    cancelAnimationFrame(session.frame);
    session.stream?.getTracks().forEach(t=>t.stop());
    session.context?.close().catch(()=>{});
    session.context=null;
  }
  function cancel(){
    const session=active.current;
    active.current=null;
    if(session){
      if(session.recorder?.state==="recording")session.recorder.stop();
      release(session);
    }
    setPhase("");setLevel(0);
  }
  useEffect(()=>{
    generation.current++;
    stopSpeech();cancel();
    return ()=>{generation.current++;stopSpeech();cancel()};
  },[route]);
  useEffect(()=>{if(!chatOpen){generation.current++;stopSpeech()} cancel()},[chatOpen]);
  async function dictate(onText){
    if(active.current){
      const recorder=active.current.recorder;
      if(recorder?.state==="recording")recorder.stop();
      return;
    }
    if(!enabled)return notify("Voice input is unavailable. Type instead.");
    stopSpeech();
    const session=active.current={};
    if(enabled==="browser"){
      const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
      const recognition=session.recorder=new Recognition();
      const mine=()=>active.current===session;
      recognition.lang=language||"en-IN";
      recognition.onresult=event=>{if(mine())onText(event.results[0][0].transcript)};
      recognition.onerror=()=>{if(mine()){cancel();notify("Microphone unavailable. Check permissions or type instead.")}};
      recognition.onend=()=>{if(mine())cancel()};
      try{recognition.start();recognition.state="recording";setPhase("Listening")}catch{cancel();notify("Microphone unavailable. Type instead.")}
      return;
    }
    setPhase("Connecting");
    try{
      const stream=session.stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(active.current!==session)return release(session);
      const mimeType=["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"].find(t=>MediaRecorder.isTypeSupported(t));
      if(!mimeType)throw Error();
      const recorder=session.recorder=new MediaRecorder(stream,{mimeType});
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      recorder.onerror=()=>{if(active.current===session){cancel();notify("Recording failed. Please try again.")}};
      recorder.onstop=async()=>{
        release(session);
        if(active.current!==session)return;
        setPhase("Transcribing");
        try{
          const {text}=await call("/api/transcribe?language="+encodeURIComponent(language),new Blob(chunks,{type:mimeType}));
          if(active.current===session)onText(text);
        }catch(error){if(active.current===session)notify(error.message)}
        finally{if(active.current===session)cancel()}
      };
      recorder.start();
      session.timer=setTimeout(()=>{if(recorder.state==="recording")recorder.stop()},28000);
      setPhase("Listening");
      try{
        const ctx=session.context=new AudioContext();
        const analyser=ctx.createAnalyser();
        ctx.createMediaStreamSource(stream).connect(analyser);
        const data=new Uint8Array(128);
        let last=0;
        function meter(now){
          if(active.current!==session)return;
          if(now-last>90){
            analyser.getByteTimeDomainData(data);
            setLevel(Math.min(1,Math.max(...data.map(x=>Math.abs(x-128)))/40));
            last=now;
          }
          session.frame=requestAnimationFrame(meter);
        }
        meter(0);
      }catch{/* Recording also works without a level meter. */}
    }catch{if(active.current===session){cancel();notify("Microphone unavailable. Check permissions or type instead.")}}
  }
  const settings=useRef(mode);
  function changeMode(value){
    settings.current=value;setMode(value);remember("speech",value);
    if(value==="silent")stopSpeech();
  }
  function autoplay(reply,spoken,ticket){
    const current=settings.current;
    if(ticket===generation.current && (current==="always" || (spoken && current==="smart")))speak(reply);
  }
  return {enabled,language,setLanguage:value=>{setLang(value);remember("language",value)},mode,changeMode,
    dictate:enabled?dictate:null,phase,speaking,stopSpeech,autoplay,generation,
    controls:reply=>reply.playable && <button className="read-out" type="button" disabled={!!phase}
      onClick={()=>speaking===reply?stopSpeech():speak(reply)}>{speaking===reply?<><Square/> Stop</>:<><Volume2/> Read aloud</>}</button>,
    indicator:phase && <div className="voice-progress"><div><strong role="status">{phase}…</strong>
      {phase==="Listening" && <><span aria-hidden="true">{[.35,.6,1,.75,.5].map((weight,i)=><i key={i} style={{height:4+level*22*weight}}/>)}</span>
      <button type="button" onClick={()=>dictate()}>Stop</button></>}
      <button type="button" onClick={cancel}>Cancel</button></div>
      {phase==="Listening" && <small>{enabled==="browser"?"Use fictional details. Your browser may process speech online.":"Up to 28 seconds. Use fictional details. Sarvam may retain audio."}</small>}</div>};
}
