import React, { useState } from 'react';
import {
  MessageSquare,
  Pin,
  Plus,
  Send,
  X,
} from 'lucide-react';
import {
  DISCUSSION_GROUPS,
  getDiscussionGroupLabel,
} from '../engine/selections';
import {
  CompanyChatMessage,
  CompanyRole,
  DiscussionGroup,
  PlacementUpdate,
} from '../types/placement';

export interface ChannelViewerIdentity {
  id: string;
  name: string;
  roll?: string;
  role: 'student' | 'poc' | 'admin' | 'company';
}

interface CompanyChannelPanelProps {
  role: CompanyRole;
  viewer: ChannelViewerIdentity;
  messages: CompanyChatMessage[];
  updates: PlacementUpdate[];
  onSendMessage: (roleId: string, text: string, group?: DiscussionGroup) => void;
  onPostOfficialUpdate?: (update: PlacementUpdate) => void;
  onClose?: () => void;
}

export const CompanyChannelPanel: React.FC<CompanyChannelPanelProps> = ({
  role,
  viewer,
  messages,
  updates,
  onSendMessage,
  onPostOfficialUpdate,
  onClose,
}) => {
  const [mobileView, setMobileView] = useState<'chat' | 'updates'>('chat');
  const [activeGroup, setActiveGroup] = useState<DiscussionGroup>('general');
  const [draftMessage, setDraftMessage] = useState('');

  // PoC / Admin official update composer
  const [showComposer, setShowComposer] = useState(false);
  const [updateKind, setUpdateKind] = useState<'action' | 'info'>('info');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateBody, setUpdateBody] = useState('');
  const [updateDeadline, setUpdateDeadline] = useState('Today, 9:00 PM');

  const roleMessages = messages.filter(
    (m) => m.roleId === role.id && (m.group ?? 'general') === activeGroup
  );
  const roleUpdates = updates
    .filter((u) => u.roleId === role.id && (u.targetGroup ?? 'general') === activeGroup)
    .sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'action' ? -1 : 1;
      return Date.parse(b.receivedAtIso) - Date.parse(a.receivedAtIso);
    });

  const canPostOfficial = viewer.role === 'poc' || viewer.role === 'admin';

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftMessage.trim();
    if (!clean) return;
    onSendMessage(role.id, clean, activeGroup);
    setDraftMessage('');
  };

  const handleCreateOfficialUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPostOfficialUpdate || !updateTitle.trim()) return;

    const newUpdate: PlacementUpdate = {
      id: `upd-ch-${Date.now()}`,
      roleId: role.id,
      company: role.company,
      roleTitle: role.roleTitle,
      kind: updateKind,
      targetGroup: activeGroup,
      title: updateTitle.trim(),
      body:
        updateBody.trim() ||
        `Official update pinned by ${viewer.name} (${viewer.role.toUpperCase()}).`,
      deadlineIso:
        updateKind === 'action' ? '2026-11-27T21:00:00+05:30' : undefined,
      deadlineLabel: updateKind === 'action' ? updateDeadline : undefined,
      channels: ['portal', 'whatsapp'],
      receivedAtIso: new Date().toISOString(),
      receivedAtLabel: 'Just now',
      ctaType: updateKind === 'action' ? 'portal' : 'none',
      ctaLabel: updateKind === 'action' ? 'Take Action' : undefined,
      rawWhatsAppNoiseCount: 1,
      completedByStudentIds: [],
    };

    onPostOfficialUpdate(newUpdate);
    setUpdateTitle('');
    setUpdateBody('');
    setShowComposer(false);
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-white overflow-hidden">
      {/* Channel Header */}
      <div className="px-5 py-3.5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-zinc-900">{role.company}</span>
            <span className="text-zinc-300">·</span>
            <span className="text-zinc-500">{role.roleTitle}</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Student discussion group on the left · Official PoC &amp; Admin updates pinned on the right
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Mobile switcher */}
          <div className="inline-flex lg:hidden rounded-lg bg-zinc-100 p-0.5 border border-zinc-200/70">
            <button
              type="button"
              onClick={() => setMobileView('chat')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                mobileView === 'chat'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Chat ({roleMessages.length})
            </button>
            <button
              type="button"
              onClick={() => setMobileView('updates')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                mobileView === 'updates'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-500'
              }`}
            >
              Updates ({roleUpdates.length})
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close company channel"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Shared Round Selector linking Official Updates + Common Discussion */}
      <div className="px-4 py-2 border-b border-zinc-100 bg-zinc-50/40 flex flex-wrap items-center gap-1.5">
        {DISCUSSION_GROUPS.map((grp) => {
          const uCount = updates.filter(
            (u) => u.roleId === role.id && (u.targetGroup ?? 'general') === grp
          ).length;
          const mCount = messages.filter(
            (m) => m.roleId === role.id && (m.group ?? 'general') === grp
          ).length;
          return (
            <button
              key={grp}
              type="button"
              onClick={() => setActiveGroup(grp)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                activeGroup === grp
                  ? 'bg-zinc-900 text-white'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {getDiscussionGroupLabel(grp)} ({uCount}u · {mCount}m)
            </button>
          );
        })}
      </div>

      {/* Split Workspace: Official Updates (Left) + WhatsApp-style Group Chat (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-100">
        {/* LEFT 5 Cols: Official Updates Side Tab (PoC & Admin Pinned) */}
        <aside
          className={`lg:col-span-5 flex flex-col bg-white ${
            mobileView === 'chat' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/50 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700 inline-flex items-center gap-1.5">
              <Pin className="w-3.5 h-3.5 text-zinc-500" />
              Official Updates · {getDiscussionGroupLabel(activeGroup)} ({roleUpdates.length})
            </span>

            {canPostOfficial && onPostOfficialUpdate ? (
              <button
                type="button"
                onClick={() => setShowComposer((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-900 hover:underline"
              >
                <Plus className="w-3 h-3" />
                {showComposer ? 'Cancel' : 'Post Update'}
              </button>
            ) : (
              <span className="text-[10px] text-zinc-400">PoC &amp; Admin pinned</span>
            )}
          </div>

          {canPostOfficial && showComposer && (
            <form
              onSubmit={handleCreateOfficialUpdate}
              className="p-3.5 border-b border-zinc-100 bg-zinc-50/70 space-y-2.5 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={updateKind}
                  onChange={(e) => setUpdateKind(e.target.value as 'action' | 'info')}
                  className="rounded-md border border-zinc-200 bg-white px-2 py-1.5"
                >
                  <option value="info">Pinned Info / Venue</option>
                  <option value="action">Action / Deadline</option>
                </select>
                {updateKind === 'action' && (
                  <input
                    value={updateDeadline}
                    onChange={(e) => setUpdateDeadline(e.target.value)}
                    placeholder="Deadline"
                    className="rounded-md border border-zinc-200 bg-white px-2 py-1.5"
                  />
                )}
              </div>
              <input
                required
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
                placeholder="Official headline (pinned for all eligible students)"
                className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5"
              />
              <textarea
                rows={2}
                value={updateBody}
                onChange={(e) => setUpdateBody(e.target.value)}
                placeholder="Details, venue, or link..."
                className="w-full rounded-md border border-zinc-200 bg-white px-2.5 py-1.5"
              />
              <button
                type="submit"
                className="w-full rounded-md bg-zinc-900 hover:bg-zinc-800 text-white font-medium py-1.5 transition"
              >
                Pin to Official Updates
              </button>
            </form>
          )}

          <div className="divide-y divide-zinc-100 max-h-[380px] overflow-y-auto">
            {roleUpdates.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                No official updates posted for {role.company} yet.
              </div>
            ) : (
              roleUpdates.map((upd) => (
                <div key={upd.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          upd.kind === 'action' ? 'bg-rose-500' : 'bg-zinc-400'
                        }`}
                      />
                      {upd.kind === 'action' ? 'Action Required' : 'Official Notice'}
                    </span>
                    <span className="text-zinc-400">
                      {upd.deadlineLabel ? `Due ${upd.deadlineLabel}` : upd.receivedAtLabel}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-zinc-900">{upd.title}</h4>
                  <p className="text-xs text-zinc-500 leading-relaxed">{upd.body}</p>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* RIGHT 7 Cols: WhatsApp-like Student Discussion */}
        <div
          className={`lg:col-span-7 flex flex-col justify-between min-h-[380px] ${
            mobileView === 'updates' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/50 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700 inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-zinc-500" />
              Common Discussion · {getDiscussionGroupLabel(activeGroup)}
            </span>
            <span className="text-[11px] text-zinc-400">
              {roleMessages.length} message{roleMessages.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex-1 p-4 space-y-3 max-h-[340px] overflow-y-auto bg-[#FAFAFA]">
            {roleMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-center py-10 text-xs text-zinc-400">
                No discussion messages yet for {role.company}. Ask a question or share prep tips below.
              </div>
            ) : (
              roleMessages.map((msg) => {
                const isOwn = msg.senderId === viewer.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 text-[10px] text-zinc-400">
                      <span className="font-medium text-zinc-600">{msg.senderName}</span>
                      {msg.senderRole !== 'student' ? (
                        <span className="uppercase px-1.5 py-0.2 rounded bg-zinc-200 text-zinc-800 font-semibold">
                          {msg.senderRole}
                        </span>
                      ) : (
                        msg.senderRoll && (
                          <span className="font-mono">{msg.senderRoll}</span>
                        )
                      )}
                      <span>· {msg.timestampLabel}</span>
                    </div>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        isOwn
                          ? 'bg-zinc-900 text-white rounded-br-sm'
                          : msg.senderRole === 'poc' || msg.senderRole === 'admin'
                          ? 'bg-white border border-zinc-300 text-zinc-900 rounded-bl-sm'
                          : 'bg-white border border-zinc-200 text-zinc-800 rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={handleSubmitChat}
            className="p-3 border-t border-zinc-100 bg-white flex items-center gap-2"
          >
            <input
              value={draftMessage}
              onChange={(e) => setDraftMessage(e.target.value)}
              placeholder={`Message ${role.company} group as ${viewer.name}...`}
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-zinc-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3.5 py-2 transition"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
