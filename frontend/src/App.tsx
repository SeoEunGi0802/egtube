import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { PendingApprovalModal } from './components/PendingApprovalModal';
import { MediaPlayerModal } from './components/MediaPlayerModal';
import { DownloaderView } from './views/DownloaderView';
import { LibraryView } from './views/LibraryView';
import { AdminView } from './views/AdminView';
import { MediaFileItem } from './types';
import { apiClient } from './api';
import { Lock, User as UserIcon, Mail, AlertCircle, CheckCircle2, Sparkles } from 'lucide-react';

const SimpleAuthCard: React.FC = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      if (isRegister) {
        const res = await apiClient.post('/auth/register', {
          username,
          email,
          password,
        });

        if (res.data.status === 'APPROVED') {
          setSuccessMsg('최초 관리자로 등록 및 승인되었습니다. 로그인해주세요.');
          setIsRegister(false);
        } else {
          setSuccessMsg('회원가입이 완료되었습니다. 관리자 승인 후 이용 가능합니다.');
          setIsRegister(false);
        }
      } else {
        const res = await apiClient.post('/auth/login', {
          username,
          password,
        });

        login(res.data.access_token, res.data.user);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || '요청 처리 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md glass-panel p-8 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center text-white shadow-lg shadow-rose-500/25">
            <Sparkles className="w-5 h-5" />
          </div>
          <span className="font-bold text-2xl tracking-tight text-white">eg<span className="text-rose-500">tube</span></span>
        </div>

        {/* Tab Toggle */}
        <div className="flex rounded-xl bg-slate-900/90 p-1 mb-6 border border-slate-800">
          <button
            type="button"
            onClick={() => { setIsRegister(false); setError(null); setSuccessMsg(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
              !isRegister ? 'bg-rose-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => { setIsRegister(true); setError(null); setSuccessMsg(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
              isRegister ? 'bg-rose-500 text-white shadow' : 'text-slate-400 hover:text-white'
            }`}
          >
            회원가입
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-950/40 border border-red-900/60 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-950/40 border border-emerald-900/60 text-xs text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">사용자명 (ID)</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="아이디"
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 transition-all placeholder:text-slate-500"
              />
            </div>
          </div>

          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">이메일</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="이메일"
                  className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 transition-all placeholder:text-slate-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">비밀번호</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="비밀번호"
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-rose-500 transition-all placeholder:text-slate-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-semibold text-sm shadow-lg shadow-rose-500/25 transition-all active:scale-98 disabled:opacity-50"
          >
            {submitting ? '처리 중...' : isRegister ? '회원가입 신청' : '로그인'}
          </button>
        </form>
      </div>
    </div>
  );
};

const MainContent: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'downloader' | 'library' | 'admin'>('downloader');
  const [selectedMedia, setSelectedMedia] = useState<MediaFileItem | null>(null);

  const handlePlayByName = (filename: string) => {
    setSelectedMedia({
      filename,
      size_bytes: 0,
      size_human: '',
      extension: filename.split('.').pop() || '',
      media_type: 'video',
      modified_at: new Date().toISOString(),
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0d14] text-slate-100 selection:bg-rose-500/30 selection:text-rose-200">
      {/* Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAuth={() => {}}
      />

      {/* Main Container */}
      <main className="flex-1">
        {user && user.status === 'APPROVED' ? (
          <>
            {activeTab === 'downloader' && <DownloaderView onPlayMedia={handlePlayByName} />}
            {activeTab === 'library' && <LibraryView onPlayMedia={(item) => setSelectedMedia(item)} />}
            {activeTab === 'admin' && user.role === 'ADMIN' && <AdminView />}
          </>
        ) : (
          <SimpleAuthCard />
        )}
      </main>

      {/* Modals */}
      <PendingApprovalModal />
      <MediaPlayerModal item={selectedMedia} onClose={() => setSelectedMedia(null)} />
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <MainContent />
    </AuthProvider>
  );
}

export default App;
