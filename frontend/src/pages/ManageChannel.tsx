import { useEffect, useState, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  Trash2,
  Image as ImageIcon,
  Video as VideoIcon,
  Save,
  X,
  Search,
  User as UserIcon,
  Radio,
  Eye,
  UploadCloud,
} from 'lucide-react';
import type { RootState } from '../store/store';
import { updateUserProfile } from '../store/slices/authSlice';
import api from '../api/axios';
import {
  updateVideoApi,
  deleteVideoApi,
  updateUserProfileApi,
  uploadImageToS3,
} from '../api/services';
import { useToast } from '../context/ToastContext';

interface ManagedVideo {
  ID: number;
  title: string;
  description: string;
  category: string;
  tags: string;
  thumbnail_url: string;
  type: string;
  status: string;
  views: number;
  duration?: number;
  CreatedAt: string;
}

const VIDEO_CATEGORIES = [
  'Live',
  'Gaming',
  'Music',
  'Tech',
  'Esports',
  'IRL',
  'Creative',
  'Education',
  'General',
];

export default function ManageChannel() {
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'videos' | 'profile'>('videos');
  const [videos, setVideos] = useState<ManagedVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Video Edit Modal State
  const [editingVideo, setEditingVideo] = useState<ManagedVideo | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editThumbFile, setEditThumbFile] = useState<File | null>(null);
  const [editThumbPreview, setEditThumbPreview] = useState('');
  const [savingVideo, setSavingVideo] = useState(false);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  // Delete Confirmation Modal State
  const [deletingVideo, setDeletingVideo] = useState<ManagedVideo | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Channel Profile Form State
  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState(user?.avatar_url || '');
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState(user?.banner_url || '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!isAuthenticated || !user?.username) {
      navigate('/login');
      return;
    }
    setDisplayName(user.display_name || '');
    setBio(user.bio || '');
    setAvatarPreview(user.avatar_url || '');
    setBannerPreview(user.banner_url || '');

    const fetchMyVideos = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/channel/${user.username}`);
        const list = res.data?.channel?.videos || [];
        setVideos(list);
      } catch (err) {
        console.error('Failed to load channel videos', err);
        showToast('Failed to load your channel content', 'error');
      } finally {
        setLoading(false);
      }
    };

    fetchMyVideos();
  }, [isAuthenticated, user?.username, navigate, showToast, user?.display_name, user?.bio, user?.avatar_url, user?.banner_url]);

  const openEditModal = (video: ManagedVideo) => {
    setEditingVideo(video);
    setEditTitle(video.title || '');
    setEditDescription(video.description || '');
    setEditCategory(video.category || 'General');
    setEditTags(video.tags || '');
    setEditThumbFile(null);
    setEditThumbPreview(video.thumbnail_url || '');
  };

  const handleThumbFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'error');
      return;
    }
    setEditThumbFile(file);
    setEditThumbPreview(URL.createObjectURL(file));
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVideo || !editTitle.trim()) return;

    setSavingVideo(true);
    try {
      let finalThumbUrl = editingVideo.thumbnail_url;
      if (editThumbFile) {
        finalThumbUrl = await uploadImageToS3(editThumbFile, 'thumbnail');
      }

      await updateVideoApi(String(editingVideo.ID), {
        title: editTitle.trim(),
        description: editDescription,
        category: editCategory,
        tags: editTags,
        thumbnail_url: finalThumbUrl,
      });

      setVideos((prev) =>
        prev.map((v) =>
          v.ID === editingVideo.ID
            ? {
                ...v,
                title: editTitle.trim(),
                description: editDescription,
                category: editCategory,
                tags: editTags,
                thumbnail_url: finalThumbUrl,
              }
            : v
        )
      );
      showToast('Video details updated!', 'success');
      setEditingVideo(null);
    } catch (err: any) {
      console.error('Failed to update video', err);
      showToast(err.response?.data?.error || 'Failed to update video', 'error');
    } finally {
      setSavingVideo(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingVideo) return;
    setIsDeleting(true);
    try {
      await deleteVideoApi(deletingVideo.ID);
      setVideos((prev) => prev.filter((v) => v.ID !== deletingVideo.ID));
      showToast(`Deleted "${deletingVideo.title}"`, 'success');
      setDeletingVideo(null);
    } catch (err: any) {
      console.error('Failed to delete video', err);
      showToast(err.response?.data?.error || 'Failed to delete video', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      let finalAvatar = user?.avatar_url;
      let finalBanner = user?.banner_url;

      if (avatarFile) {
        finalAvatar = await uploadImageToS3(avatarFile, 'avatar');
      }
      if (bannerFile) {
        finalBanner = await uploadImageToS3(bannerFile, 'banner');
      }

      const res = await updateUserProfileApi({
        display_name: displayName.trim(),
        bio,
        avatar_url: finalAvatar,
        banner_url: finalBanner,
      });

      if (res?.user) {
        dispatch(updateUserProfile(res.user));
      } else {
        dispatch(
          updateUserProfile({
            display_name: displayName.trim(),
            bio,
            avatar_url: finalAvatar,
            banner_url: finalBanner,
          })
        );
      }

      setAvatarFile(null);
      setBannerFile(null);
      showToast('Channel profile updated!', 'success');
    } catch (err: any) {
      console.error('Failed to update channel profile', err);
      showToast(err.response?.data?.error || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredVideos = videos.filter((v) =>
    v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (v.category || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <Link
            to={`/channel/${user?.username}`}
            className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition-colors mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Your Channel
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Channel Manager
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            Edit video metadata, change thumbnails, delete videos, or customize your channel branding.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-all shadow-lg shadow-rose-600/20"
          >
            <UploadCloud className="w-4 h-4" />
            Upload New
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-800 mb-6">
        <button
          onClick={() => setActiveTab('videos')}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'videos'
              ? 'border-rose-500 text-white'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <VideoIcon className="w-4 h-4" />
          Videos & Replays ({videos.length})
        </button>
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-5 py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'profile'
              ? 'border-rose-500 text-white'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          Channel Name & Branding
        </button>
      </div>

      {/* Tab 1: Videos & Replays */}
      {activeTab === 'videos' && (
        <div className="space-y-4">
          {/* Search Bar */}
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your videos by title or category..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-rose-500 transition-colors"
            />
          </div>

          {loading ? (
            <div className="py-16 text-center text-zinc-500 animate-pulse">Loading your content...</div>
          ) : filteredVideos.length === 0 ? (
            <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-12 text-center">
              <VideoIcon className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-zinc-300 font-semibold">
                {searchQuery ? 'No matching videos found' : 'You have not uploaded or streamed any videos yet'}
              </p>
              <Link
                to="/upload"
                className="inline-block mt-4 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
              >
                Upload Your First Video
              </Link>
            </div>
          ) : (
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-800/80">
              {filteredVideos.map((video) => (
                <div
                  key={video.ID}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-900 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    <Link
                      to={`/video/${video.ID}`}
                      className="w-36 aspect-video rounded-lg overflow-hidden bg-zinc-800 shrink-0 border border-zinc-700/60 relative group"
                    >
                      {video.thumbnail_url ? (
                        <img
                          src={video.thumbnail_url}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-zinc-600">
                          <VideoIcon className="w-6 h-6" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/video/${video.ID}`}
                        className="font-semibold text-zinc-100 hover:text-rose-400 transition-colors line-clamp-1 text-base"
                      >
                        {video.title}
                      </Link>
                      {video.description && (
                        <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">{video.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-zinc-400">
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium border ${
                            video.status === 'Live'
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              : video.status === 'Done'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          }`}
                        >
                          {video.status}
                        </span>
                        {video.category && (
                          <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 flex items-center gap-1">
                            {video.category.toLowerCase() === 'live' && <Radio className="w-3 h-3 text-rose-400" />}
                            {video.category}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-zinc-400">
                          <Eye className="w-3.5 h-3.5" />
                          {video.views || 0} views
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => openEditModal(video)}
                      className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold border border-zinc-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-rose-400" />
                      Edit
                    </button>
                    <button
                      onClick={() => setDeletingVideo(video)}
                      className="px-3.5 py-2 rounded-xl bg-rose-950/40 hover:bg-rose-600 text-rose-400 hover:text-white text-xs font-semibold border border-rose-500/30 transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Channel Name & Branding */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 max-w-3xl space-y-6"
        >
          {/* Banner Upload */}
          <div>
            <label className="block text-sm font-semibold text-zinc-200 mb-2">Channel Banner</label>
            <div className="relative h-36 sm:h-44 rounded-xl overflow-hidden bg-zinc-800 border border-zinc-700 group">
              {bannerPreview ? (
                <img src={bannerPreview} alt="Banner preview" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-linear-to-r from-rose-900/50 to-zinc-800 flex items-center justify-center text-zinc-400 text-sm">
                  No banner uploaded
                </div>
              )}
              <label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer text-white text-sm font-semibold gap-2">
                <ImageIcon className="w-5 h-5" />
                Change Banner Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setBannerFile(file);
                      setBannerPreview(URL.createObjectURL(file));
                    }
                  }}
                />
              </label>
            </div>
          </div>

          {/* Avatar + Display Name */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <div className="relative w-24 h-24 rounded-full overflow-hidden bg-zinc-800 border-2 border-zinc-700 shrink-0 group">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Avatar preview" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-zinc-500">
                  <UserIcon className="w-10 h-10" />
                </div>
              )}
              <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer text-white text-xs font-semibold text-center p-2">
                Change Avatar
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setAvatarFile(file);
                      setAvatarPreview(URL.createObjectURL(file));
                    }
                  }}
                />
              </label>
            </div>

            <div className="flex-1 w-full">
              <label className="block text-sm font-semibold text-zinc-200 mb-1.5">Channel Name</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your channel display name"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
              />
              <p className="text-xs text-zinc-500 mt-1">Handle: @{user?.username}</p>
            </div>
          </div>

          {/* Bio */}
          <div>
            <label className="block text-sm font-semibold text-zinc-200 mb-1.5">Channel Bio / About</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell viewers about your channel..."
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Saving Changes...' : 'Save Channel Profile'}
            </button>
          </div>
        </form>
      )}

      {/* Edit Video Modal */}
      {editingVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => !savingVideo && setEditingVideo(null)}
        >
          <div
            className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-rose-500" />
                Edit Video Details
              </h2>
              <button
                onClick={() => !savingVideo && setEditingVideo(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVideo} className="space-y-4">
              {/* Thumbnail Picker */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-2">
                  Thumbnail
                </label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-48 aspect-video rounded-xl overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0">
                    {editThumbPreview ? (
                      <img src={editThumbPreview} alt="Thumbnail preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        <ImageIcon className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div>
                    <input
                      ref={thumbInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleThumbFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => thumbInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold border border-zinc-700 transition-colors cursor-pointer flex items-center gap-2"
                    >
                      <ImageIcon className="w-4 h-4 text-rose-400" />
                      Upload New Thumbnail
                    </button>
                    <p className="text-xs text-zinc-500 mt-1.5">PNG, JPG, or WebP recommended (16:9)</p>
                  </div>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              {/* Category & Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  >
                    {VIDEO_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 uppercase tracking-wider mb-1.5">
                    Tags
                  </label>
                  <input
                    type="text"
                    value={editTags}
                    onChange={(e) => setEditTags(e.target.value)}
                    placeholder="gaming, live, tutorial"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  disabled={savingVideo}
                  onClick={() => setEditingVideo(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingVideo}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {savingVideo ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => !isDeleting && setDeletingVideo(null)}
        >
          <div
            className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-white mb-2">Delete Video?</h3>
            <p className="text-sm text-zinc-400 mb-6">
              Are you sure you want to delete{' '}
              <span className="text-zinc-100 font-semibold">"{deletingVideo.title}"</span>? This will remove it from your channel and feeds.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                disabled={isDeleting}
                onClick={() => setDeletingVideo(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Delete Video'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
