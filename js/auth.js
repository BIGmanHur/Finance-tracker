import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { t } from './i18n.js';
import { db } from './db.js';

const SUPABASE_URL = 'https://czyuisjtytjgpwuqmjmb.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_cqA4vm136YacVc1su2wQjQ_KkqxW30H';
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let currentUser = null;
export function getUser(){ return currentUser; }

const rowOf = (tx) => ({ user_id: currentUser.id, title: tx.title, amount: tx.amount, type: tx.type, category: tx.category || 'Other', context: tx.context, date: String(tx.date).slice(0,10) });
let syncInFlight=null;
async function syncNow(){ if(syncInFlight) return syncInFlight; syncInFlight=syncNowInner().finally(()=>{syncInFlight=null;}); return syncInFlight; }
async function syncNowInner(){
  if(!currentUser) return;
  const owner = localStorage.getItem('financeTrackerOwner');
  const sample = localStorage.getItem('financeTrackerSample') === '1';
  if((owner && owner !== currentUser.id) || sample){
    await db.transactions.clear();
    localStorage.removeItem('financeTrackerSample');
  }
  localStorage.setItem('financeTrackerOwner', currentUser.id);
  localStorage.setItem('financeTrackerSeeded','1');
  // upload local rows that have no cloud id yet
  let local = await db.transactions.toArray();
  for(const tx of local.filter(x => !x.cloud_id)){
    const cid = crypto.randomUUID();
    await db.transactions.update(tx.id, { cloud_id: cid });
    await supabase.from('transactions').upsert({ id: cid, ...rowOf(tx) }, { onConflict: 'id', ignoreDuplicates: true });
  }
  // pull cloud, merge by cloud_id, remove locally rows deleted on another device
  const { data: cloud, error } = await supabase.from('transactions').select('*').eq('user_id', currentUser.id);
  if(error || !cloud) return;
  local = await db.transactions.toArray();
  const seenCloud=new Set();
  for(const tx of local){ if(tx.cloud_id){ if(seenCloud.has(tx.cloud_id)) await db.transactions.delete(tx.id); else seenCloud.add(tx.cloud_id); } }
  local = await db.transactions.toArray();
  const cloudIds = new Set(cloud.map(x => x.id));
  for(const tx of local){
    if(tx.cloud_id && !cloudIds.has(tx.cloud_id)) await db.transactions.delete(tx.id);
  }
  const byCloud = new Map(local.filter(x=>x.cloud_id).map(x=>[x.cloud_id,x]));
  for(const tx of cloud){
    const fields = { title: tx.title, amount: Number(tx.amount), type: tx.type, category: tx.category, context: tx.context, date: tx.date, cloud_id: tx.id };
    const existing = byCloud.get(tx.id);
    if(existing) await db.transactions.update(existing.id, fields);
    else await db.transactions.add(fields);
  }
}
export async function cloudSaveTransaction(tx, localId){
  if(!currentUser) return;
  const existing = localId ? await db.transactions.get(localId) : null;
  const cid = existing?.cloud_id || crypto.randomUUID();
  if(localId && !existing?.cloud_id) await db.transactions.update(localId, { cloud_id: cid });
  await supabase.from('transactions').upsert({ id: cid, ...rowOf(tx) }, { onConflict: 'id', ignoreDuplicates: true });
}
export async function cloudUpdateTransaction(tx, localId){
  if(!currentUser) return;
  const existing = localId ? await db.transactions.get(localId) : null;
  if(existing?.cloud_id){
    await supabase.from('transactions').update(rowOf(tx)).eq('id', existing.cloud_id).eq('user_id', currentUser.id);
  } else {
    await cloudSaveTransaction(tx, localId);
  }
}
export async function cloudDeleteTransaction(localTx){
  if(!currentUser || !localTx?.cloud_id) return;
  await supabase.from('transactions').delete().eq('id', localTx.cloud_id).eq('user_id', currentUser.id);
}

export function setupAuthListener(onChange){
  const status = document.getElementById('auth-status');
  const form = document.getElementById('auth-form');
  const logoutBtn = document.getElementById('auth-logout-btn');
  if(!status || !form) return;
  const render = () => {
    if(currentUser){
      status.textContent = '✅ ' + currentUser.email;
      form.classList.add('hidden'); document.getElementById('auth-toggle-btn')?.classList.add('hidden');
      logoutBtn.classList.remove('hidden'); document.getElementById('auth-forgot-btn')?.classList.add('hidden');
    } else {
      status.textContent = t('account_hint');
      document.getElementById('auth-toggle-btn')?.classList.remove('hidden');
      logoutBtn.classList.add('hidden'); document.getElementById('auth-forgot-btn')?.classList.remove('hidden');
    }
  };
  supabase.auth.getSession().then(async ({data}) => {
    currentUser = data.session?.user || null;
    render();
    if(currentUser){ await syncNow(); if(window.__renderProfile) window.__renderProfile(); if(onChange) onChange(); }
  });
  supabase.auth.onAuthStateChange(async (_event, session) => {
    if(_event === 'PASSWORD_RECOVERY'){
      form.classList.remove('hidden');
      document.getElementById('auth-update-password-btn')?.classList.remove('hidden');
      status.textContent = t('enter_new_password');
    }
    currentUser = session?.user || null;
    render();
    if(currentUser){
      const pending = JSON.parse(localStorage.getItem('financeTrackerProfile') || '{}');
      await supabase.from('profiles').upsert({ id: currentUser.id, name: pending.name || currentUser.user_metadata?.name || '', business: pending.business || currentUser.user_metadata?.business || '' });
      const { data: prof } = await supabase.from('profiles').select('*').eq('id', currentUser.id).single();
      if(prof) localStorage.setItem('financeTrackerProfile', JSON.stringify({ name: prof.name || '', business: prof.business || '' }));
      await syncNow(); if(window.__renderProfile) window.__renderProfile(); if(onChange) onChange();
    }
  });
  document.getElementById('auth-toggle-btn')?.addEventListener('click', () => { form.classList.toggle('hidden'); });
  const creds = () => ({ email: document.getElementById('auth-email').value.trim(), password: document.getElementById('auth-password').value });
  document.getElementById('auth-signup-btn')?.addEventListener('click', async () => {
    const { email, password } = creds();
    if(!email || password.length < 6){ status.textContent = t('auth_password_hint'); return; }
    const name = document.getElementById('auth-name').value.trim();
    const business = document.getElementById('auth-business').value.trim();
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name, business } } });
    if(error){ status.textContent = error.message; return; }
    localStorage.setItem('financeTrackerProfile', JSON.stringify({ name, business }));
    if(data.user && data.session){
      await supabase.from('profiles').upsert({ id: data.user.id, name, business });
    }
    status.textContent = data.session ? '✅ ' + email : t('check_email');
    if(window.__renderProfile) window.__renderProfile(); if(onChange) onChange();
  });
  document.getElementById('auth-login-btn')?.addEventListener('click', async () => {
    const { email, password } = creds();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if(error) status.textContent = error.message;
  });
  logoutBtn?.addEventListener('click', async () => {
    await supabase.auth.signOut();
    await db.transactions.clear();
    localStorage.removeItem('financeTrackerProfile');
    localStorage.removeItem('financeTrackerOwner');
    localStorage.setItem('financeTrackerSeeded','1');
    if(window.__renderProfile) window.__renderProfile(); if(onChange) onChange();
  });
  document.getElementById('auth-forgot-btn')?.addEventListener('click', async () => {
    const email = document.getElementById('auth-email').value.trim();
    if(!email){ status.textContent = t('enter_email_first'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname });
    status.textContent = error ? error.message : t('reset_email_sent');
  });
  document.getElementById('auth-update-password-btn')?.addEventListener('click', async () => {
    const password = document.getElementById('auth-password').value;
    if(password.length < 6){ status.textContent = t('auth_password_hint'); return; }
    const { error } = await supabase.auth.updateUser({ password });
    status.textContent = error ? error.message : t('password_updated');
    if(!error) document.getElementById('auth-update-password-btn').classList.add('hidden');
  });
  render();
}
