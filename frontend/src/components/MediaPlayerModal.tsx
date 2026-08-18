import React from 'react';
import { MediaFileItem } from '../types';
import { API_BASE_URL } from '../api';
import { useAuth } from '../context/AuthContext';
import { X, Download, Music, Film } from 'lucide-react';

interface MediaPlayerModalProps {
  item: MediaFileItem | null;
  onClose: () => void;
}

export const MediaPlayerModal: React.FC<MediaPlayerModalProps> = ({ item, onClose }) => {
  const { token } = useAuth();
  if (!item) return null;

  const tokenParam = token ? `?token=${encodeURIComponent(token)}` : '';
  const streamUrl = `${API_BASE_URL}/library/stream/${encodeURIComponent(item.filename)}${tokenParam}`;
  const downloadUrl = `${API_BASE_URL}/library/download/${encodeURIComponent(item.filename)}${tokenParam}`;
  const isVideo = item.media_type === 'video';
  const isAudio = item.media_type === 'audio';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="w-full max-w-4xl glass-panel rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/60 gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
            <div className="p-2 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 flex-shrink-0">
              {isVideo ? <Film className="w-5 h-5" /> : <Music className="w-5 h-5" />}
            </div>
            <div className="min-w-0 flex-1 overflow-hidden">
              <h3 className="text-base font-semibold text-white truncate block w-full" title={item.filename}>
                {item.filename}
              </h3>
              <p className="text-xs text-slate-400 truncate">{item.size_human} • {item.extension.toUpperCase()}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={downloadUrl}
              download
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-all border border-slate-700 whitespace-nowrap flex-shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>다운로드</span>
            </a>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all flex-shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Player Body */}
        <div className="p-6 bg-black/40 flex items-center justify-center min-h-[300px]">
          {isVideo ? (
            <video
              src={streamUrl}
              controls
              autoPlay
              className="w-full max-h-[60vh] rounded-xl shadow-lg bg-black border border-slate-800"
            />
          ) : isAudio ? (
            <div className="w-full max-w-md p-6 glass-panel rounded-2xl border border-slate-800 flex flex-col items-center gap-4">
              <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shadow-xl shadow-rose-500/20">
                <Music className="w-12 h-12" />
              </div>
              <p className="text-sm font-medium text-slate-200 text-center truncate max-w-xs">{item.filename}</p>
              <audio src={streamUrl} controls autoPlay className="w-full mt-2" />
            </div>
          ) : (
            <div className="text-center text-slate-400">
              <p className="text-sm">미리보기를 지원하지 않는 파일 형식입니다.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
