import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api, type Category } from '../api';

export function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#2d8a66');
  const [isIncome, setIsIncome] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setCategories(await api.categories.list());
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.categories.create({ name, color, is_income: isIncome });
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    }
  }

  async function remove(cat: Category) {
    if (cat.is_predefined) return;
    if (!confirm(`Delete category "${cat.name}"?`)) return;
    await api.categories.remove(cat.id);
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">Categories</h1>
        <p className="text-slate mt-1">Predefined defaults plus your custom ones</p>
      </div>

      <form
        onSubmit={onCreate}
        className="rounded-2xl border border-mist bg-white/80 p-5 flex flex-wrap gap-3 items-end"
      >
        <label className="space-y-1 text-sm flex-1 min-w-[160px]">
          <span className="text-slate">Name</span>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-mist px-3 py-2"
            placeholder="e.g. Pets"
          />
        </label>
        <label className="space-y-1 text-sm">
          <span className="text-slate">Color</span>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-14 h-10 rounded-lg border border-mist p-1 bg-white"
          />
        </label>
        <label className="flex items-center gap-2 text-sm pb-2">
          <input type="checkbox" checked={isIncome} onChange={(e) => setIsIncome(e.target.checked)} />
          Income
        </label>
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-pine text-white px-4 py-2.5 text-sm font-medium"
        >
          <Plus size={16} /> Add
        </button>
      </form>

      {error && <p className="text-coral text-sm">{error}</p>}

      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {categories.map((c) => (
          <li
            key={c.id}
            className="rounded-2xl border border-mist bg-white/80 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-4 h-4 rounded-full shrink-0" style={{ background: c.color }} />
              <div className="min-w-0">
                <p className="font-medium truncate">{c.name}</p>
                <p className="text-xs text-slate">
                  {c.is_predefined ? 'Predefined' : 'Custom'}
                  {c.is_income ? ' · Income' : ''}
                </p>
              </div>
            </div>
            {!c.is_predefined && (
              <button
                type="button"
                onClick={() => remove(c)}
                className="p-2 rounded-lg text-coral hover:bg-mist"
                aria-label="Delete"
              >
                <Trash2 size={15} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
