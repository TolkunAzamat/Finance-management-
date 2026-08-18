'use client';

import { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { addCategory, addTransaction, deleteCategory, deleteTransaction, signOut } from './actions';

type Category = { id: string; name: string; type: 'income' | 'expense'; color: string };
type Transaction = { id: string; category_id: string; amount: number; date: string; note: string };

const PALETTE = ['#c9a227', '#b8543f', '#7ea88a', '#6b8caf', '#a67dc9', '#c98f4a', '#4a9d95', '#c96b8f'];

function pad2(n: number) { return String(n).padStart(2, '0'); }
function toISO(d: Date) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; }
function fromISO(s: string) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function formatMoney(n: number) { return n.toLocaleString('ru-RU', { maximumFractionDigits: 0 }); }

function getRange(type: 'week' | 'month', offset: number) {
  const now = new Date();
  if (type === 'week') {
    const base = new Date(now);
    base.setDate(base.getDate() + offset * 7);
    const day = base.getDay();
    const start = new Date(base);
    start.setDate(base.getDate() + (day === 0 ? -6 : 1 - day));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: `${start.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} – ${end.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` };
  }
  const y = now.getFullYear();
  const m = now.getMonth() + offset;
  const start = new Date(y, m, 1);
  const end = new Date(y, m + 1, 0, 23, 59, 59, 999);
  const label = start.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
  return { start, end, label: label.charAt(0).toUpperCase() + label.slice(1) };
}

export default function DashboardClient({
  initialCategories,
  initialTransactions,
  userEmail,
}: {
  initialCategories: Category[];
  initialTransactions: Transaction[];
  userEmail: string;
}) {
  const [periodType, setPeriodType] = useState<'week' | 'month'>('week');
  const [offset, setOffset] = useState(0);
  const [donutView, setDonutView] = useState<'expense' | 'income'>('expense');
  const [catColor, setCatColor] = useState(PALETTE[0]);

  const categories = initialCategories;
  const transactions = initialTransactions;
  const catById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);

  const { start, end, label } = getRange(periodType, offset);
  const periodTx = useMemo(
    () => transactions.filter((t) => { const d = fromISO(t.date); return d >= start && d <= end; }),
    [transactions, start, end]
  );

  const totals = useMemo(() => {
    let income = 0, expense = 0;
    periodTx.forEach((t) => {
      const c = catById[t.category_id];
      if (!c) return;
      if (c.type === 'income') income += t.amount; else expense += t.amount;
    });
    return { income, expense, balance: income - expense };
  }, [periodTx, catById]);

  function breakdownFor(type: 'income' | 'expense') {
    const map: Record<string, number> = {};
    periodTx.forEach((t) => {
      const c = catById[t.category_id];
      if (!c || c.type !== type) return;
      map[c.id] = (map[c.id] || 0) + t.amount;
    });
    const total = Object.values(map).reduce((a, b) => a + b, 0);
    return Object.entries(map)
      .map(([id, amount]) => ({ id, name: catById[id].name, color: catById[id].color, amount, pct: total ? (amount / total) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount);
  }

  const activeBreakdown = donutView === 'expense' ? breakdownFor('expense') : breakdownFor('income');
  const expensePct = totals.income > 0 ? Math.min(100, (totals.expense / totals.income) * 100) : totals.expense > 0 ? 100 : 0;
  const savingsPct = totals.income > 0 ? ((totals.income - totals.expense) / totals.income) * 100 : null;

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: 24, fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 20, margin: 0 }}>Гроссбух</h1>
          <p style={{ fontSize: 12, color: '#888', margin: '2px 0 0' }}>{userEmail}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => { setPeriodType('week'); setOffset(0); }}>Неделя</button>
          <button onClick={() => { setPeriodType('month'); setOffset(0); }}>Месяц</button>
          <button onClick={() => setOffset((o) => o - 1)}>←</button>
          <span style={{ fontSize: 13, minWidth: 140, textAlign: 'center' }}>{label}</span>
          <button onClick={() => setOffset((o) => o + 1)}>→</button>
          <form action={signOut}><button type="submit">Выйти</button></form>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 12, color: '#888' }}>Доходы</div>
          <div style={{ fontSize: 22 }}>{formatMoney(totals.income)}</div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 12, color: '#888' }}>Расходы</div>
          <div style={{ fontSize: 22 }}>{formatMoney(totals.expense)}</div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
            {totals.income > 0 ? `${expensePct.toFixed(0)}% от доходов` : '—'}
          </div>
        </div>
        <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 14 }}>
          <div style={{ fontSize: 12, color: '#888' }}>Баланс</div>
          <div style={{ fontSize: 22 }}>{formatMoney(totals.balance)}</div>
          <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>
            {savingsPct !== null ? `Норма сбережений: ${savingsPct.toFixed(0)}%` : '—'}
          </div>
        </div>
      </div>

      <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 16, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
          <strong style={{ fontSize: 14 }}>Разбивка по категориям</strong>
          <div>
            <button onClick={() => setDonutView('expense')} style={{ fontWeight: donutView === 'expense' ? 700 : 400 }}>Расходы</button>{' '}
            <button onClick={() => setDonutView('income')} style={{ fontWeight: donutView === 'income' ? 700 : 400 }}>Доходы</button>
          </div>
        </div>
        {activeBreakdown.length === 0 ? (
          <p style={{ color: '#888', fontSize: 13 }}>Нет данных за этот период.</p>
        ) : (
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ width: 180, height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={activeBreakdown} dataKey="amount" nameKey="name" innerRadius="60%" outerRadius="95%" paddingAngle={2}>
                    {activeBreakdown.map((e) => <Cell key={e.id} fill={e.color} />)}
                  </Pie>
                  <Tooltip formatter={(v: any, n: any) => [formatMoney(Number(v)), n]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              {activeBreakdown.map((c) => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.color, display: 'inline-block' }} />
                  <span style={{ flex: 1 }}>{c.name}</span>
                  <span style={{ color: '#888', width: 40, textAlign: 'right' }}>{c.pct.toFixed(0)}%</span>
                  <span style={{ width: 80, textAlign: 'right' }}>{formatMoney(c.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 16, marginBottom: 16 }}>
        <strong style={{ fontSize: 14 }}>Категории</strong>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0' }}>
          {categories.map((c) => (
            <span key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 6, border: '1px solid #ddd', borderRadius: 20, padding: '4px 10px', fontSize: 12 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.color, display: 'inline-block' }} />
              {c.name}
              <button onClick={() => deleteCategory(c.id)} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>×</button>
            </span>
          ))}
        </div>
        <form action={addCategory} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input name="name" placeholder="Название" required />
          <select name="type" defaultValue="expense">
            <option value="expense">Расход</option>
            <option value="income">Доход</option>
          </select>
          <input type="hidden" name="color" value={catColor} />
          <div style={{ display: 'flex', gap: 4 }}>
            {PALETTE.map((p) => (
              <span
                key={p}
                onClick={() => setCatColor(p)}
                style={{ width: 16, height: 16, borderRadius: '50%', background: p, cursor: 'pointer', border: catColor === p ? '2px solid #333' : '2px solid transparent' }}
              />
            ))}
          </div>
          <button type="submit">Добавить</button>
        </form>
      </div>

      <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 16, marginBottom: 16 }}>
        <strong style={{ fontSize: 14 }}>Новая операция</strong>
        {categories.length === 0 ? (
          <p style={{ color: '#888', fontSize: 13 }}>Сначала добавьте категорию.</p>
        ) : (
          <form action={addTransaction} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
            <select name="category_id" required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.type === 'income' ? 'доход' : 'расход'})</option>)}
            </select>
            <input name="amount" type="number" min="0" step="0.01" placeholder="Сумма" required />
            <input name="date" type="date" defaultValue={toISO(new Date())} required />
            <input name="note" placeholder="Заметка" />
            <button type="submit">Добавить</button>
          </form>
        )}
      </div>

      <div style={{ border: '1px solid #ddd', borderRadius: 10, padding: 16 }}>
        <strong style={{ fontSize: 14 }}>Операции за период ({periodTx.length})</strong>
        <div style={{ marginTop: 10 }}>
          {periodTx.length === 0 && <p style={{ color: '#888', fontSize: 13 }}>Пока пусто.</p>}
          {periodTx.map((t) => {
            const c = catById[t.category_id];
            if (!c) return null;
            return (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid #eee', fontSize: 13 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: c.color, display: 'inline-block' }} />
                <span style={{ color: '#888', width: 90 }}>{fromISO(t.date).toLocaleDateString('ru-RU')}</span>
                <span style={{ minWidth: 100 }}>{c.name}</span>
                <span style={{ flex: 1, color: '#888' }}>{t.note}</span>
                <span style={{ color: c.type === 'income' ? '#3a8a5c' : '#b8543f' }}>
                  {c.type === 'income' ? '+' : '−'}{formatMoney(t.amount)}
                </span>
                <button onClick={() => deleteTransaction(t.id)} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>×</button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
