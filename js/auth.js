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
      form.classList.add('hidden');
      logoutBtn.classList.remove('hidden');
    } else {
      status.textContent = t('account_hint');
      form.classList.remove('hidden');
      logoutBtn.classList.add('hidden');
    }
  };
  supabase.auth.getSession().then(async ({data}) => {
    currentUser = data.session?.user || null;
    render();
    if(currentUser){ await syncDown(); if(onChange) onChange(); }
  });
  supabase.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    render();
    if(currentUser){ await syncUp(); await syncDown(); if(onChange) onChange(); }
  });
  const creds = () => ({ email: document.getElementById('auth-email').value.trim(), password: document.getElementById('auth-password').value });
  document.getElementById('auth-signup-btn')?.addEventListener('click', async () => {
    const { email, password } = creds();
    if(!email || password.length < 6){ status.textContent = t('auth_password_hint'); return; }
    const { error } = await supabase.auth.signUp({ email, password });
    status.textContent = error ? error.message : t('check_email');
  });
  document.getElementById('auth-login-btn')?.addEventListener('click', async () => {
    const { email, password } = creds();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if(error) status.textContent = error.message;
  });
  logoutBtn?.addEventListener('click', async () => { await supabase.auth.signOut(); });
  render();
}
