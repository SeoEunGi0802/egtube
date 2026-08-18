import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Clock, Ban, RefreshCw, LogOut } from 'lucide-react';

export const PendingApprovalModal: React.FC = () => {
  const { user, isPendingApproval, isSuspended, refreshUser, logout } = useAuth();
  const [checking, setChecking] = React.useState(false);

  if (!isPendingApproval && !isSuspended) return null;

  const handleCheckAgain = async () => {
    setChecking(true);
    await refreshUser();
    setTimeout(() => setChecking(false), 500);
  };

  const isPending = isPendingApproval;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-md glass-panel p-6 sm:p-8 rounded-2xl border border-slate-700/80 shadow-2xl text-center relative overflow-hidden">
        {/* Top subtle glow */}
        <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-48 h-2 rounded-b-full ${isPending ? 'bg-amber-500 shadow-lg shadow-amber-500/50' : 'bg-rose-500 shadow-lg shadow-rose-500/50'}`} />

        <div className="flex justify-center mb-5">
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center border shadow-xl ${
            isPending 
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-amber-500/10' 
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400 shadow-rose-500/10'
          }`}>
            {isPending ? <Clock className="w-8 h-8 animate-pulse" /> : <Ban className="w-8 h-8 animate-bounce" />}
          </div>
        </div>

        <h3 className="text-xl font-bold text-white mb-2">
          {isPending ? '관리자 승인 대기 중' : '접근 권한이 제한되었습니다'}
        </h3>

        <p className="text-sm text-slate-300 mb-6 leading-relaxed">
          {isPending ? (
            <>
              안녕하세요, <strong className="text-white">{user?.username}</strong> 님!<br />
              회원가입이 완료되었으나 현재 <span className="text-amber-400 font-semibold">대기(PENDING)</span> 상태입니다.<br />
              관리자가 접근을 승인해야 egtube 서비스를 정상 이용하실 수 있습니다.
            </>
          ) : (
            <>
              <strong className="text-white">{user?.username}</strong> 님의 계정이 관리자에 의해<br />
              <span className="text-rose-400 font-semibold">접근 미허가(SUSPENDED)</span> 상태로 변경되었습니다.<br />
              이용을 원하시면 관리자에게 문의해 주세요.
            </>
          )}
        </p>

        <div className="flex flex-col gap-3">
          <button
            onClick={handleCheckAgain}
            disabled={checking}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold border border-slate-700 transition-all shadow-md active:scale-98"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? '확인 중...' : '승인 상태 다시 확인하기'}</span>
          </button>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 text-sm font-medium transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>다른 계정으로 로그인 / 로그아웃</span>
          </button>
        </div>
      </div>
    </div>
  );
};
