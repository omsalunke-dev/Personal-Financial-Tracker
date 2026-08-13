import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, formatMoney, type DashboardSummary } from '../api';

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [months, setMonths] = useState(6);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .dashboard(months)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [months]);

  if (loading && !data) {
    return <p className="text-slate">Loading dashboard…</p>;
  }
  if (error && !data) {
    return <p className="text-coral">{error}</p>;
  }
  if (!data) return null;

  const pieData = data.spend_by_category.map((c) => ({
    name: c.category_name,
    value: c.total,
    color: c.color,
  }));

  return (
    <div className="space-y-8 animate-[fadeIn_0.4s_ease]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-ink">Dashboard</h1>
          <p className="text-slate mt-1">Income, spend, and category breakdown</p>
        </div>
        <select
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
          className="rounded-xl border border-mist bg-white px-3 py-2 text-sm"
        >
          <option value={3}>Last 3 months</option>
          <option value={6}>Last 6 months</option>
          <option value={12}>Last 12 months</option>
        </select>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { label: 'Income', value: data.total_income, tone: 'text-leaf' },
          { label: 'Expenses', value: data.total_expense, tone: 'text-coral' },
          { label: 'Net', value: data.net, tone: data.net >= 0 ? 'text-pine' : 'text-coral' },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-mist bg-white/80 px-5 py-4 transition-transform hover:-translate-y-0.5"
          >
            <p className="text-sm text-slate">{s.label}</p>
            <p className={`font-display text-2xl mt-1 ${s.tone}`}>{formatMoney(s.value)}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-mist bg-white/80 p-5">
          <h2 className="font-display text-xl mb-4">Spend by category</h2>
          {pieData.length === 0 ? (
            <p className="text-slate text-sm py-16 text-center">
              No expenses yet — add transactions or import a CSV.
            </p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatMoney(Number(v))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-mist bg-white/80 p-5">
          <h2 className="font-display text-xl mb-4">Category totals</h2>
          {pieData.length === 0 ? (
            <p className="text-slate text-sm py-16 text-center">Nothing to chart yet.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pieData} margin={{ left: 8, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4ece7" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-25} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatMoney(Number(v))} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-mist bg-white/80 p-5">
        <h2 className="font-display text-xl mb-4">Income vs expense trend</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.income_vs_expense}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e4ece7" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => formatMoney(Number(v))} />
              <Legend />
              <Line type="monotone" dataKey="income" stroke="#2d8a66" strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="expense" stroke="#c45c4a" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-slate mt-2">{data.transaction_count} transactions in range</p>
      </section>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
