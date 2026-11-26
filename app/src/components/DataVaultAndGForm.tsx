import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileCheck2,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  CompanyRole,
  GFormQuestion,
  GFormTemplate,
  StudentProfile,
} from '../types/placement';

interface DataVaultAndGFormProps {
  student: StudentProfile;
  roles: CompanyRole[];
  initialFormId?: string | null;
  onUpdateVault: (updated: StudentProfile) => void;
  onSubmitGForm: (formId: string, roleId: string) => void;
}

export function extractVaultValue(
  student: StudentProfile,
  key: NonNullable<GFormQuestion['vaultKey']>
): string {
  switch (key) {
    case 'cgpa':
      return student.cgpa.toFixed(2);
    case 'skills':
      return student.skills.join(', ');
    default:
      return String(student[key] ?? '');
  }
}

export const DataVaultAndGForm: React.FC<DataVaultAndGFormProps> = ({
  student,
  roles,
  initialFormId,
  onUpdateVault,
  onSubmitGForm,
}) => {
  const allForms: GFormTemplate[] = roles.flatMap((r) => r.gforms);
  const [selectedFormId, setSelectedFormId] = useState<string>(
    initialFormId ?? allForms[0]?.id ?? ''
  );
  const [draftStudent, setDraftStudent] = useState<StudentProfile>(student);
  const [vaultSavedToast, setVaultSavedToast] = useState(false);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [autoFilledCount, setAutoFilledCount] = useState<number>(0);
  const [submittedFormIds, setSubmittedFormIds] = useState<string[]>([]);

  useEffect(() => {
    setDraftStudent(student);
    setAnswers({});
    setAutoFilledCount(0);
  }, [student]);

  useEffect(() => {
    if (initialFormId) {
      setSelectedFormId(initialFormId);
      setAnswers({});
      setAutoFilledCount(0);
    }
  }, [initialFormId]);

  const activeForm = allForms.find((f) => f.id === selectedFormId) ?? allForms[0];

  const handleSaveVault = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateVault(draftStudent);
    setVaultSavedToast(true);
    setTimeout(() => setVaultSavedToast(false), 2200);
  };

  const handleOneClickAutoFill = () => {
    if (!activeForm) return;
    const nextAnswers: Record<string, string> = { ...answers };
    let filled = 0;
    for (const q of activeForm.questions) {
      if (q.vaultKey) {
        nextAnswers[q.id] = extractVaultValue(draftStudent, q.vaultKey);
        filled += 1;
      }
    }
    setAnswers(nextAnswers);
    setAutoFilledCount(filled);
  };

  const handleSubmitActiveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForm) return;
    setSubmittedFormIds((prev) => Array.from(new Set([...prev, activeForm.id])));
    onSubmitGForm(activeForm.id, activeForm.roleId);
  };

  const redundantCount = activeForm
    ? activeForm.questions.filter((q) => Boolean(q.vaultKey)).length
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 5 Cols: Centralized Student Data Vault */}
      <section className="lg:col-span-5 rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-100">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-zinc-500" />
              Verified Data Vault
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Edit once — powers 1-click Auto-Fill across company forms.
            </p>
          </div>
          {vaultSavedToast && (
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              Saved
            </span>
          )}
        </div>

        <form onSubmit={handleSaveVault} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Roll Number</span>
              <input
                value={draftStudent.rollNumber}
                onChange={(e) =>
                  setDraftStudent({ ...draftStudent, rollNumber: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">CGPA</span>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                value={draftStudent.cgpa}
                onChange={(e) =>
                  setDraftStudent({
                    ...draftStudent,
                    cgpa: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Official Smail</span>
              <input
                value={draftStudent.smail}
                onChange={(e) => setDraftStudent({ ...draftStudent, smail: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Personal Gmail</span>
              <input
                value={draftStudent.gmail}
                onChange={(e) => setDraftStudent({ ...draftStudent, gmail: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900 font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">10th %</span>
              <input
                value={draftStudent.tenthPct}
                onChange={(e) =>
                  setDraftStudent({ ...draftStudent, tenthPct: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">12th %</span>
              <input
                value={draftStudent.twelfthPct}
                onChange={(e) =>
                  setDraftStudent({ ...draftStudent, twelfthPct: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">JEE Adv Rank</span>
              <input
                value={draftStudent.jeeAdvRank}
                onChange={(e) =>
                  setDraftStudent({ ...draftStudent, jeeAdvRank: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-slate-700">Skills (comma-separated)</span>
            <input
              value={draftStudent.skills.join(', ')}
              onChange={(e) =>
                setDraftStudent({
                  ...draftStudent,
                  skills: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-slate-700">Internships Summary</span>
            <textarea
              rows={2}
              value={draftStudent.internships}
              onChange={(e) =>
                setDraftStudent({ ...draftStudent, internships: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-slate-700">Verified Portal Resume URL</span>
            <input
              value={draftStudent.resumeUrl}
              onChange={(e) =>
                setDraftStudent({ ...draftStudent, resumeUrl: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Vault Changes (Updates Eligibility Live)
          </button>
        </form>
      </section>

      {/* Right 7 Cols: Interactive GForm Auto-Fill Simulator */}
      <section className="lg:col-span-7 rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-zinc-500" />
              GForm Auto-Fill
            </h2>
            <p className="text-xs text-zinc-500">
              Eliminates re-typing repeated academic &amp; internship fields.
            </p>
          </div>
          <select
            value={activeForm?.id ?? ''}
            onChange={(e) => {
              setSelectedFormId(e.target.value);
              setAnswers({});
              setAutoFilledCount(0);
            }}
            className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 max-w-xs"
          >
            {allForms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.formTitle}
              </option>
            ))}
          </select>
        </div>

        {activeForm && (
          <form onSubmit={handleSubmitActiveForm} className="space-y-4">
            {/* Form Header + 1-Click Auto-Fill CTA */}
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-900">{activeForm.formTitle}</div>
                <div className="text-xs text-zinc-500 mt-0.5">
                  Due {activeForm.dueLabel} · {redundantCount} of {activeForm.questions.length} fields auto-fillable
                </div>
              </div>
              <button
                type="button"
                onClick={handleOneClickAutoFill}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3.5 py-2 transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                1-Click Auto-Fill
              </button>
            </div>

            {autoFilledCount > 0 && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Auto-filled {autoFilledCount} repeated fields · {activeForm.questions.length - autoFilledCount} custom question(s) left.
              </div>
            )}

            <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
              {activeForm.questions.map((q) => {
                const isVaultMapped = Boolean(q.vaultKey);
                const val = answers[q.id] ?? '';
                return (
                  <div
                    key={q.id}
                    className="rounded-lg border border-zinc-200 bg-white p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-medium text-zinc-800">
                        {q.label} {q.required && <span className="text-rose-500">*</span>}
                      </label>
                      <span className="text-[10px] font-medium text-zinc-400">
                        {isVaultMapped ? 'Vault' : 'Custom'}
                      </span>
                    </div>
                    <input
                      required={q.required}
                      value={val}
                      placeholder={q.placeholder ?? (isVaultMapped ? 'Click 1-Click Auto-Fill above...' : 'Enter response...')}
                      onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                      className="w-full rounded-md border border-zinc-200 bg-zinc-50/50 px-2.5 py-1.5 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
              {submittedFormIds.includes(activeForm.id) ? (
                <span className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Submitted &amp; cleared from Timeline
                </span>
              ) : (
                <span className="text-xs text-zinc-500">
                  Submitting logs receipt &amp; completes this task.
                </span>
              )}
              <button
                type="submit"
                className="rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-4 py-2 transition"
              >
                Submit Form
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
