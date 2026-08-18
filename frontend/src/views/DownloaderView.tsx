import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DownloadTask } from '../types';
import { apiClient } from '../api';
import { useAuth } from '../context/AuthContext';
import { DownloadQueueItem } from '../components/DownloadQueueItem';
import { 
  Download, 
  Link as LinkIcon, 
  Settings2, 
  RefreshCw, 
  Video, 
  Music, 
  CheckCircle2, 
  AlertCircle 
} from 'lucide-react';

interface DownloaderViewProps {
  onPlayMedia?: (filename: string) => void;
}

export const DownloaderView: React.FC<DownloaderViewProps> = ({ onPlayMedia }) => {
  const { token } = useAuth();
  const [url, setUrl] = useState('');
  const [formatType, setFormatType] = useState('best');
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);

  // Fetch initial tasks
  const fetchTasks = useCallback(async () => {
    try {
      const res = await apiClient.get<DownloadTask[]>('/downloads/');
      setTasks(res.data);
    } catch (err) {
      console.error('Failed to fetch downloads:', err);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // WebSocket for Realtime Progress
  useEffect(() => {
    if (!token) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/api/ws/downloads?token=${encodeURIComponent(token)}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      // ping interval
      const interval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send('ping');
        }
      }, 25000);
      (ws as any)._pingInterval = interval;
    };

    ws.onmessage = (event) => {
      if (event.data === 'pong') return;
      try {
        const payload = JSON.parse(event.data);
        if (payload.event === 'task_update') {
          const { task_id, data } = payload;
          setTasks((prev) =>
            prev.map((t) => {
              if (t.id === task_id) {
                // Do not overwrite FINISHED or ERROR with intermediate states
                if ((t.status === 'FINISHED' || t.status === 'ERROR') && (data.status === 'DOWNLOADING' || data.status === 'PROCESSING')) {
                  return t;
                }
                return { ...t, ...data, updated_at: new Date().toISOString() };
              }
              return t;
            })
          );
          // If task finished or error, refresh list to ensure complete data
          if (data.status === 'FINISHED' || data.status === 'ERROR') {
            fetchTasks();
          }
        }
      } catch (e) {
        console.error('WS parse error:', e);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      if ((ws as any)._pingInterval) clearInterval((ws as any)._pingInterval);
    };

    return () => {
      if ((ws as any)._pingInterval) clearInterval((ws as any)._pingInterval);
      ws.close();
    };
  }, [token, fetchTasks]);

  // Add Download
  const handleAddDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const res = await apiClient.post<DownloadTask>('/downloads/', {
        url: url.trim(),
        format_type: formatType,
      });

      setTasks((prev) => [res.data, ...prev]);
      setUrl('');
      setSuccessMsg('다운로드 작업이 큐에 성공적으로 등록되었습니다!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || '다운로드 작업을 등록하지 못했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // Actions
  const handleRetry = async (taskId: string) => {
    try {
      await apiClient.post(`/downloads/${taskId}/retry`);
      fetchTasks();
    } catch (err: any) {
      alert(err.response?.data?.detail || '재시도 실패');
    }
  };

  const handleCancel = async (taskId: string) => {
    try {
      await apiClient.post(`/downloads/${taskId}/cancel`);
      fetchTasks();
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleDelete = async (taskId: string) => {
    try {
      await apiClient.delete(`/downloads/${taskId}`);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err: any) {
      console.error(err);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'ACTIVE') return t.status === 'DOWNLOADING' || t.status === 'PROCESSING' || t.status === 'QUEUED';
    if (statusFilter === 'FINISHED') return t.status === 'FINISHED';
    if (statusFilter === 'ERROR') return t.status === 'ERROR';
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-8">
      {/* Top Banner / URL Input Box */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              미디어 다운로더
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              YouTube 및 1000개 이상의 사이트에서 최고 화질 영상 및 고음질 음원을 추출합니다.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
            <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-slate-300">{wsConnected ? '실시간 동기화 켜짐' : '실시간 연결 중...'}</span>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-5 p-4 rounded-2xl bg-red-950/40 border border-red-900/60 text-xs sm:text-sm text-red-300 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-5 p-4 rounded-2xl bg-emerald-950/40 border border-emerald-900/60 text-xs sm:text-sm text-emerald-300 flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleAddDownload} className="flex flex-col gap-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <LinkIcon className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... 또는 미디어 URL 입력"
                className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl pl-12 pr-4 py-3.5 text-sm sm:text-base text-white focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 transition-all placeholder:text-slate-500"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-bold text-sm sm:text-base shadow-xl shadow-rose-500/25 transition-all active:scale-98 disabled:opacity-50 flex-shrink-0"
            >
              <Download className="w-5 h-5" />
              <span>{submitting ? '등록 중...' : '다운로드 시작'}</span>
            </button>
          </div>

          {/* Format Quick Selection */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none">
            <span className="text-xs font-semibold text-slate-400 flex-shrink-0 flex items-center gap-1 mr-1">
              <Settings2 className="w-3.5 h-3.5" /> 포맷 선택:
            </span>
            {[
              { id: 'best', label: '최고 화질 (Best)', icon: Video },
              { id: '1080p', label: '1080p FHD', icon: Video },
              { id: '720p', label: '720p HD', icon: Video },
              { id: 'audio_mp3', label: 'MP3 음원 (320kbps)', icon: Music },
              { id: 'audio_m4a', label: 'M4A (AAC)', icon: Music },
              { id: 'audio_flac', label: 'FLAC 무손실', icon: Music },
            ].map((fmt) => {
              const Icon = fmt.icon;
              const isSelected = formatType === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setFormatType(fmt.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex-shrink-0 ${
                    isSelected
                      ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20 border border-rose-400/40'
                      : 'bg-slate-900/90 text-slate-400 hover:text-slate-200 border border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{fmt.label}</span>
                </button>
              );
            })}
          </div>
        </form>
      </div>

      {/* Download Queue Section */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-bold text-white">작업 큐 목록</h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-xs font-semibold text-slate-300 border border-slate-700">
              {tasks.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Filter Tabs */}
            <div className="flex items-center p-1 bg-slate-900/90 rounded-xl border border-slate-800 text-xs">
              {[
                { id: 'ALL', label: '전체' },
                { id: 'ACTIVE', label: '진행 중' },
                { id: 'FINISHED', label: '완료' },
                { id: 'ERROR', label: '오류' },
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1 rounded-lg font-medium transition-all ${
                    statusFilter === f.id
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              onClick={fetchTasks}
              title="새로고침"
              className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-all"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tasks List */}
        {filteredTasks.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center border border-slate-800/80">
            <Download className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-300">등록된 다운로드 작업이 없습니다</p>
            <p className="text-xs text-slate-500 mt-1">상단에 미디어 URL을 입력하고 다운로드를 시작해보세요.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredTasks.map((task) => (
              <DownloadQueueItem
                key={task.id}
                task={task}
                onRetry={handleRetry}
                onCancel={handleCancel}
                onDelete={handleDelete}
                onPlay={onPlayMedia}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
