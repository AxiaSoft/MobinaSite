import React, { createContext, useContext } from 'react';
import { isGithubPagesDemo, pagesApi, pagesBlob } from './pagesDemo.js';
export { pad, shiftDate, weekStartDate, dateLabel, weekdayLabel, formatMinutes, timeLabel, clockLabel, endTime, byteLabel } from './formatting.js';
export const AppContext=createContext(null);
export const useApp=()=>useContext(AppContext);
// Cookies remain the default. A per-tab token is used only if an embedded
// browser blocks every cookie, and academic records still live on the server.
const PREVIEW_TOKEN_KEY='orbit.preview-session';
let previewToken=null;
try{const stored=window.sessionStorage.getItem(PREVIEW_TOKEN_KEY);if(stored&&/^[A-Za-z0-9_-]{43}$/.test(stored))previewToken=stored;}catch{/* sandboxed browsers may deny storage */}
function setPreviewToken(value){
 previewToken=value&&/^[A-Za-z0-9_-]{43}$/.test(value)?value:null;
 try{if(previewToken)window.sessionStorage.setItem(PREVIEW_TOKEN_KEY,previewToken);else window.sessionStorage.removeItem(PREVIEW_TOKEN_KEY);}catch{/* remains in memory for this page */}
}
export const isPreviewTokenSession=()=>Boolean(previewToken);
// Some preview proxies reserve or strip Authorization; use a same-origin
// custom header for the fallback token instead.
export function authHeaders(headers={}){return previewToken?{...headers,'X-Orbit-Session':previewToken}:{...headers};}
async function request(path,options={}){
 let response;try{response=await fetch(path,{credentials:'same-origin',...options,headers:authHeaders(options.headers)});}catch{throw new Error('Could not reach the workspace. Check your connection and try again.');}
 if(!response.ok){let message;try{message=(await response.json())?.error}catch{}const e=new Error(message||`Request failed (${response.status}).`);e.status=response.status;throw e;}
 return response;
}
export async function api(path,{method='GET',body,headers={}}={}){
 if(isGithubPagesDemo())return pagesApi(path,{method,body});
 const options={method,headers:{...headers}};
 if(body instanceof FormData)options.body=body;
 else if(body!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(body);}
 const response=await request(path,options);
 const contentType=response.headers.get('content-type')||'';
 const data=contentType.includes('application/json')?await response.json():null;
 if(['/api/auth/preview-session','/api/auth/register','/api/auth/login'].some(x=>path===x||path.startsWith(`${x}?`))&&data?.sessionToken){setPreviewToken(data.sessionToken);delete data.sessionToken;}
 if(path==='/api/auth/logout')setPreviewToken(null);
 return data;
}
export async function startPreviewSession(timezone){
 return api(`/api/auth/preview-session?tz=${encodeURIComponent(timezone)}`,{method:'POST',headers:{'X-Orbit-Preview-Session':'1'},body:{}});
}
export async function apiBlob(path){return isGithubPagesDemo()?pagesBlob(path):(await request(path)).blob();}
