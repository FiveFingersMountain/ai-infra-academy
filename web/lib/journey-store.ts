"use client";
import {useEffect,useState} from "react";
export const JOURNEY_KEY="academy-learning-journey-v1",DAY=86400000;
export type Goal="hardware"|"operators"|"inference"|"training"|"agents"|"applications";
export type Experience="new"|"developer"|"experienced";
export type DiagnosisReport={dims:{key:string;label:string;ratio:number;band:string}[];gaps:{id:number;dim:string;point:string}[];portrait:string;recommend:string;alternative:string;disclaimer:string};
export type PracticeAttempt={id:string;time:number;correct:boolean;independent:boolean;assisted:boolean;confidence:"sure"|"guess";selection:string[];cause:string};
export type PracticeRecord={key:string;title:string;href:string;courseSlug:string;exposureAt:number;attempts:PracticeAttempt[]};
export type Journey={version:1;profile?:{goal:Goal;experience:Experience};diagnosis?:{at:number;report:DiagnosisReport};draft?:{step:number;answers:Record<string,number>};milestones:Record<string,number>;lastLesson?:{title:string;href:string;slug:string;at:number};notes:Record<string,string>;practice:Record<string,PracticeRecord>};
export const emptyJourney=():Journey=>({version:1,milestones:{},notes:{},practice:{}});
const safeHref=(s:unknown):s is string=>typeof s==="string"&&s.startsWith("/")&&!s.startsWith("//")&&!s.includes("\\")&&!/[\x00-\x1f]/.test(s);
let cached:Journey|null=null;
export function getJourney():Journey{if(typeof window==="undefined")return emptyJourney();if(cached)return cached;try{const x=JSON.parse(localStorage.getItem(JOURNEY_KEY)||"null");cached=x?.version===1&&x.milestones&&x.notes&&x.practice?x:emptyJourney();}catch{cached=emptyJourney();}return cached!;}
export function saveJourney(next:Journey){cached=next;let saved=true;try{localStorage.setItem(JOURNEY_KEY,JSON.stringify(next));}catch{saved=false;}window.dispatchEvent(new Event("academy-journey-changed"));return saved;}
export function updateJourney(fn:(s:Journey)=>void){const next=structuredClone(getJourney());fn(next);saveJourney(next);return next;}
export function useJourney(){const [state,setState]=useState<Journey|null>(null);useEffect(()=>{const load=()=>{cached=null;setState(getJourney());};load();window.addEventListener("academy-journey-changed",load);window.addEventListener("storage",load);return()=>{window.removeEventListener("academy-journey-changed",load);window.removeEventListener("storage",load);};},[]);return state;}
export function milestone(key:string){updateJourney(s=>{s.milestones[key]??=Date.now();});}
export function questionKey(prompt:string,options:{id:string;text:string}[]){const text=JSON.stringify([prompt,options]);let hash=2166136261;for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}return "q-"+(hash>>>0).toString(16);}
export function exposeQuestion(key:string,meta:Omit<PracticeRecord,"key"|"exposureAt"|"attempts">){updateJourney(s=>{const r=s.practice[key]??={key,...meta,exposureAt:0,attempts:[]};r.exposureAt=Date.now();});}
export function recordPractice(key:string,meta:Omit<PracticeRecord,"key"|"exposureAt"|"attempts">,input:Pick<PracticeAttempt,"correct"|"assisted"|"confidence"|"selection">){let result:PracticeAttempt;updateJourney(s=>{const r=s.practice[key]??={key,...meta,exposureAt:0,attempts:[]},now=Date.now(),last=r.attempts.at(-1);result={...input,id:now+"-"+Math.random().toString(36).slice(2,8),time:now,cause:"",independent:!input.assisted&&input.confidence==="sure"&&(!last||now-last.time>=DAY)&&(!r.exposureAt||now-r.exposureAt>=DAY)};r.attempts.push(result);r.exposureAt=now;r.href=meta.href;r.title=meta.title;r.attempts=r.attempts.slice(-100);s.milestones.practice??=now;});return result!;}
export function practiceSchedule(r:PracticeRecord){let stage=0;for(const a of r.attempts){if(a.correct&&a.independent)stage=Math.min(4,stage+1);else if(!a.correct)stage=0;}const last=r.attempts.at(-1);return {stage,due:last?last.time+[1,1,3,7,14][stage]*DAY:Infinity,last};}
export function importJourney(text:string){const x=JSON.parse(text);if(x?.version!==1||!x.milestones||!x.notes||!x.practice||typeof x.practice!=="object")throw Error("请选择本站导出的学习记录");const next=structuredClone(getJourney());const goals=["hardware","operators","inference","training","agents","applications"],exps=["new","developer","experienced"];
 if(x.profile&&goals.includes(x.profile.goal)&&exps.includes(x.profile.experience))next.profile=x.profile;
 if(x.diagnosis&&Number.isFinite(x.diagnosis.at)&&Array.isArray(x.diagnosis.report?.dims)&&Array.isArray(x.diagnosis.report?.gaps)&&(!next.diagnosis||x.diagnosis.at>next.diagnosis.at))next.diagnosis=x.diagnosis;
 for(const [k,v]of Object.entries(x.milestones))if(typeof v==="number"&&v>0&&v<=Date.now()+DAY)next.milestones[k]=Math.min(next.milestones[k]||v,v);
 for(const [href,n]of Object.entries(x.notes))if(safeHref(href)&&typeof n==="string"&&!next.notes[href])next.notes[href]=n.slice(0,5000);
 if(x.lastLesson&&safeHref(x.lastLesson.href)&&typeof x.lastLesson.title==="string"&&(!next.lastLesson||x.lastLesson.at>next.lastLesson.at))next.lastLesson=x.lastLesson;
 const entries=Object.entries(x.practice);if(entries.length>2000)throw Error("记录过多，请分批备份");
 for(const [key,value]of entries){const r=value as PracticeRecord;if(!key.startsWith("q-")||!safeHref(r.href)||typeof r.title!=="string"||!Array.isArray(r.attempts))throw Error("练习记录格式不正确");const local=next.practice[key]??={key,title:r.title.slice(0,250),href:r.href,courseSlug:String(r.courseSlug||"").slice(0,100),exposureAt:0,attempts:[]};const ids=new Set(local.attempts.map(a=>a.id));for(const a of r.attempts){if(typeof a.id!=="string"||!Number.isFinite(a.time)||a.time<=0||a.time>Date.now()+DAY||typeof a.correct!=="boolean"||typeof a.independent!=="boolean"||!Array.isArray(a.selection))throw Error("作答记录不合法");if(!ids.has(a.id)){local.attempts.push({...a,cause:String(a.cause||"").slice(0,100),selection:a.selection.map(String).slice(0,20)});ids.add(a.id);}}local.attempts.sort((a,b)=>a.time-b.time);local.attempts=local.attempts.slice(-100);if(Number.isFinite(r.exposureAt)&&r.exposureAt<=Date.now()+DAY)local.exposureAt=Math.max(local.exposureAt,r.exposureAt);}
 saveJourney(next);return next;
}
