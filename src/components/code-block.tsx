"use client";

import {useRef,useState} from "react";
import {Icon} from "./icons";

export function CodeBlock({code,className="",label="Code"}:{code:string;className?:string;label?:string}) {
 const content=useRef<HTMLElement>(null);
 const [result,setResult]=useState<{code:string;status:"copied"|"error"}|null>(null);
 const status=result?.code===code?result.status:null;
 async function copy(){
  const selectedCode=code;
  try{
   await navigator.clipboard.writeText(selectedCode);
   setResult({code:selectedCode,status:"copied"});
  }catch{
   if(content.current){const range=document.createRange();range.selectNodeContents(content.current);const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);}
   setResult({code:selectedCode,status:"error"});
  }
 }
 return <div className="nd-code-block">
  <div className="nd-code-toolbar"><span>{label}</span><button type="button" onClick={copy} aria-label="Copy code"><Icon name={status==="copied"?"done":"copy"} size={14} />{status==="copied"?"Copied":"Copy"}</button></div>
  {/* Focusable so keyboard users can scroll long lines. */}
  {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
  <pre className={className} tabIndex={0}><code ref={content}>{code}</code></pre>
  <span className={status==="error"?"nd-code-error":"nd-code-status"} role="status">{status==="copied"?"Code copied to clipboard.":status==="error"?"Clipboard unavailable. Select the code and use your browser’s copy shortcut.":""}</span>
 </div>;
}
