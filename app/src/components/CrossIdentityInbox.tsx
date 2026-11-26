import React, { useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  MailCheck,
} from 'lucide-react';
import { summarizeCrossIdentityInbox } from '../engine/feedSync';
import { EmailAccount, EmailMessage, StudentProfile } from '../types/placement';

interface CrossIdentityInboxProps {
  student: StudentProfile;
  emails: EmailMessage[];
  onMarkRead: (emailId: string) => void;
}

export const CrossIdentityInbox: React.FC<CrossIdentityInboxProps> = ({
  student,
  emails,
  onMarkRead,
}) => {
  const [accountFilter, setAccountFilter] = useState<'ALL' | EmailAccount>('ALL');
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const summary = summarizeCrossIdentityInbox(emails, student.id);
  const myEmails = emails.filter((e) => {
    if (e.studentId !== student.id) return false;
    if (accountFilter !== 'ALL' && e.account !== accountFilter) return false;
    if (onlyAlerts && !e.inSpamFolder && e.account === e.expectedAccount) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">
            Unified Inbox (Smail + Gmail)
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5 font-mono">
            {student.smail} · {student.gmail}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setAccountFilter('ALL')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              accountFilter === 'ALL'
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            All ({summary.totalEmails})
          </button>
          <button
            onClick={() => setAccountFilter('smail')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              accountFilter === 'smail'
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Smail ({summary.smailCount})
          </button>
          <button
            onClick={() => setAccountFilter('gmail')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              accountFilter === 'gmail'
                ? 'bg-zinc-900 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Gmail ({summary.gmailCount})
          </button>
          <button
            onClick={() => setOnlyAlerts((v) => !v)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
              onlyAlerts
                ? 'bg-amber-600 text-white'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900'
            }`}
          >
            Alerts ({summary.mismatchedOrSpam.length})
          </button>
        </div>
      </div>

      {summary.mismatchedOrSpam.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong className="font-medium">{summary.mismatchedOrSpam.length} email(s)</strong>{' '}
            arrived in the wrong inbox or Spam folder and were surfaced here automatically.
          </span>
        </div>
      )}

      <div className="rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
        {myEmails.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No emails match this filter for {student.name}.
          </div>
        ) : (
          myEmails.map((email) => {
            const isMismatched = email.account !== email.expectedAccount;
            return (
              <div
                key={email.id}
                onClick={() => onMarkRead(email.id)}
                className={`p-4 transition cursor-pointer hover:bg-zinc-50/70 ${
                  email.isRead ? 'opacity-75' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600">
                      {email.account}
                    </span>
                    <span className="font-medium text-zinc-900">{email.company}</span>
                    {email.inSpamFolder && (
                      <span className="text-[11px] font-medium text-rose-600">
                        · Rescued from Spam
                      </span>
                    )}
                    {isMismatched && (
                      <span className="text-[11px] text-amber-700">
                        · Sent to {email.account} instead of {email.expectedAccount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                    {email.isRead ? (
                      <span className="inline-flex items-center gap-1 text-zinc-500">
                        <MailCheck className="w-3.5 h-3.5" /> Read
                      </span>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-900" />
                    )}
                    <span>{email.receivedAtLabel}</span>
                  </div>
                </div>

                <h3 className="mt-1.5 text-sm font-medium text-zinc-900">{email.subject}</h3>
                <p className="mt-0.5 text-xs text-zinc-500">{email.snippet}</p>

                {email.actionUrl && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] font-mono text-zinc-400 truncate max-w-md">
                      {email.actionUrl}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkRead(email.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-900 hover:underline"
                    >
                      Open Link <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
