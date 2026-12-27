import React, { useMemo, useRef, useState } from 'react';
import { Upload, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { parseBulkInterns } from '../lib/defaults';
import { InternRecord } from '../types';

interface BulkAddModalProps {
  open: boolean;
  existingInterns: InternRecord[];
  onClose: () => void;
  onImport: (entries: Array<{ name: string; email: string }>) => Promise<void>;
}

export const BulkAddModal: React.FC<BulkAddModalProps> = ({
  open,
  existingInterns,
  onClose,
  onImport,
}) => {
  const [rawText, setRawText] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingEmails = useMemo(
    () => new Set(existingInterns.map((i) => i.email.toLowerCase())),
    [existingInterns]
  );

  const parsed = useMemo(
    () => (rawText.trim() ? parseBulkInterns(rawText, existingEmails) : []),
    [rawText, existingEmails]
  );

  const importable = useMemo(
    () => parsed.filter((p) => p.valid && !p.duplicate),
    [parsed]
  );

  const invalidCount = useMemo(
    () => parsed.filter((p) => !p.valid).length,
    [parsed]
  );

  const duplicateCount = useMemo(
    () => parsed.filter((p) => p.valid && p.duplicate).length,
    [parsed]
  );

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = reader.result;
      if (typeof content === 'string') {
        setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${content}` : content));
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImport = async () => {
    if (importable.length === 0) return;
    setIsImporting(true);
    try {
      await onImport(importable.map((item) => ({ name: item.name, email: item.email })));
      setRawText('');
      onClose();
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-add-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E8F0]">
          <div>
            <h2 id="bulk-add-title" className="text-[17px] font-semibold text-[#0F172A]">
              Bulk Add Interns
            </h2>
            <p className="text-[13px] text-[#64748B] mt-0.5">
              Paste one intern per line using Name and Email, or upload a CSV file.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#64748B] hover:text-[#0F172A] p-1 rounded cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="bulk-textarea" className="text-[13px] font-medium text-[#334155]">
              Supported formats: <span className="font-mono text-[12px] text-[#64748B]">Name, email@domain.com</span> or <span className="font-mono text-[12px] text-[#64748B]">Name &lt;email&gt;</span>
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12.5px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV
            </button>
          </div>

          <textarea
            id="bulk-textarea"
            rows={6}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={'Aarav Sharma, aarav.sharma@university.edu\nPriya Nair <priya.nair@university.edu>\nRohan Verma\trohan.verma@university.edu'}
            className="w-full px-3.5 py-2.5 text-[13px] font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/15 resize-y"
          />

          {parsed.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
                <span className="font-medium text-[#15803D] tabular-nums">
                  {importable.length} ready to import
                </span>
                {duplicateCount > 0 && (
                  <>
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    <span className="text-[#B45309] tabular-nums">{duplicateCount} duplicate skipped</span>
                  </>
                )}
                {invalidCount > 0 && (
                  <>
                    <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                    <span className="text-[#B91C1C] tabular-nums">{invalidCount} invalid</span>
                  </>
                )}
              </div>

              <div className="border border-[#E2E8F0] rounded-md overflow-hidden max-h-[220px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] sticky top-0">
                    <tr className="text-[#475569] font-medium">
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3 text-right">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {parsed.map((item, idx) => (
                      <tr key={idx} className={!item.valid || item.duplicate ? 'bg-[#FEF2F2]/40' : 'bg-white'}>
                        <td className="py-2 px-3 font-medium text-[#0F172A] truncate max-w-[180px]">
                          {item.name}
                        </td>
                        <td className="py-2 px-3 text-[#475569] font-mono text-[12px] truncate max-w-[230px]">
                          {item.email}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {item.valid && !item.duplicate ? (
                            <span className="inline-flex items-center gap-1 text-[#15803D] text-[12px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Ready
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 text-[12px] ${
                                item.duplicate ? 'text-[#B45309]' : 'text-[#B91C1C]'
                              }`}
                            >
                              <AlertCircle className="w-3.5 h-3.5" />
                              {item.reason}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0]">
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            className="px-4 py-2 text-[13px] font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={importable.length === 0 || isImporting}
            className="px-4 py-2 text-[13px] font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isImporting
              ? 'Importing…'
              : importable.length > 0
              ? `Import ${importable.length} Intern${importable.length === 1 ? '' : 's'}`
              : 'Import Interns'}
          </button>
        </div>
      </div>
    </div>
  );
};
