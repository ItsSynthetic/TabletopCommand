'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ForumCategory, ForumPost, SavedArmy, SiteRole, UserAccount } from '@/lib/types';
import {
  getCurrentUser,
  getForumPosts,
  createForumPost,
  addForumReply,
  likeForumPost,
  deleteForumPost,
  togglePinForumPost,
  toggleLockForumPost,
  deleteForumReply,
  getSavedArmies,
  getSiteSettings,
  getEffectiveUserRole,
  canModerateCommunity,
  isAdminUser,
} from '@/lib/storage';
import { SectionDisabledNotice } from '@/components/SectionDisabledNotice';
import {
  MessageSquare,
  Plus,
  ThumbsUp,
  MapPin,
  Search,
  Send,
  Layers,
  X,
  Pin,
  Lock,
  Unlock,
  Trash2,
  ShieldAlert,
  Settings,
} from 'lucide-react';

const CATEGORIES: Array<{ id: ForumCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'army_feedback', label: 'Army Feedback' },
  { id: 'rules_qa', label: 'Rules Q&A' },
  { id: 'tournaments_lfg', label: 'Tournaments & LFG' },
  { id: 'general', label: 'General' },
];

function RoleBadge({ role }: { role?: SiteRole }) {
  if (role === 'admin') {
    return (
      <span className="px-1.5 py-0.5 rounded-sm bg-rose-950 text-rose-300 border border-rose-500/50 text-[9px] font-mono font-black uppercase">
        ADMIN
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="px-1.5 py-0.5 rounded-sm bg-emerald-950 text-emerald-300 border border-emerald-500/50 text-[9px] font-mono font-black uppercase">
        MOD
      </span>
    );
  }
  return null;
}

export default function CommunityPage() {
  const [enabled, setEnabled] = useState(true);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<ForumCategory | 'all'>('all');
  const [localOnly, setLocalOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // New Post Modal state
  const [showNewPost, setShowNewPost] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<ForumCategory>('army_feedback');
  const [attachedArmyId, setAttachedArmyId] = useState('');

  // Inline Reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const settings = getSiteSettings();
      setEnabled(settings.enableCommunity);
      const u = getCurrentUser();
      setUser(u);
      setPosts(getForumPosts());
      setSavedArmies(getSavedArmies('starcraft_tmg', u?.id));
    };
    sync();
    window.addEventListener('tabletop-settings-changed', sync);
    return () => window.removeEventListener('tabletop-settings-changed', sync);
  }, []);

  if (!enabled) {
    return <SectionDisabledNotice sectionName="Community Board" />;
  }

  const role: SiteRole = getEffectiveUserRole(user);
  const isMemberOrHigher = role !== 'non_member';
  const canModerate = canModerateCommunity(user);
  const isAdmin = isAdminUser(user);

  const userCity = (user?.location || 'Melbourne, Victoria').split(',')[0].trim();

  // Sort pinned threads to top, then newest first
  const filteredPosts = [...posts]
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (localOnly && !p.authorLocation.toLowerCase().includes(userCity.toLowerCase())) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMemberOrHigher || !user || !newTitle.trim() || !newContent.trim()) return;

    const chosenArmy = savedArmies.find((a) => a.id === attachedArmyId);
    const armySummary = chosenArmy
      ? `${chosenArmy.faction} (${chosenArmy.name} — ${chosenArmy.cap}M): ${(chosenArmy.scUnits || [])
          .map((u) => u.name)
          .join(', ')}`
      : undefined;

    const created: ForumPost = {
      id: `post_${Date.now()}`,
      title: newTitle.trim(),
      content: newContent.trim(),
      category: newCategory,
      gameSystem: 'starcraft_tmg',
      authorId: user.id,
      authorName: user.displayName,
      authorRole: role,
      authorLocation: user.location || 'Melbourne, Victoria',
      attachedArmySummary: armySummary,
      likes: 1,
      replies: [],
      createdAt: new Date().toISOString(),
    };

    setPosts(createForumPost(created));
    setNewTitle('');
    setNewContent('');
    setAttachedArmyId('');
    setShowNewPost(false);
    setExpandedPostId(created.id);
  };

  const handleReplySubmit = (postId: string) => {
    if (!isMemberOrHigher || !user) return;
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    const updated = addForumReply(postId, {
      id: `rep_${Date.now()}`,
      authorId: user.id,
      authorName: user.displayName,
      authorRole: role,
      authorLocation: user.location || 'Melbourne, Victoria',
      content: text,
      createdAt: new Date().toISOString(),
    });
    setPosts(updated);
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="tabletop-card-active rounded-md p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest text-[#d99b26] mb-1.5">
            <MessageSquare className="h-4 w-4" />
            <span>Community Board</span>
            <span className="px-2 py-0.5 rounded-sm bg-[#202730] border border-[#3a4654] text-[10px] text-slate-200">
              Role: {role.replace('_', ' ').toUpperCase()}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            StarCraft: TMG Player Forum
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Share army lists for feedback, ask community rules questions, and organize local games or tournaments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Link
              href="/admin"
              className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-sm bg-[#202730] hover:bg-[#2a333f] text-slate-200 border border-[#3a4654] font-mono text-xs font-bold uppercase"
            >
              <Settings className="h-4 w-4 text-[#d99b26]" />
              <span>Site Admin</span>
            </Link>
          )}

          {isMemberOrHigher ? (
            <button
              onClick={() => setShowNewPost(true)}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase border-b-2 border-[#9e6f14]"
            >
              <Plus className="h-4 w-4" />
              <span>New Discussion</span>
            </button>
          ) : (
            <Link
              href="/auth"
              className="flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase border-b-2 border-[#9e6f14]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Sign In to Post</span>
            </Link>
          )}
        </div>
      </div>

      {/* Role Status Notice Bar */}
      {!isMemberOrHigher ? (
        <div className="tabletop-card rounded-md p-3.5 border-l-4 border-l-[#d99b26] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">
            <strong>Viewing as Non-Member (Guest):</strong> You can browse and search all community discussions.{' '}
            <Link href="/auth" className="text-[#d99b26] underline font-bold">
              Sign in or create a free Member account
            </Link>{' '}
            to start threads, reply, or like posts.
          </span>
        </div>
      ) : canModerate ? (
        <div className="tabletop-card rounded-md p-3.5 border-l-4 border-l-emerald-500 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-emerald-200 flex items-center space-x-2">
            <ShieldAlert className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              <strong>{isAdmin ? 'Admin' : 'Moderator'} Tools Active:</strong> You can Pin, Lock/Unlock, and Delete any thread or reply below.
            </span>
          </span>
        </div>
      ) : null}

      {/* Filters & Search */}
      <div className="tabletop-card rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1.5 rounded-sm font-mono text-xs font-bold uppercase transition-colors ${
                selectedCategory === c.id
                  ? 'bg-[#d99b26] text-[#101418]'
                  : 'bg-[#14181e] text-slate-300 hover:text-white border border-[#2b3440]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial">
          <button
            onClick={() => setLocalOnly(!localOnly)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-sm font-mono text-xs font-bold border transition-colors ${
              localOnly
                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-600/50'
                : 'bg-[#14181e] text-slate-300 border-[#2b3440] hover:text-white'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Near {userCity}</span>
          </button>

          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search discussions..."
              className="w-full rounded-sm border border-[#2b3440] bg-[#101418] pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#d99b26] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Posts Feed */}
      <div className="space-y-4">
        {filteredPosts.length === 0 ? (
          <div className="tabletop-card rounded-md p-10 text-center text-xs text-slate-400">
            No discussions match your filter yet.
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isExpanded = expandedPostId === post.id;
            const catLabel = CATEGORIES.find((c) => c.id === post.category)?.label || post.category;
            const canDeleteOwn = user && post.authorId === user.id;

            return (
              <div
                key={post.id}
                className={`tabletop-card rounded-md p-5 space-y-3 ${
                  post.isPinned ? 'border-l-4 border-l-[#d99b26]' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      {post.isPinned && (
                        <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-sm bg-[#2a2117] text-[#d99b26] border border-[#524028] font-bold uppercase">
                          <Pin className="h-3 w-3" />
                          <span>Pinned</span>
                        </span>
                      )}
                      {post.isLocked && (
                        <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-sm bg-rose-950/70 text-rose-300 border border-rose-500/40 font-bold uppercase">
                          <Lock className="h-3 w-3" />
                          <span>Locked</span>
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-sm bg-[#1b2733] text-[#6ec2e6] border border-[#2d4559] uppercase font-bold">
                        {catLabel}
                      </span>
                      <span className="text-slate-300 font-bold">{post.authorName}</span>
                      <RoleBadge role={post.authorRole} />
                      <span className="text-slate-500">•</span>
                      <span className="text-emerald-400 flex items-center space-x-0.5">
                        <MapPin className="h-3 w-3" />
                        <span>{post.authorLocation}</span>
                      </span>
                    </div>
                    <h2 className="text-base font-black text-white">{post.title}</h2>
                  </div>

                  {/* Action & Moderation Toolbar */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      disabled={!isMemberOrHigher}
                      onClick={() => setPosts(likeForumPost(post.id))}
                      title={!isMemberOrHigher ? 'Sign in as a Member to like posts' : 'Like post'}
                      className="flex items-center space-x-1.5 px-2.5 py-1 rounded-sm bg-[#202730] hover:bg-[#2a333f] disabled:opacity-50 text-slate-300 hover:text-[#d99b26] border border-[#3a4654] text-xs font-mono"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>{post.likes}</span>
                    </button>

                    {canModerate && (
                      <>
                        <button
                          onClick={() => setPosts(togglePinForumPost(post.id))}
                          className={`p-1.5 rounded-sm border text-xs ${
                            post.isPinned
                              ? 'bg-[#2a2117] text-[#d99b26] border-[#d99b26]/50'
                              : 'bg-[#14181e] text-slate-400 hover:text-white border-[#2b3440]'
                          }`}
                          title={post.isPinned ? 'Unpin thread' : 'Pin thread to top'}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setPosts(toggleLockForumPost(post.id))}
                          className={`p-1.5 rounded-sm border text-xs ${
                            post.isLocked
                              ? 'bg-rose-950 text-rose-300 border-rose-500/50'
                              : 'bg-[#14181e] text-slate-400 hover:text-white border-[#2b3440]'
                          }`}
                          title={post.isLocked ? 'Unlock thread' : 'Lock thread (disable replies)'}
                        >
                          {post.isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        </button>
                      </>
                    )}

                    {(canModerate || canDeleteOwn) && (
                      <button
                        onClick={() => setPosts(deleteForumPost(post.id))}
                        className="p-1.5 rounded-sm bg-[#14181e] hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-[#2b3440] hover:border-rose-500/40"
                        title="Delete post"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                  {post.content}
                </p>

                {post.attachedArmySummary && (
                  <div className="p-3 rounded-sm bg-[#14181e] border border-[#2b3440] text-xs font-mono text-[#6ec2e6] flex items-start space-x-2">
                    <Layers className="h-4 w-4 text-[#d99b26] shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] uppercase text-slate-400 block">Attached Army List:</span>
                      <span>{post.attachedArmySummary}</span>
                    </div>
                  </div>
                )}

                {/* Replies Toggle */}
                <div className="pt-2 border-t border-[#2b3440] flex items-center justify-between text-xs">
                  <button
                    onClick={() => setExpandedPostId(isExpanded ? null : post.id)}
                    className="font-mono font-bold text-[#d99b26] hover:text-[#f0be59]"
                  >
                    {isExpanded
                      ? 'Hide Replies'
                      : `View / Add Replies (${post.replies.length})`}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-3 pt-2">
                    {post.replies.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-sm bg-[#14181e] border border-[#2b3440] text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-white">{r.authorName}</span>
                            <RoleBadge role={r.authorRole} />
                            {r.authorLocation && (
                              <span className="text-[10px] font-mono text-slate-500">{r.authorLocation}</span>
                            )}
                          </div>
                          {canModerate && (
                            <button
                              onClick={() => setPosts(deleteForumReply(post.id, r.id))}
                              className="text-slate-500 hover:text-rose-400"
                              title="Moderator: Delete reply"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-slate-300 leading-relaxed">{r.content}</p>
                      </div>
                    ))}

                    {post.isLocked && !canModerate ? (
                      <div className="p-2.5 rounded-sm bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300 font-mono">
                        This thread has been locked by a moderator.
                      </div>
                    ) : !isMemberOrHigher ? (
                      <div className="p-2.5 rounded-sm bg-[#14181e] border border-[#2b3440] text-xs text-slate-400">
                        <Link href="/auth" className="text-[#d99b26] underline font-bold">
                          Sign in as a Member
                        </Link>{' '}
                        to reply to this thread.
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          value={replyDrafts[post.id] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Write a reply..."
                          className="flex-1 rounded-sm border border-[#2b3440] bg-[#101418] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#d99b26] focus:outline-none"
                        />
                        <button
                          onClick={() => handleReplySubmit(post.id)}
                          className="flex items-center space-x-1 px-4 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Reply</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Create New Post Modal (Members, Moderators & Admins only) */}
      {showNewPost && isMemberOrHigher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-xl tabletop-card-active rounded-md p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setShowNewPost(false)}
              className="absolute right-4 top-4 p-1 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-base font-mono font-black uppercase text-white">
              Start a Community Discussion
            </h3>

            <form onSubmit={handleCreatePost} className="space-y-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Topic Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ForumCategory)}
                  className="w-full rounded-sm border border-[#2b3440] bg-[#101418] px-3 py-2 text-xs text-white"
                >
                  <option value="army_feedback">Army Feedback</option>
                  <option value="rules_qa">Rules Q&amp;A</option>
                  <option value="tournaments_lfg">Tournaments &amp; LFG</option>
                  <option value="general">General</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Need feedback on my 1000M Terran Mech list"
                  className="w-full rounded-sm border border-[#2b3440] bg-[#101418] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#d99b26] focus:outline-none"
                />
              </div>

              {savedArmies.length > 0 && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Attach One of Your Saved Armies (Optional)
                  </label>
                  <select
                    value={attachedArmyId}
                    onChange={(e) => setAttachedArmyId(e.target.value)}
                    className="w-full rounded-sm border border-[#2b3440] bg-[#101418] px-3 py-2 text-xs text-white"
                  >
                    <option value="">No army attached</option>
                    {savedArmies.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.faction} — {a.cap}M)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1">Message *</label>
                <textarea
                  required
                  rows={4}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Share your list, question, or local tournament details..."
                  className="w-full rounded-sm border border-[#2b3440] bg-[#101418] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-[#d99b26] focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewPost(false)}
                  className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-sm bg-[#d99b26] hover:bg-[#e5a935] text-[#101418] font-mono font-black text-xs uppercase"
                >
                  Post Discussion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
