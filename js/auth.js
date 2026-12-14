import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { t } from './i18n.js';
import { db } from './db.js';

const SUPABASE_URL = 'https://czyuisjtytjgpwuqmjmb.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_cqA4vm136YacVc1su2wQjQ_KkqxW30H';
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let currentUser = null;
export function getUser(){ return currentUser; }

async function syncDown(){
  if(!currentUser) return;
  const { data, error } = await supabase.from('transactions').select('*').eq('user_id', currentUser.id);
  if(error || !data || !data.length) return;
  const localCount = await db.transactions.count();
  const sample = localStorage.getItem('financeTrackerSample') === '1';
  if(localCount === 0 || sample){
    await db.transactions.clear();
    for(const tx of data){
      await db.transactions.add({ title: tx.title, amount: Number(tx.amount), type: tx.type, category: tx.category, context: tx.context, date: tx.date });
    }
    localStorage.removeItem('financeTrackerSample');
    localStorage.setItem('financeTrackerSeeded','1');
  }
}
async function syncUp(){
  if(!currentUser) return;
  const local = await db.transactions.toArray();
  if(!local.length) return;
  const { data: existing } = await supabase.from('transactions').select('id').eq('user_id', currentUser.id).limit(1);
  if(existing && existing.length) return; // cloud already has data, don't duplicate
  const rows = local.map(tx => ({ user_id: currentUser.id, title: tx.title, amount: tx.amount, type: tx.type, category: tx.category || 'Other', context: tx.context, date: String(tx.date).slice(0,10) }));
  await supabase.from('transactions').insert(rows);
}
export async function cloudSaveTransaction(tx){
  if(!currentUser) return;
  await supabase.from('transactions').insert({ user_id: currentUser.id, title: tx.title, amount: tx.amount, type: tx.type, category: tx.category || 'Other', context: tx.context, date: String(tx.date).slice(0,10) });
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
    if(currentUser){ await syncDown(); if(window.__renderProfile) window.__renderProfile(); if(onChange) onChange(); }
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
      await syncUp(); await syncDown(); if(window.__renderProfile) window.__renderProfile(); if(onChange) onChange();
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
  logoutBtn?.addEventListener('click', async () => { await supabase.auth.signOut(); });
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
