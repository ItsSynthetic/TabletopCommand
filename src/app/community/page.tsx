'use client';

import React, { useState, useEffect } from 'react';
import {
  ForumPost,
  ForumCategory,
  GameSystem,
  UserAccount,
  SavedArmy,
} from '@/lib/types';
import {
  getForumPosts,
  createForumPost,
  addForumReply,
  likeForumPost,
  getCurrentUser,
  getSavedArmies,
} from '@/lib/storage';
import {
  MessageSquare,
  Plus,
  ThumbsUp,
  MapPin,
  Send,
  Layers,
  Search,
  X,
} from 'lucide-react';

const CATEGORY_META: Record<ForumCategory, { label: string; color: string }> = {
  general: { label: 'General Discussion', color: 'bg-slate-800 text-slate-300 border-slate-700' },
  army_feedback: { label: 'Army List Feedback', color: 'bg-cyan-950 text-cyan-300 border-cyan-700' },
  rules_qa: { label: 'Community Rules Q&A', color: 'bg-amber-950 text-amber-300 border-amber-700' },
  tournaments_lfg: { label: 'Tournaments & LFG', color: 'bg-emerald-950 text-emerald-300 border-emerald-700' },
};

export default function CommunityBoardPage() {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [savedArmies, setSavedArmies] = useState<SavedArmy[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<'all' | ForumCategory>('all');
  const [localOnly, setLocalOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // New Post Modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ForumCategory>('army_feedback');
  const [gameSystem, setGameSystem] = useState<GameSystem | 'both'>('starcraft_tmg');
  const [attachedArmyId, setAttachedArmyId] = useState('');

  // Reply state per post
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const u = getCurrentUser();
    setUser(u);
    setPosts(getForumPosts());
    setSavedArmies(getSavedArmies(undefined, u?.id));
  }, []);

  const userLocation = user?.location || 'Melbourne, Victoria';

  const filteredPosts = posts.filter((p) => {
    if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
    if (localOnly) {
      const cityToken = userLocation.split(',')[0].trim().toLowerCase();
      if (!p.authorLocation.toLowerCase().includes(cityToken)) return false;
    }
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.authorLocation.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const army = savedArmies.find((a) => a.id === attachedArmyId);
    const armySummary = army
      ? `${army.name} (${army.faction}, ${army.cap} ${army.gameSystem === 'starcraft_tmg' ? 'M' : 'pts'})`
      : undefined;

    const newPost: ForumPost = {
      id: `post_${Date.now()}`,
      title: title.trim(),
      content: content.trim(),
      category,
      gameSystem,
      authorId: user?.id || 'guest',
      authorName: user?.displayName || 'Guest Commander',
      authorLocation: userLocation,
      attachedArmySummary: armySummary,
      likes: 1,
      replies: [],
      createdAt: new Date().toISOString(),
    };

    const updated = createForumPost(newPost);
    setPosts(updated);
    setShowNewModal(false);
    setTitle('');
    setContent('');
    setAttachedArmyId('');
  };

  const handleReply = (postId: string) => {
    const text = (replyDrafts[postId] || '').trim();
    if (!text) return;
    const updated = addForumReply(postId, {
      id: `rep_${Date.now()}`,
      authorId: user?.id || 'guest',
      authorName: user?.displayName || 'Guest Commander',
      authorLocation: userLocation,
      content: text,
      createdAt: new Date().toISOString(),
    });
    setPosts(updated);
    setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const handleLike = (postId: string) => {
    setPosts(likeForumPost(postId));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header */}
      <div className="sc-console rounded-md p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#38f288]">
            COMMUNITY COMMS // MESSAGE BOARD
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-white mt-1">
            Wargaming Community Board
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Ask for army list feedback, crowdsource rules answers, organize local games, and coordinate regional tournaments.
          </p>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="flex items-center space-x-2 px-5 py-2.5 rounded-sm bg-cyan-400 hover:bg-cyan-300 text-[#050a0e] font-mono font-black text-xs uppercase tracking-wider shadow-md"
        >
          <Plus className="h-4 w-4" />
          <span>New Thread</span>
        </button>
      </div>

      {/* Filters & Search Bar */}
      <div className="sc-console rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(['all', 'army_feedback', 'rules_qa', 'tournaments_lfg', 'general'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-sm font-mono text-[11px] font-bold uppercase border transition-all ${
                categoryFilter === cat
                  ? 'bg-cyan-500 text-[#050a0e] border-cyan-400'
                  : 'bg-[#0b1824] text-slate-400 border-[#183446] hover:text-white'
              }`}
            >
              {cat === 'all' ? 'All Topics' : CATEGORY_META[cat].label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search threads..."
              className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <button
            onClick={() => setLocalOnly(!localOnly)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-sm font-mono text-[11px] font-bold border transition-all ${
              localOnly
                ? 'bg-emerald-950/60 text-[#38f288] border-emerald-500/50'
                : 'bg-[#0b1824] text-slate-300 border-[#183446] hover:text-white'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Near {userLocation.split(',')[0]}</span>
          </button>
        </div>
      </div>

      {/* Threads List */}
      <div className="space-y-4">
        {filteredPosts.map((post) => {
          const catMeta = CATEGORY_META[post.category];
          return (
            <div key={post.id} className="sc-console rounded-md p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-sm border ${catMeta.color}`}>
                      {catMeta.label}
                    </span>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-sm bg-[#0b1824] text-cyan-300 border border-[#183446]">
                      {post.gameSystem === 'starcraft_tmg' ? 'StarCraft: TMG' : post.gameSystem === 'w40k_11e' ? 'Warhammer 40k' : 'All Games'}
                    </span>
                    <span className="text-[11px] text-slate-400 flex items-center space-x-1">
                      <MapPin className="h-3 w-3 text-amber-400" />
                      <span>{post.authorLocation}</span>
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white">{post.title}</h2>
                  <p className="text-[11px] text-slate-400">
                    Posted by <strong className="text-slate-200">{post.authorName}</strong>
                  </p>
                </div>

                <button
                  onClick={() => handleLike(post.id)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-sm bg-[#0b1824] hover:bg-[#132939] text-slate-300 hover:text-cyan-300 border border-[#183446] text-xs font-mono font-bold"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>{post.likes}</span>
                </button>
              </div>

              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                {post.content}
              </p>

              {post.attachedArmySummary && (
                <div className="p-2.5 rounded-sm bg-[#071620] border border-cyan-500/30 text-xs font-mono text-cyan-300 flex items-center space-x-2">
                  <Layers className="h-4 w-4 shrink-0" />
                  <span>Attached Army: {post.attachedArmySummary}</span>
                </div>
              )}

              {/* Replies */}
              <div className="pt-3 border-t border-[#183446] space-y-2.5">
                <span className="text-[11px] font-mono font-bold uppercase text-slate-400 flex items-center space-x-1.5">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Replies ({post.replies.length})</span>
                </span>

                {post.replies.map((rep) => (
                  <div key={rep.id} className="p-3 rounded-sm bg-[#0b1824] border border-[#183446] text-xs space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-cyan-300">
                        {rep.authorName}
                        {rep.authorLocation && (
                          <span className="text-slate-500 font-normal ml-1.5">({rep.authorLocation})</span>
                        )}
                      </span>
                    </div>
                    <p className="text-slate-200 leading-relaxed">{rep.content}</p>
                  </div>
                ))}

                {/* Add Reply Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleReply(post.id);
                  }}
                  className="flex items-center space-x-2 pt-1"
                >
                  <input
                    type="text"
                    value={replyDrafts[post.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                    }
                    placeholder="Write a reply to help out or join the discussion..."
                    className="flex-1 rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-sm bg-[#0f2636] hover:bg-[#173850] text-cyan-300 border border-cyan-500/40 text-xs font-mono font-bold flex items-center space-x-1"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Reply</span>
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create New Thread Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03070b]/90 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg sc-console-active rounded-md p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setShowNewModal(false)}
              className="absolute right-4 top-4 text-slate-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-base font-mono font-black uppercase text-white">Start New Community Thread</h3>

            <form onSubmit={handleCreatePost} className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Thread Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Need feedback on my 1,000M Protoss Stalker list"
                  className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ForumCategory)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  >
                    <option value="army_feedback">Army List Feedback</option>
                    <option value="rules_qa">Community Rules Q&amp;A</option>
                    <option value="tournaments_lfg">Tournaments &amp; LFG</option>
                    <option value="general">General Discussion</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Game System</label>
                  <select
                    value={gameSystem}
                    onChange={(e) => setGameSystem(e.target.value as GameSystem | 'both')}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  >
                    <option value="starcraft_tmg">StarCraft: TMG</option>
                    <option value="w40k_11e">Warhammer 40,000</option>
                    <option value="both">Both Systems</option>
                  </select>
                </div>
              </div>

              {savedArmies.length > 0 && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Attach Saved Army (Optional)</label>
                  <select
                    value={attachedArmyId}
                    onChange={(e) => setAttachedArmyId(e.target.value)}
                    className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] px-3 py-2 text-xs text-white"
                  >
                    <option value="">None</option>
                    {savedArmies.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.faction})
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
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share your army list, rules question, or local tournament details..."
                  className="w-full rounded-sm border border-[#1d3d52] bg-[#050a0e] p-3 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-[#183446]">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-sm bg-cyan-400 hover:bg-cyan-300 text-[#050a0e] font-mono font-black text-xs uppercase"
                >
                  Post Thread
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
