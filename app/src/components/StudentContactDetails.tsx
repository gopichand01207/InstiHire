import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Save, User } from 'lucide-react';
import { getEffectiveNotificationPrefs } from '../engine/notifications';
import { NotificationChannel, StudentProfile } from '../types/placement';

interface StudentContactDetailsProps {
  student: StudentProfile;
  onSaveProfile: (updated: StudentProfile) => void;
}

export const StudentContactDetails: React.FC<StudentContactDetailsProps> = ({
  student,
  onSaveProfile,
}) => {
  const [draft, setDraft] = useState<StudentProfile>(student);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setDraft(student);
  }, [student]);

  const initials = student.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">Contact Details</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Synced automatically with your Vault &amp; GForm Auto-Fill.
          </p>
        </div>

        {savedToast && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Saved
          </span>
        )}
      </div>

      {/* Minimal Centered Identity */}
      <div className="flex flex-col items-center text-center space-y-2 py-1">
        <div className="w-20 h-20 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center">
          {initials ? (
            <span className="text-xl font-semibold text-zinc-800">{initials}</span>
          ) : (
            <User className="w-8 h-8 text-zinc-500" />
          )}
        </div>
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">{draft.name}</h3>
          <p className="text-xs font-mono text-zinc-400">
            {draft.rollNumber}
            {draft.placementCode ? ` · ${draft.placementCode}` : ''}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">Contact Number</span>
            <input
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">Email Address</span>
            <input
              type="email"
              value={draft.gmail}
              onChange={(e) => setDraft({ ...draft, gmail: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">Alternate Number</span>
            <input
              value={draft.alternatePhone ?? ''}
              placeholder="Alternate mobile number"
              onChange={(e) => setDraft({ ...draft, alternatePhone: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">Alternate Email Address</span>
            <input
              type="email"
              value={draft.alternateEmail ?? draft.gmail}
              onChange={(e) => setDraft({ ...draft, alternateEmail: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">
              Date of Birth <span className="text-rose-500">*</span>
            </span>
            <input
              required
              value={draft.dob ?? ''}
              placeholder="DD/MM/YYYY"
              onChange={(e) => setDraft({ ...draft, dob: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">
              Gender <span className="text-rose-500">*</span>
            </span>
            <select
              value={draft.gender ?? 'Male'}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  gender: e.target.value as StudentProfile['gender'],
                })
              }
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">Official Institute Smail</span>
            <input
              value={draft.smail}
              onChange={(e) => setDraft({ ...draft, smail: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 font-mono text-zinc-700 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>

          <label className="space-y-1.5">
            <span className="font-medium text-zinc-600">Current Address Pincode</span>
            <input
              value={draft.pincode ?? ''}
              placeholder="600036"
              onChange={(e) => setDraft({ ...draft, pincode: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2 text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
          </label>
        </div>

        {/* Automated Mobile & WhatsApp Schedule Alerts */}
        {(() => {
          const prefs = getEffectiveNotificationPrefs(draft);
          const updatePrefs = (patch: Partial<typeof prefs>) =>
            setDraft({
              ...draft,
              notificationPrefs: {
                ...prefs,
                ...patch,
              },
            });

          return (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-zinc-700" />
                  <div>
                    <div className="font-semibold text-zinc-900">
                      Automated Calendar Alerts (WhatsApp / Mobile SMS)
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Delivered to {draft.phone || 'your contact number'} (excludes resume deadlines)
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prefs.enabled}
                    onChange={(e) => updatePrefs({ enabled: e.target.checked })}
                    className="w-4 h-4 rounded border-zinc-300 accent-zinc-900"
                  />
                  <span className="font-medium text-zinc-800">Active</span>
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                <label className="space-y-1">
                  <span className="font-medium text-zinc-600">Delivery Channel</span>
                  <select
                    value={prefs.channel}
                    disabled={!prefs.enabled}
                    onChange={(e) =>
                      updatePrefs({ channel: e.target.value as NotificationChannel })
                    }
                    className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-zinc-900 disabled:opacity-50"
                  >
                    <option value="whatsapp">WhatsApp ({draft.phone})</option>
                    <option value="sms">Mobile SMS ({draft.phone})</option>
                  </select>
                </label>

                <label className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!prefs.enabled}
                    checked={prefs.dailyDigestAtMidnight}
                    onChange={(e) =>
                      updatePrefs({ dailyDigestAtMidnight: e.target.checked })
                    }
                    className="mt-0.5 w-3.5 h-3.5 rounded border-zinc-300 accent-zinc-900"
                  />
                  <div>
                    <div className="font-semibold text-zinc-800">00:00 Daily Digest</div>
                    <div className="text-[10px] text-zinc-500">
                      Sends today&apos;s calendar events at 00:00 IST
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!prefs.enabled}
                    checked={prefs.eventReminder10mBefore}
                    onChange={(e) =>
                      updatePrefs({ eventReminder10mBefore: e.target.checked })
                    }
                    className="mt-0.5 w-3.5 h-3.5 rounded border-zinc-300 accent-zinc-900"
                  />
                  <div>
                    <div className="font-semibold text-zinc-800">T-10 Min Reminders</div>
                    <div className="text-[10px] text-zinc-500">
                      Individual alert 10 mins before each round
                    </div>
                  </div>
                </label>
              </div>
            </div>
          );
        })()}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white font-medium px-4 py-2 transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Contact Details
          </button>
        </div>
      </form>
    </div>
  );
};
