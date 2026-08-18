import React from 'react';
import { DownloadTask } from '../types';
import { 
  Loader2, 
  CheckCircle2, 
  AlertCircle, 
  RotateCcw, 
  XSquare, 
  Trash2, 
  Clock, 
  Gauge, 
  Film, 
  Music, 
  StopCircle,
  Play
} from 'lucide-react';

interface DownloadQueueItemProps {
  task: DownloadTask;
  onRetry: (taskId: string) => void;
  onCancel: (taskId: string) => void;
  onDelete: (taskId: string) => void;
  onPlay?: (filename: string) => void;
}

export const DownloadQueueItem: React.FC<DownloadQueueItemProps> = ({
  task,
  onRetry,
  onCancel,
  onDelete,
  onPlay,
}) => {
  const isAudio = task.format_type.startsWith('audio_');
  const isFinished = task.status === 'FINISHED';
  const isError = task.status === 'ERROR';
  const isDownloading = task.status === 'DOWNLOADING' || task.status === 'PROCESSING';

  const getStatusBadge = () => {
    switch (task.status) {
      case 'QUEUED':
        return (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            <Clock className="w-3 h-3 text-slate-400" />
            대기 중
          </span>
        );
      case 'DOWNLOADING':
        return (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse">
            <Loader2 className="w-3 h-3 text-rose-400 animate-spin" />
            다운로드 중 ({task.progress.toFixed(0)}%)
          </span>
        );
      case 'PROCESSING':
        return (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            <Loader2 className="w-3 h-3 text-indigo-400 animate-spin" />
            인코딩/변환 중
          </span>
        );
      case 'FINISHED':
        return (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            완료
          </span>
        );
      case 'ERROR':
        return (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
            <AlertCircle className="w-3 h-3 text-red-400" />
            오류 발생
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
            <StopCircle className="w-3 h-3" />
            취소됨
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="glass-panel glass-panel-hover rounded-2xl p-4 sm:p-5 flex flex-col gap-3 transition-all relative overflow-hidden">
      {/* Background Progress Tint */}
      {isDownloading && (
        <div
          className="absolute inset-y-0 left-0 bg-rose-500/5 transition-all duration-300 pointer-events-none"
          style={{ width: `${Math.min(100, Math.max(0, task.progress))}%` }}
        />
      )}

      {/* Main Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {/* Thumbnail / Icon */}
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-slate-900 border border-slate-800 flex-shrink-0 flex items-center justify-center overflow-hidden relative">
            {task.thumbnail ? (
              <img src={task.thumbnail} alt={task.title} className="w-full h-full object-cover" />
            ) : isAudio ? (
              <Music className="w-6 h-6 text-rose-400" />
            ) : (
              <Film className="w-6 h-6 text-slate-400" />
            )}
            <span className="absolute bottom-1 right-1 text-[9px] uppercase font-bold px-1 py-0.2 rounded bg-black/80 text-slate-300">
              {task.format_type}
            </span>
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              {getStatusBadge()}
              {task.uploader && (
                <span className="text-xs text-slate-400 truncate max-w-[150px]">{task.uploader}</span>
              )}
            </div>

            <h4 className="text-sm font-semibold text-white truncate mb-1" title={task.title}>
              {task.title || task.url}
            </h4>

            {/* Metrics */}
            <div className="flex items-center gap-3 text-xs text-slate-400 flex-wrap">
              {isDownloading && (
                <>
                  <span className="flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5 text-slate-500" />
                    {task.speed}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    남은 시간: {task.eta}
                  </span>
                  <span>{task.file_size}</span>
                </>
              )}
              {isFinished && task.filename && (
                <span className="text-emerald-400 font-mono text-[11px] truncate max-w-sm">
                  {task.filename}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {isFinished && task.filename && onPlay && (
            <button
              onClick={() => onPlay(task.filename!)}
              title="미디어 재생"
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>재생</span>
            </button>
          )}

          {isDownloading && (
            <button
              onClick={() => onCancel(task.id)}
              title="취소"
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-red-500/20 text-slate-300 hover:text-red-400 border border-slate-700 transition-all"
            >
              <XSquare className="w-4 h-4" />
            </button>
          )}

          {isError && (
            <button
              onClick={() => onRetry(task.id)}
              title="다시 시도 (403/400 우회 자동 재시도)"
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>재시도</span>
            </button>
          )}

          <button
            onClick={() => onDelete(task.id)}
            title="기록 삭제"
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 transition-all"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      {isDownloading && (
        <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden border border-slate-700/50">
          <div
            className="bg-gradient-to-r from-rose-500 to-amber-500 h-full rounded-full transition-all duration-300 shadow-sm"
            style={{ width: `${Math.min(100, Math.max(0, task.progress))}%` }}
          />
        </div>
      )}

      {/* Error Message Details */}
      {isError && task.error_msg && (
        <div className="p-3 rounded-xl bg-red-950/40 border border-red-900/60 text-xs text-red-300 font-mono overflow-x-auto leading-relaxed">
          <div className="font-semibold text-red-200 mb-1 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            오류 원인:
          </div>
          <p className="whitespace-pre-wrap">{task.error_msg}</p>
        </div>
      )}
    </div>
  );
};
