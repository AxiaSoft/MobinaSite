import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { db, id, now, hash, createToken, seedDemo, ensureTimezone } from './db.js';

export const COOKIE='orbit_session';
// An HTTPS embedded preview is cross-site. A partitioned cookie keeps its
// session scoped to the embedding site without weakening the normal Lax cookie.
export const EMBED_COOKIE='orbit_embedded_session';
const DUMMY_PASSWORD_HASH=bcrypt.hashSync('nonexistent-account-password',12);
export const authLimiter = rateLimit({windowMs:15*60*1000,limit:25,standardHeaders:true,legacyHeaders:false,message:{error:'Too many authentication attempts. Please try again in a few minutes.'}});
const bearerToken=req=>{const custom=req.get('x-orbit-session')||'';if(/^[A-Za-z0-9_-]{43}$/.test(custom))return custom;const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization')||'');return match?.[1]||null;};
const tokens=req=>[...new Set([bearerToken(req),req.cookies?.[COOKIE],req.cookies?.[EMBED_COOKIE]].filter(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x)))];
const revokeTokens=req=>{const remove=db.prepare('DELETE FROM auth_sessions WHERE token_hash=?');for(const token of tokens(req))remove.run(hash(token));};
export function loadAuth(req,_res,next){
 const lookup=db.prepare(`SELECT u.id,u.email,u.name,u.is_demo,u.has_sample,u.onboarding_complete,u.created_at FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`);
 const bearer=bearerToken(req);
 for(const token of tokens(req)){const session=lookup.get(hash(token),now());if(session){req.user=session;req.authMethod=token===bearer?'bearer':'cookie';break;}}
 next();
}
export function requireAuth(req,res,next){ if(!req.user) return res.status(401).json({error:'Please sign in to continue.'}); next(); }
function cookie(res,req,token,ttl){
 const common={httpOnly:true,path:'/',maxAge:ttl};
 res.cookie(COOKIE,token,{...common,sameSite:'lax',secure:!!req.secure});
 if(req.secure)res.cookie(EMBED_COOKIE,token,{...common,sameSite:'none',secure:true,partitioned:true});
}
export function establish(res,req,userId,{browserToken=false}={}){
 revokeTokens(req);
 const ttl=(browserToken||req.authMethod==='bearer')?12*3600e3:30*24*3600e3;
 const token=createToken(userId,ttl);cookie(res,req,token,ttl);return token;
}
export function createDemo(req,res,{browserToken=false}={}){
 const userId=id(), tz=ensureTimezone(String(req.query.tz||'UTC').slice(0,100));
 db.transaction(()=>{
  db.prepare('INSERT INTO users (id,name,is_demo,has_sample,created_at) VALUES (?,?,1,1,?)').run(userId,'Alex',now());
  db.prepare('INSERT INTO preferences (user_id,timezone) VALUES (?,?)').run(userId,tz);
  seedDemo(userId,tz);
 })();
 const token=establish(res,req,userId,{browserToken});
 const user=db.prepare('SELECT id,email,name,is_demo,has_sample,onboarding_complete,created_at FROM users WHERE id=?').get(userId);
 return browserToken?{user,token}:user;
}
export function authRoutes(app){
 app.post('/api/auth/register',authLimiter,async(req,res,next)=>{try{
  const input=z.object({name:z.string().trim().min(1).max(80),email:z.string().trim().email().max(254),password:z.string().min(10).max(100),keepDemo:z.boolean().default(false)}).parse(req.body);
  if(Buffer.byteLength(input.password,'utf8')>72) return res.status(400).json({error:'Password must be at most 72 UTF-8 bytes.'});
  const email=input.email.toLowerCase();
  if(db.prepare('SELECT id FROM users WHERE email=?').get(email)) return res.status(409).json({error:'That email is already registered. Try signing in instead.'});
  const password=await bcrypt.hash(input.password,12); let userId;
  db.transaction(()=>{
   if(req.user?.is_demo && input.keepDemo){ userId=req.user.id; db.prepare('UPDATE users SET email=?,password_hash=?,name=?,is_demo=0,onboarding_complete=0 WHERE id=?').run(email,password,input.name,userId); }
   else { userId=id(); db.prepare('INSERT INTO users (id,email,password_hash,name,is_demo,onboarding_complete,created_at) VALUES (?,?,?,?,0,0,?)').run(userId,email,password,input.name,now()); db.prepare('INSERT INTO preferences (user_id,timezone) VALUES (?,?)').run(userId,ensureTimezone(String(req.body.timezone||'UTC'))); }
   db.prepare('INSERT INTO audit_events VALUES (?,?,?,?)').run(id(),userId,'account_registered',now());
  })();
  const token=establish(res,req,userId);res.set('Cache-Control','no-store');res.json(req.authMethod==='bearer'?{ok:true,sessionToken:token}:{ok:true});
 }catch(e){next(e)}});
 app.post('/api/auth/login',authLimiter,async(req,res,next)=>{try{
  const input=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(100)}).parse(req.body);
  if(Buffer.byteLength(input.password,'utf8')>72) return res.status(401).json({error:'Incorrect email or password.'});
  const user=db.prepare('SELECT * FROM users WHERE email=?').get(input.email.toLowerCase());
  const matches=await bcrypt.compare(input.password,user?.password_hash||DUMMY_PASSWORD_HASH);
  const ok=Boolean(user?.password_hash && matches);
  if(!ok) return res.status(401).json({error:'Incorrect email or password.'});
  const token=establish(res,req,user.id); db.prepare('INSERT INTO audit_events VALUES (?,?,?,?)').run(id(),user.id,'account_signed_in',now());res.set('Cache-Control','no-store');res.json(req.authMethod==='bearer'?{ok:true,sessionToken:token}:{ok:true});
 }catch(e){next(e)}});
 app.post('/api/auth/logout',requireAuth,(req,res)=>{
  revokeTokens(req);
  res.clearCookie(COOKIE,{path:'/',sameSite:'lax',httpOnly:true,secure:!!req.secure});
  if(req.secure)res.clearCookie(EMBED_COOKIE,{path:'/',sameSite:'none',secure:true,partitioned:true,httpOnly:true});
  res.json({ok:true});
 });
}
