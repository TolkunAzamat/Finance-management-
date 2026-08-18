'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

// Every insert below relies on the RLS policies in supabase/schema.sql:
// user_id is set explicitly from the authenticated session, and Postgres
// itself refuses any row where user_id doesn't match auth.uid().

export async function addCategory(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Не авторизован');

  const name = String(formData.get('name') || '').trim();
  const type = String(formData.get('type') || 'expense');
  const color = String(formData.get('color') || '#c9a227');
  if (!name) return;

  await supabase.from('categories').insert({ user_id: user.id, name, type, color });
  revalidatePath('/dashboard');
}

export async function deleteCategory(id: string) {
  const supabase = await createClient();
  await supabase.from('categories').delete().eq('id', id);
  revalidatePath('/dashboard');
}

export async function addTransaction(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Не авторизован');

  const category_id = String(formData.get('category_id') || '');
  const amount = parseFloat(String(formData.get('amount') || '0'));
  const date = String(formData.get('date') || '');
  const note = String(formData.get('note') || '').trim();
  if (!category_id || !amount || amount <= 0 || !date) return;

  await supabase.from('transactions').insert({ user_id: user.id, category_id, amount, date, note });
  revalidatePath('/dashboard');
}

export async function deleteTransaction(id: string) {
  const supabase = await createClient();
  await supabase.from('transactions').delete().eq('id', id);
  revalidatePath('/dashboard');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/');
}
