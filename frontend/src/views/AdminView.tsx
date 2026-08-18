import React, { useState, useEffect, useCallback } from 'react';
import { User, SystemSetting, UserStatus, UserRole } from '../types';
import { apiClient } from '../api';
import { 
  Users, 
  CheckCircle2, 
  Ban, 
  Clock, 
  Trash2, 
  RefreshCw, 
  Upload, 
  Cookie, 
  Sparkles, 
  AlertTriangle, 
  FileText, 
  HardDrive, 
  Check, 
  Sliders
} from 'lucide-react';

export const AdminView: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'settings'>('users');
  const [users, setUsers] = useState<User[]>([]);
  const [settingsData, setSettingsData] = useState<SystemSetting | null>(null);
  const [updating, setUpdating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form State for 403 Settings
  const [poToken, setPoToken] = useState('');
  const [visitorData, setVisitorData] = useState('');
  const [playerClient, setPlayerClient] = useState('android,ios,web');
  const [proxyUrl, setProxyUrl] = useState('');
  const [customUserAgent, setCustomUserAgent] = useState('');
  const [maxConcurrency, setMaxConcurrency] = useState(3);
  const [autoRetry403, setAutoRetry403] = useState(true);

  // Cookies & Update state
  const [cookieContent, setCookieContent] = useState<string | null>(null);
  const [showCookieViewer, setShowCookieViewer] = useState(false);
  const [ytdlpUpgrading, setYtdlpUpgrading] = useState(false);

  // Fetch Users
  const fetchUsers = useCallback(async () => {
    try {
      const res = await apiClient.get<User[]>('/admin/users');
      setUsers(res.data);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    }
  }, []);

  // Fetch Settings
  const fetchSettings = useCallback(async () => {
    try {
      const res = await apiClient.get<SystemSetting>('/admin/settings');
      setSettingsData(res.data);
      setPoToken(res.data.po_token || '');
      setVisitorData(res.data.visitor_data || '');
      setPlayerClient(res.data.player_client || 'android,ios,web');
      setProxyUrl(res.data.proxy_url || '');
      setCustomUserAgent(res.data.custom_user_agent || '');
      setMaxConcurrency(res.data.max_concurrent_downloads || 3);
      setAutoRetry403(res.data.auto_retry_on_403);
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    }
  }, []);

  const loadData = useCallback(async () => {
    await Promise.all([fetchUsers(), fetchSettings()]);
  }, [fetchUsers, fetchSettings]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // User Actions
  const handleUpdateStatus = async (userId: number, newStatus: UserStatus) => {
    try {
      const res = await apiClient.patch<User>(`/admin/users/${userId}/status`, { status: newStatus });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
      setStatusMsg({ type: 'success', text: `사용자 상태가 '${newStatus}'(으)로 변경되었습니다.` });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.response?.data?.detail || '상태 변경 실패' });
    }
  };

  const handleUpdateRole = async (userId: number, newRole: UserRole) => {
    try {
      const res = await apiClient.patch<User>(`/admin/users/${userId}/role`, { role: newRole });
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
      setStatusMsg({ type: 'success', text: `사용자 권한이 '${newRole}'(으)로 변경되었습니다.` });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.response?.data?.detail || '권한 변경 실패' });
    }
  };

  const handleDeleteUser = async (userId: number, username: string) => {
    if (!confirm(`'${username}' 사용자를 정말로 삭제하시겠습니까?`)) return;

    try {
      await apiClient.delete(`/admin/users/${userId}`);
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      setStatusMsg({ type: 'success', text: `사용자 '${username}'이(가) 삭제되었습니다.` });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.response?.data?.detail || '삭제 실패' });
    }
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const res = await apiClient.put<SystemSetting>('/admin/settings', {
        po_token: poToken,
        visitor_data: visitorData,
        player_client: playerClient,
        proxy_url: proxyUrl,
        custom_user_agent: customUserAgent,
        max_concurrent_downloads: maxConcurrency,
        auto_retry_on_403: autoRetry403,
      });
      setSettingsData(res.data);
      setStatusMsg({ type: 'success', text: 'yt-dlp 및 403 우회 설정이 성공적으로 저장되었습니다.' });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.response?.data?.detail || '설정 저장 실패' });
    } finally {
      setUpdating(false);
    }
  };

  // Cookie Upload
  const handleCookieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      await apiClient.post('/admin/settings/cookies', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await fetchSettings();
      setStatusMsg({ type: 'success', text: 'cookies.txt 파일이 성공적으로 적용되었습니다!' });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.response?.data?.detail || '쿠키 업로드 실패' });
    }
  };

  const handleDeleteCookies = async () => {
    if (!confirm('업로드된 cookies.txt를 삭제하시겠습니까?')) return;
    try {
      await apiClient.delete('/admin/settings/cookies');
      await fetchSettings();
      setCookieContent(null);
      setShowCookieViewer(false);
      setStatusMsg({ type: 'success', text: 'cookies.txt가 삭제되었습니다.' });
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: '쿠키 삭제 실패' });
    }
  };

  const handleViewCookies = async () => {
    try {
      const res = await apiClient.get<{ content: string; exists: boolean }>('/admin/settings/cookies/content');
      setCookieContent(res.data.content);
      setShowCookieViewer(true);
    } catch (err) {
      console.error(err);
    }
  };

  // Live yt-dlp Update
  const handleUpgradeYtdlp = async () => {
    setYtdlpUpgrading(true);
    try {
      const res = await apiClient.post<{ success: boolean; new_version: string; stdout: string; stderr: string }>('/admin/settings/ytdlp-update');
      if (res.data.success) {
        setStatusMsg({ type: 'success', text: `yt-dlp가 최신 버전(${res.data.new_version})으로 성공적으로 업데이트되었습니다!` });
        await fetchSettings();
      } else {
        setStatusMsg({ type: 'error', text: `업데이트 오류: ${res.data.stderr || '알 수 없는 오류'}` });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: 'yt-dlp 업데이트 요청 실패' });
    } finally {
      setYtdlpUpgrading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              관리자 제어 센터
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
              ADMIN
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            사용자 접근 승인/정지 및 yt-dlp의 403/400 Bot 차단 우회 설정을 직접 관리합니다.
          </p>
        </div>

        {/* SubTab Switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-2xl border border-slate-800 text-xs sm:text-sm">
          <button
            onClick={() => setActiveSubTab('users')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition-all ${
              activeSubTab === 'users'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>사용자 승인 관리</span>
          </button>
          <button
            onClick={() => setActiveSubTab('settings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-semibold transition-all ${
              activeSubTab === 'settings'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>yt-dlp & 403 우회 설정</span>
          </button>
        </div>
      </div>

      {/* Alert Message */}
      {statusMsg && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-900/60 text-emerald-300'
              : 'bg-red-950/40 border-red-900/60 text-red-300'
          }`}
        >
          {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* ----------------- TAB 1: USERS APPROVAL ----------------- */}
      {activeSubTab === 'users' && (
        <div className="flex flex-col gap-4">
          <div className="glass-panel p-6 rounded-3xl border border-slate-800 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">가입 사용자 목록 & 권한 제어</h3>
                <p className="text-xs text-slate-400">
                  신규 가입 유저는 <span className="text-amber-400 font-semibold">대기(PENDING)</span> 상태입니다. [승인] 버튼을 눌러 접근을 허용하거나 [미허가/정지]로 언제든 차단할 수 있습니다.
                </p>
              </div>
              <button
                onClick={fetchUsers}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* User List Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="pb-3 font-semibold">사용자</th>
                    <th className="pb-3 font-semibold">이메일</th>
                    <th className="pb-3 font-semibold">권한</th>
                    <th className="pb-3 font-semibold">상태</th>
                    <th className="pb-3 font-semibold text-right">관리 조치</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {users.map((u) => {
                    const isPending = u.status === 'PENDING';
                    const isApproved = u.status === 'APPROVED';
                    const isSuspended = u.status === 'SUSPENDED';

                    return (
                      <tr key={u.id} className="hover:bg-slate-900/40 transition-colors">
                        <td className="py-3.5 font-semibold text-white">
                          <div className="flex items-center gap-2">
                            <span>{u.username}</span>
                            {u.role === 'ADMIN' && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                ADMIN
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 text-slate-300">{u.email}</td>
                        <td className="py-3.5">
                          <select
                            value={u.role}
                            onChange={(e) => handleUpdateRole(u.id, e.target.value as UserRole)}
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-rose-500"
                          >
                            <option value="USER">USER (일반)</option>
                            <option value="ADMIN">ADMIN (관리자)</option>
                          </select>
                        </td>
                        <td className="py-3.5">
                          {isPending && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              <Clock className="w-3 h-3" /> 대기 중
                            </span>
                          )}
                          {isApproved && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" /> 승인됨 (이용 가능)
                            </span>
                          )}
                          {isSuspended && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
                              <Ban className="w-3 h-3" /> 접근 미허가 (정지)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Approve Button */}
                            {!isApproved && (
                              <button
                                onClick={() => handleUpdateStatus(u.id, 'APPROVED')}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold border border-emerald-500/30 transition-all"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>승인</span>
                              </button>
                            )}

                            {/* Suspend / Revoke Button */}
                            {!isSuspended && (
                              <button
                                onClick={() => handleUpdateStatus(u.id, 'SUSPENDED')}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-semibold border border-red-500/30 transition-all"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>접근 미허가</span>
                              </button>
                            )}

                            {/* Set Pending Button */}
                            {!isPending && (
                              <button
                                onClick={() => handleUpdateStatus(u.id, 'PENDING')}
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-all"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>대기 처리</span>
                              </button>
                            )}

                            {/* Delete User */}
                            <button
                              onClick={() => handleDeleteUser(u.id, u.username)}
                              title="계정 영구 삭제"
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-800 transition-all ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ----------------- TAB 2: YT-DLP 403 BYPASS & SETTINGS ----------------- */}
      {activeSubTab === 'settings' && (
        <div className="flex flex-col gap-6">
          {/* Quick Engine Status Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 block font-medium">yt-dlp 버전</span>
                <span className="text-lg font-bold text-white mt-0.5 block font-mono">
                  {settingsData?.ytdlp_version || '2024.8.x'}
                </span>
              </div>
              <button
                onClick={handleUpgradeYtdlp}
                disabled={ytdlpUpgrading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${ytdlpUpgrading ? 'animate-spin' : ''}`} />
                <span>{ytdlpUpgrading ? '업그레이드 중...' : '최신 버전 업데이트'}</span>
              </button>
            </div>

            <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 block font-medium">쿠키 (cookies.txt)</span>
                <span className={`text-sm font-bold mt-1 inline-flex items-center gap-1 ${settingsData?.has_cookies ? 'text-emerald-400' : 'text-slate-400'}`}>
                  <Cookie className="w-4 h-4" />
                  {settingsData?.has_cookies ? '적용 중 (연령제한/인증 우회)' : '미등록 (공개 영상만 가능)'}
                </span>
              </div>
            </div>

            <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 block font-medium">스토리지 여유 공간</span>
                <span className="text-lg font-bold text-white mt-0.5 block font-mono">
                  {((settingsData?.storage_free_bytes || 0) / (1024 * 1024 * 1024)).toFixed(1)} GB Free
                </span>
              </div>
              <HardDrive className="w-7 h-7 text-slate-500" />
            </div>
          </div>

          {/* 403/400 Bypass Form */}
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl flex flex-col gap-6">
            <div className="border-b border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-rose-400" />
                YouTube 403 Forbidden / 400 Bot 차단 우회 엔진 설정
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                YouTube의 n-sig 스크램블링 및 Bot 탐지로 인한 403 오류를 해결하기 위한 핵심 파라미터를 제어합니다.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="flex flex-col gap-5">
              {/* PO Token & Visitor Data */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    YouTube PO Token (Proof of Origin)
                  </label>
                  <input
                    type="text"
                    value={poToken}
                    onChange={(e) => setPoToken(e.target.value)}
                    placeholder="예: web+Mn... 또는 PO 토큰 문자열"
                    className="w-full bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    YouTube 웹 브라우저 DevTools의 `po_token` 값을 입력하여 Bot 차단을 우회합니다.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Visitor Data (방문자 식별 토큰)
                  </label>
                  <input
                    type="text"
                    value={visitorData}
                    onChange={(e) => setVisitorData(e.target.value)}
                    placeholder="예: Cgt... (visitorData 문자열)"
                    className="w-full bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    PO Token과 쌍을 이루는 YouTube 세션 식별자입니다.
                  </span>
                </div>
              </div>

              {/* Player Client Configuration */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Player Client 우선순위 (쉼표 구분)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={playerClient}
                    onChange={(e) => setPlayerClient(e.target.value)}
                    placeholder="android,ios,web"
                    className="flex-1 bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div className="flex items-center gap-2 mt-2 flex-wrap text-xs text-slate-400">
                  <span>빠른 프리셋:</span>
                  {[
                    'android,ios,web',
                    'ios,web',
                    'android,web',
                    'mweb,android,web',
                    'tv_embedded,web'
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPlayerClient(preset)}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-[11px] border border-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  YouTube가 웹 클라이언트를 403 차단할 경우 모바일(android/ios) 클라이언트 스트림으로 자동 우회 추출합니다.
                </span>
              </div>

              {/* Proxy URL & Custom UA */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    프록시 (Proxy URL - 선택 사항)
                  </label>
                  <input
                    type="text"
                    value={proxyUrl}
                    onChange={(e) => setProxyUrl(e.target.value)}
                    placeholder="http://user:pass@proxy:8080 또는 socks5://..."
                    className="w-full bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white font-mono focus:outline-none focus:border-rose-500"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    IP 차단을 피하기 위한 HTTP/HTTPS/SOCKS5 프록시 서버입니다.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    동시 다운로드 수 제한
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={maxConcurrency}
                    onChange={(e) => setMaxConcurrency(parseInt(e.target.value) || 3)}
                    className="w-full bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-rose-500"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    동시에 다운로드할 백그라운드 작업의 최대 개수입니다.
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={updating}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-bold text-sm shadow-lg shadow-rose-500/25 transition-all disabled:opacity-50"
                >
                  {updating ? '저장 중...' : '우회 설정 저장 적용'}
                </button>
              </div>
            </form>
          </div>

          {/* Cookies Management Section */}
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-xl flex flex-col gap-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Cookie className="w-5 h-5 text-amber-400" />
                  YouTube cookies.txt 관리
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Chrome 확장프로그램(Get cookies.txt LOCALLY 등)에서 내보낸 Netscape 포맷의 쿠키 파일을 업로드하면 연령 제한 및 비공개 영상을 안전하게 다운로드할 수 있습니다.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold border border-rose-500/30 cursor-pointer transition-all">
                  <Upload className="w-3.5 h-3.5" />
                  <span>cookies.txt 업로드</span>
                  <input type="file" accept=".txt" onChange={handleCookieUpload} className="hidden" />
                </label>

                {settingsData?.has_cookies && (
                  <>
                    <button
                      onClick={handleViewCookies}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-all"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>쿠키 보기</span>
                    </button>
                    <button
                      onClick={handleDeleteCookies}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-700 transition-all"
                      title="쿠키 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Cookie Preview Viewer */}
            {showCookieViewer && cookieContent !== null && (
              <div className="mt-3 p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-300 max-h-60 overflow-y-auto">
                <div className="flex justify-between items-center mb-2 text-slate-500 font-sans text-xs">
                  <span>현재 등록된 cookies.txt 내용:</span>
                  <button onClick={() => setShowCookieViewer(false)} className="hover:text-white">닫기</button>
                </div>
                <pre className="whitespace-pre">{cookieContent || '(내용 없음)'}</pre>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
