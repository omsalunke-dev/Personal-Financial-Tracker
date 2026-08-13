import { useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, Sparkles, X } from 'lucide-react';
import {
  api,
  formatDate,
  formatMoney,
  type Category,
  type Transaction,
} from '../api';

const emptyForm = {
  date: new Date().toISOString().slice(0, 10),
  description: '',
  amount: '',
  transaction_type: 'expense' as 'expense' | 'income',
  category_id: '',
  merchant: '',
  notes: '',
  auto_categorize: true,
};

export function TransactionsPage() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState('');

  async function load() {
    const [tx, cats] = await Promise.all([
      api.transactions.list({
        page,
        page_size: 25,
        search: search || undefined,
        transaction_type: typeFilter || undefined,
      }),
      api.categories.list(),
    ]);
    setItems(tx.items);
    setTotal(tx.total);
    setCategories(cats);
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [page, typeFilter]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setSuggestion('');
    setShowForm(true);
  }

  function openEdit(tx: Transaction) {
    setEditing(tx);
    setForm({
      date: tx.date,
      description: tx.description,
      amount: String(tx.amount),
      transaction_type: tx.transaction_type,
      category_id: tx.category_id ? String(tx.category_id) : '',
      merchant: tx.merchant ?? '',
      notes: tx.notes ?? '',
      auto_categorize: false,
    });
    setSuggestion('');
    setShowForm(true);
  }

  async function suggestCategory() {
    if (!form.description.trim()) return;
    try {
      const pred = await api.ml.predict(form.description, form.merchant || undefined);
      if (pred.category_id) {
        setForm((f) => ({ ...f, category_id: String(pred.category_id) }));
        setSuggestion(
          `Suggested: ${pred.category_name} (${pred.method}, ${(pred.confidence * 100).toFixed(0)}%)`,
        );
      } else {
        setSuggestion('No confident suggestion yet — label a few transactions to train the model.');
      }
    } catch (e) {
      setSuggestion(e instanceof Error ? e.message : 'Predict failed');
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        date: form.date,
        description: form.description,
        amount: Number(form.amount),
        transaction_type: form.transaction_type,
        category_id: form.category_id ? Number(form.category_id) : null,
        merchant: form.merchant || null,
        notes: form.notes || null,
        auto_categorize: !editing && form.auto_categorize,
      };
      if (editing) {
        await api.transactions.update(editing.id, payload);
      } else {
        await api.transactions.create(payload);
      }
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!confirm('Delete this transaction?')) return;
    await api.transactions.remove(id);
    await load();
  }

  const pages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl">Transactions</h1>
          <p className="text-slate mt-1">{total} total</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-pine text-white px-4 py-2.5 text-sm font-medium hover:bg-pine-deep"
        >
          <Plus size={16} /> Add transaction
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          placeholder="Search description…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (setPage(1), load())}
          className="rounded-xl border border-mist bg-white px-3 py-2 text-sm min-w-[200px]"
        />
        <select
          value={typeFilter}
          onChange={(e) => {
            setPage(1);
            setTypeFilter(e.target.value);
          }}
          className="rounded-xl border border-mist bg-white px-3 py-2 text-sm"
        >
          <option value="">All types</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setPage(1);
            load();
          }}
          className="rounded-xl border border-mist bg-white px-3 py-2 text-sm hover:bg-mist"
        >
          Search
        </button>
      </div>

      {error && <p className="text-coral text-sm">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-mist bg-white/80">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate border-b border-mist">
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Description</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium text-right">Amount</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate">
                  No transactions yet.
                </td>
              </tr>
            ) : (
              items.map((tx) => (
                <tr key={tx.id} className="border-b border-mist/70 hover:bg-fog/60">
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(tx.date)}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{tx.description}</div>
                    <div className="text-xs text-slate flex gap-2 mt-0.5">
                      <span className="capitalize">{tx.transaction_type}</span>
                      {tx.auto_categorized && (
                        <span className="text-leaf inline-flex items-center gap-0.5">
                          <Sparkles size={10} /> auto
                        </span>
                      )}
                      {tx.source === 'csv' && <span>csv</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {tx.category ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ background: tx.category.color }}
                        />
                        {tx.category.name}
                      </span>
                    ) : (
                      <span className="text-slate">—</span>
                    )}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-medium whitespace-nowrap ${
                      tx.transaction_type === 'income' ? 'text-leaf' : 'text-ink'
                    }`}
                  >
                    {tx.transaction_type === 'income' ? '+' : '-'}
                    {formatMoney(tx.amount)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(tx)}
                      className="p-1.5 rounded-lg hover:bg-mist text-slate"
                      aria-label="Edit"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(tx.id)}
                      className="p-1.5 rounded-lg hover:bg-mist text-coral"
                      aria-label="Delete"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="flex items-center gap-3 justify-center text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded-lg border border-mist disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-slate">
            Page {page} / {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-lg border border-mist disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <form
            onSubmit={onSubmit}
            className="w-full max-w-lg rounded-2xl bg-white border border-mist p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">
                {editing ? 'Edit transaction' : 'Add transaction'}
              </h2>
              <button type="button" onClick={() => setShowForm(false)} className="p-1.5 hover:bg-mist rounded-lg">
                <X size={18} />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="text-slate">Date</span>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full rounded-xl border border-mist px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-slate">Type</span>
                <select
                  value={form.transaction_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      transaction_type: e.target.value as 'expense' | 'income',
                    })
                  }
                  className="w-full rounded-xl border border-mist px-3 py-2"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-sm">
              <span className="text-slate">Description</span>
              <input
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-mist px-3 py-2"
              />
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span className="text-slate">Amount</span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full rounded-xl border border-mist px-3 py-2"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-slate">Merchant</span>
                <input
                  value={form.merchant}
                  onChange={(e) => setForm({ ...form, merchant: e.target.value })}
                  className="w-full rounded-xl border border-mist px-3 py-2"
                />
              </label>
            </div>

            <div className="space-y-2">
              <label className="block space-y-1 text-sm">
                <span className="text-slate">Category</span>
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="w-full rounded-xl border border-mist px-3 py-2"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={suggestCategory}
                className="inline-flex items-center gap-1.5 text-sm text-pine font-medium hover:underline"
              >
                <Sparkles size={14} /> Suggest with ML / rules
              </button>
              {suggestion && <p className="text-xs text-slate">{suggestion}</p>}
            </div>

            {!editing && (
              <label className="flex items-center gap-2 text-sm text-slate">
                <input
                  type="checkbox"
                  checked={form.auto_categorize}
                  onChange={(e) => setForm({ ...form, auto_categorize: e.target.checked })}
                />
                Auto-categorize if no category selected
              </label>
            )}

            <label className="block space-y-1 text-sm">
              <span className="text-slate">Notes</span>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
                className="w-full rounded-xl border border-mist px-3 py-2"
              />
            </label>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-xl border border-mist py-2.5 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-xl bg-pine text-white py-2.5 text-sm font-medium disabled:opacity-60"
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
