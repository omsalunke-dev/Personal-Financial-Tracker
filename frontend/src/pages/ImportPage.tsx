import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import { Upload, FileSpreadsheet, FolderOpen, X } from 'lucide-react';
import { api } from '../api';

function isCsvFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith('.csv') || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
}

export function ImportPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [auto, setAuto] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<{
    imported: number;
    skipped: number;
    auto_categorized: number;
    errors: string[];
  } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function pickFile(next: File | null) {
    setError('');
    setResult(null);
    if (!next) {
      setFile(null);
      return;
    }
    if (!isCsvFile(next)) {
      setError('Please choose a .csv file');
      setFile(null);
      return;
    }
    setFile(next);
  }

  function onBrowseClick() {
    inputRef.current?.click();
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    pickFile(e.target.files?.[0] ?? null);
    // Allow selecting the same file again later
    e.target.value = '';
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(true);
  }

  function onDragLeave(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0] ?? null;
    pickFile(dropped);
  }

  async function onUpload() {
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const res = await api.importCsv(file, auto);
      setResult(res);
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">Import CSV</h1>
        <p className="text-slate mt-1">
          Upload a bank export from your computer — Chase or any Date / Description / Amount CSV
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv,application/vnd.ms-excel"
        className="sr-only"
        onChange={onInputChange}
      />

      <div
        role="button"
        tabIndex={0}
        onClick={onBrowseClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onBrowseClick();
          }
        }}
        onDragOver={onDragOver}
        onDragEnter={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`rounded-2xl border-2 border-dashed p-8 text-center space-y-4 cursor-pointer transition-colors ${
          dragging
            ? 'border-pine bg-pine/10'
            : 'border-leaf/40 bg-white/80 hover:border-pine hover:bg-pine/5'
        }`}
      >
        <div className="mx-auto w-14 h-14 rounded-2xl bg-pine/10 text-pine grid place-items-center pointer-events-none">
          <FileSpreadsheet size={28} />
        </div>
        <div className="pointer-events-none">
          <p className="font-medium">
            {dragging ? 'Drop your CSV here' : 'Drag & drop a CSV, or click to browse'}
          </p>
          <p className="text-sm text-slate mt-1">
            Choose a file from your computer (.csv)
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onBrowseClick();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-mist bg-white px-4 py-2.5 text-sm font-medium text-ink hover:bg-fog"
        >
          <FolderOpen size={16} />
          Browse files
        </button>

        {file && (
          <div
            className="inline-flex items-center gap-2 rounded-xl bg-fog px-3 py-2 text-sm text-pine font-medium"
            onClick={(e) => e.stopPropagation()}
          >
            <FileSpreadsheet size={16} />
            <span className="max-w-[240px] truncate">{file.name}</span>
            <span className="text-slate font-normal">
              ({(file.size / 1024).toFixed(1)} KB)
            </span>
            <button
              type="button"
              aria-label="Remove file"
              className="p-1 rounded-lg hover:bg-mist text-slate"
              onClick={() => pickFile(null)}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm text-slate">
        <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
        Auto-categorize on import (rules + ML)
      </label>

      <button
        type="button"
        disabled={!file || busy}
        onClick={onUpload}
        className="inline-flex items-center gap-2 rounded-xl bg-pine text-white px-5 py-2.5 text-sm font-medium disabled:opacity-50 hover:bg-pine-deep"
      >
        <Upload size={16} />
        {busy ? 'Importing…' : 'Import'}
      </button>

      {error && (
        <div className="rounded-xl bg-coral/10 text-coral px-4 py-3 text-sm">{error}</div>
      )}

      {result && (
        <div className="rounded-2xl border border-mist bg-white/80 p-5 space-y-2">
          <h2 className="font-display text-xl">Import complete</h2>
          <ul className="text-sm space-y-1 text-slate">
            <li>
              Imported: <strong className="text-ink">{result.imported}</strong>
            </li>
            <li>
              Skipped duplicates: <strong className="text-ink">{result.skipped}</strong>
            </li>
            <li>
              Auto-categorized:{' '}
              <strong className="text-ink">{result.auto_categorized}</strong>
            </li>
          </ul>
          {result.errors.length > 0 && (
            <ul className="text-xs text-amber mt-2">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="rounded-2xl border border-mist bg-white/60 p-5 text-sm text-slate space-y-2">
        <p className="font-medium text-ink">Expected CSV shape</p>
        <pre className="bg-fog rounded-xl p-3 overflow-x-auto text-xs">{`Date,Description,Amount
01/15/2026,STARBUCKS STORE 12345,-5.45
01/16/2026,DIRECT DEPOSIT PAYROLL,3200.00
01/17/2026,NETFLIX.COM,-15.99`}</pre>
        <p>
          Negative amounts (Chase style) are treated as expenses; positive as income. Separate
          Debit/Credit columns also work.
        </p>
      </div>
    </div>
  );
}
