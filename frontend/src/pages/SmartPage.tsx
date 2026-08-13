import { useState } from 'react';
import { Brain, Sparkles, Wand2 } from 'lucide-react';
import { api } from '../api';

export function SmartPage() {
  const [desc, setDesc] = useState('STARBUCKS STORE 18472');
  const [merchant, setMerchant] = useState('');
  const [prediction, setPrediction] = useState<{
    category_name: string | null;
    confidence: number;
    method: string;
  } | null>(null);
  const [trainResult, setTrainResult] = useState<{
    status: string;
    samples: number;
    accuracy: number | null;
    message: string;
  } | null>(null);
  const [bulk, setBulk] = useState<{ updated: number; remaining: number } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  async function predict() {
    setBusy('predict');
    setError('');
    try {
      const res = await api.ml.predict(desc, merchant || undefined);
      setPrediction(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy('');
    }
  }

  async function train() {
    setBusy('train');
    setError('');
    try {
      setTrainResult(await api.ml.train());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy('');
    }
  }

  async function autoAll() {
    setBusy('bulk');
    setError('');
    try {
      setBulk(await api.ml.autoCategorizeUncategorized());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">Auto-categorization</h1>
        <p className="text-slate mt-1">
          Keyword rules first, then your own TF-IDF + Logistic Regression classifier
        </p>
      </div>

      <section className="rounded-2xl border border-mist bg-white/80 p-6 space-y-4">
        <div className="flex items-center gap-2 text-pine">
          <Sparkles size={20} />
          <h2 className="font-display text-xl">Try a prediction</h2>
        </div>
        <label className="block space-y-1 text-sm">
          <span className="text-slate">Transaction description</span>
          <input
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            className="w-full rounded-xl border border-mist px-3 py-2"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-slate">Merchant (optional)</span>
          <input
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            className="w-full rounded-xl border border-mist px-3 py-2"
          />
        </label>
        <button
          type="button"
          onClick={predict}
          disabled={busy === 'predict'}
          className="rounded-xl bg-pine text-white px-4 py-2.5 text-sm font-medium disabled:opacity-60"
        >
          {busy === 'predict' ? 'Predicting…' : 'Predict category'}
        </button>
        {prediction && (
          <div className="rounded-xl bg-fog px-4 py-3 text-sm">
            {prediction.category_name ? (
              <>
                <p>
                  Category: <strong>{prediction.category_name}</strong>
                </p>
                <p className="text-slate mt-1">
                  Method: {prediction.method} · Confidence:{' '}
                  {(prediction.confidence * 100).toFixed(0)}%
                </p>
              </>
            ) : (
              <p className="text-slate">No match — label more transactions, then retrain.</p>
            )}
          </div>
        )}
      </section>

      <div className="grid sm:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-mist bg-white/80 p-6 space-y-3">
          <div className="flex items-center gap-2 text-pine">
            <Brain size={20} />
            <h2 className="font-display text-xl">Train model</h2>
          </div>
          <p className="text-sm text-slate">
            Fits TF-IDF + Logistic Regression on your labeled transactions. Retrains automatically
            when you categorize imports or edits.
          </p>
          <button
            type="button"
            onClick={train}
            disabled={busy === 'train'}
            className="rounded-xl border border-pine text-pine px-4 py-2.5 text-sm font-medium hover:bg-pine/5 disabled:opacity-60"
          >
            {busy === 'train' ? 'Training…' : 'Train now'}
          </button>
          {trainResult && (
            <p className="text-sm text-slate">
              {trainResult.message}
              {trainResult.accuracy != null && (
                <> · CV accuracy {(trainResult.accuracy * 100).toFixed(0)}%</>
              )}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-mist bg-white/80 p-6 space-y-3">
          <div className="flex items-center gap-2 text-pine">
            <Wand2 size={20} />
            <h2 className="font-display text-xl">Bulk apply</h2>
          </div>
          <p className="text-sm text-slate">
            Run rules + ML across every uncategorized transaction in your ledger.
          </p>
          <button
            type="button"
            onClick={autoAll}
            disabled={busy === 'bulk'}
            className="rounded-xl border border-pine text-pine px-4 py-2.5 text-sm font-medium hover:bg-pine/5 disabled:opacity-60"
          >
            {busy === 'bulk' ? 'Working…' : 'Categorize uncategorized'}
          </button>
          {bulk && (
            <p className="text-sm text-slate">
              Updated {bulk.updated}, still uncategorized {bulk.remaining}
            </p>
          )}
        </section>
      </div>

      {error && <p className="text-coral text-sm">{error}</p>}

      <section className="rounded-2xl border border-mist bg-fog/80 p-5 text-sm text-slate space-y-2">
        <p className="font-medium text-ink">How it works (interview-friendly)</p>
        <ol className="list-decimal pl-5 space-y-1">
          <li>Rule engine matches merchant keywords (Starbucks → Dining, Netflix → Subscriptions).</li>
          <li>
            If no rule hits, a per-user scikit-learn pipeline (TfidfVectorizer + LogisticRegression)
            predicts from your labeled history.
          </li>
          <li>Correcting a category retrains the model so it improves with use.</li>
        </ol>
      </section>
    </div>
  );
}
