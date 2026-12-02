import { tr } from '../i18n.js';
import React,{useState} from 'react';
import { Database, Globe2, LogOut, Moon, ShieldCheck, Sparkles, Sun, UserRound } from 'lucide-react';
import { api, isPreviewTokenSession, useApp } from '../state.jsx';
import { Button, ErrorBox, Field, PageTitle, StatusPill } from '../components/common.jsx';

const preferencesFrom=(boot)=>({
 name:boot.user.name,
 language:boot.preferences.language,
 level:boot.preferences.level,
 daily_goal:boot.preferences.daily_goal,
 timezone:boot.preferences.timezone,
 notifications:!!boot.preferences.notifications,
 theme:boot.preferences.theme,
 education_level:boot.preferences.education_level||'Undergraduate',
 preferred_study_time:boot.preferences.preferred_study_time||'18:00',
});

export default function Settings(){
 const {boot,openModal,refreshBootstrap,refresh,notify,setLanguage}=useApp();
 const localOnly=Boolean(boot.ai.localOnly);
 const [form,setForm]=useState(()=>preferencesFrom(boot));
 const [busy,setBusy]=useState(false),[resetting,setResetting]=useState(false),[error,setError]=useState('');
 const change=(key,value)=>{setForm(current=>({...current,[key]:value}));if(key==='language')setLanguage(value)};
 const save=async()=>{
  setBusy(true);setError('');
  try{await api('/api/preferences',{method:'PATCH',body:{...form,daily_goal:Number(form.daily_goal)}});await refreshBootstrap();notify('Preferences saved.')}
  catch(e){setError(e.message)}finally{setBusy(false)}
 };
 const resetWorkspace=async()=>{
  if(!window.confirm(tr('Reset this browser workspace? Your courses, notes, uploaded files, and progress will be replaced with the starter workspace. This cannot be undone.')))return;
  setResetting(true);setError('');
  try{
   await api('/api/local/reset',{method:'POST',body:{}});
   const fresh=await refreshBootstrap();await refresh();setForm(preferencesFrom(fresh));setLanguage(fresh.preferences.language);notify('Your browser workspace has been reset.')
  }catch(e){setError(e.message)}finally{setResetting(false)}
 };
 const signOut=async()=>{if(!window.confirm(tr('Sign out of this account?')))return;try{await api('/api/auth/logout',{method:'POST',body:{}});location.reload()}catch(e){notify(e.message,'error')}};
 const zones=typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone'):['UTC','Europe/Berlin','Asia/Tehran','America/New_York','America/Los_Angeles'];
 return <div className="page-animate settings-page">
  <PageTitle eyebrow={tr("MAKE ORBIT YOURS")} title={tr("Settings")} description={tr("A few little details to make this space feel like yours.")}/>
  <ErrorBox>{tr(error)}</ErrorBox>
  <div className="settings-layout">
   <div className="settings-main">
    <section className="panel settings-section">
     <div className="settings-heading"><span className="settings-icon"><UserRound size={18}/></span><div><h2>{tr("Profile")}</h2><p>{tr("Manage your personal details.")}</p></div></div>
     <div className="settings-fields">
      <Field label={tr("Display name")}><input value={form.name} maxLength={80} onChange={e=>change('name',e.target.value)}/></Field>
      <Field label={tr("Email address")} hint={tr(localOnly?'This workspace does not need an account.':'Your account email.')}><input value={localOnly?'Not connected':boot.user.email||'No account connected'} disabled/></Field>
     </div>
     {boot.user.is_demo&&!boot.user.is_static_preview&&<div className="settings-inline-callout"><span>{tr("You’re using a private sample workspace.")}</span><button onClick={()=>openModal('auth',{initial:'register'})}>{tr("Create account →")}</button><button onClick={()=>openModal('auth',{initial:'login'})}>{tr("Sign in →")}</button></div>}
    </section>

    <section className="panel settings-section">
     <div className="settings-heading"><span className="settings-icon green"><Globe2 size={18}/></span><div><h2>{tr("Learning preferences")}</h2><p>{tr("Fine-tune your study experience.")}</p></div></div>
     <div className="settings-fields">
      <Field label={tr("Preferred language")}><select value={form.language} onChange={e=>change('language',e.target.value)}>{['English','Deutsch','فارسی','Español','Français','العربية','Português','中文'].map(value=><option key={value} value={value}>{tr(value)}</option>)}</select></Field>
      <Field label={tr("Explanation level")}><select value={form.level} onChange={e=>change('level',e.target.value)}><option value="Beginner">{tr("Beginner")}</option><option value="Intermediate">{tr("Intermediate")}</option><option value="Advanced">{tr("Advanced")}</option></select></Field>
      <Field label={tr("Education level")}><select value={form.education_level} onChange={e=>change('education_level',e.target.value)}><option value="High school">{tr("High school")}</option><option value="Undergraduate">{tr("Undergraduate")}</option><option value="Graduate">{tr("Graduate")}</option><option value="Self-directed">{tr("Self-directed")}</option><option value="Other">{tr("Other")}</option></select></Field>
      <Field label={tr("Preferred study time")}><input type="time" value={form.preferred_study_time} onChange={e=>change('preferred_study_time',e.target.value)}/></Field>
      <Field label={tr("Daily study goal")} hint={tr("Minutes per day")}><input type="number" min="15" max="480" value={form.daily_goal} onChange={e=>change('daily_goal',e.target.value)}/></Field>
      <Field label={tr("Time zone")}><select value={form.timezone} onChange={e=>change('timezone',e.target.value)}>{!zones.includes(form.timezone)&&<option value={form.timezone}>{tr(form.timezone)}</option>}<option value="UTC">{tr("UTC")}</option>{zones.map(zone=><option key={zone} value={zone}>{tr(zone.replaceAll('_',' '))}</option>)}</select></Field>
     </div>
    </section>

    <section className="panel settings-section">
     <div className="settings-heading"><span className="settings-icon orange"><Moon size={18}/></span><div><h2>{tr("Appearance & reminders")}</h2><p>{tr("Set up your workspace just the way you like it.")}</p></div></div>
     <div className="setting-row"><div><strong>{tr("Appearance")}</strong><small>{tr("Choose between dark and light mode.")}</small></div><div className="theme-segment"><button className={form.theme==='dark'?'active':''} onClick={()=>change('theme','dark')}><Moon size={14}/>{tr(" Dark")}</button><button className={form.theme==='light'?'active':''} onClick={()=>change('theme','light')}><Sun size={14}/>{tr(" Light")}</button></div></div>
     <div className="setting-row"><div><strong>{tr("In-app reminders")}</strong><small>{tr("Show upcoming exams and study sessions in the notification menu.")}</small></div><button className={`toggle ${form.notifications?'on':''}`} role="switch" aria-checked={form.notifications} aria-label={tr("In-app reminders")} onClick={()=>change('notifications',!form.notifications)}><span/></button></div>
     <div className="settings-save"><Button loading={busy} onClick={save}>{tr("Save preferences")}</Button></div>
    </section>

    {localOnly?<section className="panel settings-section local-storage-settings">
     <div className="settings-heading"><span className="settings-icon blue"><Database size={18}/></span><div><h2>{tr("Browser storage")}</h2><p>{tr("Your learning workspace stays on this device.")}</p></div><StatusPill kind="success">{tr("Saved locally")}</StatusPill></div>
     <p className="settings-description">{tr("Courses, notes, assessments, study progress, and preferences are saved in this browser. Uploaded files use browser storage too. Nothing is synced to an account or another device.")}</p>
     <div className="local-storage-actions"><button className="local-reset-button" onClick={resetWorkspace} disabled={resetting}>{tr(resetting?'Resetting…':'Reset workspace')}</button><span>{tr("Clearing this site’s browser data will also remove your workspace.")}</span></div>
    </section>:<section className="panel settings-section">
     <div className="settings-heading"><span className="settings-icon blue"><Sparkles size={18}/></span><div><h2>{tr("AI provider")}</h2><p>{tr("AI requests are sent securely from the server.")}</p></div><StatusPill kind={boot.ai.configured?'success':'warning'}>{tr(boot.ai.configured?'Configured':'Setup required')}</StatusPill></div>
     {boot.ai.configured?<p className="settings-description">{tr("Provider configured for model ")}<strong>{tr(boot.ai.model)}</strong>{tr(". Source excerpts are sent only when you request an AI action.")}</p>:<div className="settings-setup"><strong>{tr("Connect an AI provider")}</strong><ol><li>{tr("Copy ")}<code>{tr(".env.example")}</code>{tr(" to ")}<code>{tr(".env")}</code>{tr(" in the project folder.")}</li><li>{tr("Set ")}<code>{tr("OPENAI_API_KEY")}</code>{tr(" on the server and optionally set ")}<code>{tr("OPENAI_MODEL")}</code>{tr(".")}</li><li>{tr("Restart the server. Your key is never entered into this browser.")}</li></ol><span>{tr("See the project README for deployment, privacy and limitations.")}</span></div>}
    </section>}
   </div>

   <aside className="settings-side">
    <section className="panel account-card">
     <div className="account-card-heading"><span className="avatar">{tr((boot.user.name||'A').slice(0,1).toUpperCase())}</span><div><strong>{tr(boot.user.name)}</strong><small>{tr(localOnly?'Saved in this browser':boot.user.email||'Demo workspace')}</small></div></div>
     <div className="account-plan"><span>{tr("WORKSPACE")}</span><strong>{tr(localOnly?'Local workspace':boot.user.is_demo?'Sample workspace':'Self-hosted account')}</strong><small>{tr(localOnly?'This browser profile only.':'No billing or subscription integration')}</small></div>
     {localOnly?<p className="settings-description">{tr("Your saved changes remain available when you return in this browser.")}</p>:boot.user.is_demo?<><Button onClick={()=>openModal('auth',{initial:'register'})}>{tr("Create an account")}</Button><Button variant="secondary" onClick={()=>openModal('auth',{initial:'login'})}>{tr("Sign in")}</Button></>:<Button variant="secondary" onClick={signOut}><LogOut size={15}/>{tr(" Sign out")}</Button>}
    </section>

    <section className="panel privacy-card"><ShieldCheck size={19}/><h3>{tr("A note on privacy")}
     </h3>{localOnly?<><p>{tr("Your workspace is stored in this browser profile, not on a server. It does not sync or have a backup; deleting site data removes it.")}</p><p>{tr("Source text and files stay in browser storage. Browser-based study tools do not send them to an AI provider.")}</p></>:<><p>{tr("Your courses, notes, and files are tied to your account on this server. Source excerpts are sent to the configured AI provider only when you request an AI action.")}</p><p>{tr("This self-hosted build uses private server storage. Email verification and password recovery require an email service and are not configured.")}</p>{isPreviewTokenSession()&&<p>{tr("Cookies are blocked, so this preview uses a per-tab session token accessible to this page. Avoid shared devices. If browser storage is also blocked, you may need to sign in again after reloading.")}</p>}</>}</section>
   </aside>
  </div>
 </div>
}
