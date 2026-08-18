import React, { useState, useEffect, useCallback } from 'react';
import { MediaFileItem } from '../types';
import { apiClient, API_BASE_URL } from '../api';
import { useAuth } from '../context/AuthContext';
import { 
  Film, 
  Music, 
  Play, 
  Download, 
  Trash2, 
  RefreshCw, 
  Search, 
  FileBox, 
  FolderOpen 
} from 'lucide-react';

interface LibraryViewProps {
  onPlayMedia: (item: MediaFileItem) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({ onPlayMedia }) => {
  const { token } = useAuth();
  const [files, setFiles] = useState<MediaFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'video' | 'audio'>('ALL');

  const fetchFiles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<MediaFileItem[]>('/library/');
      setFiles(res.data);
    } catch (err) {
      console.error('Failed to fetch library:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles();
  }, [fetchFiles]);

  const handleDelete = async (filename: string) => {
    if (!confirm(`'${filename}' 파일을 삭제하시겠습니까?`)) return;

    try {
      await apiClient.delete(`/library/${encodeURIComponent(filename)}`);
      setFiles((prev) => prev.filter((f) => f.filename !== filename));
    } catch (err: any) {
      alert(err.response?.data?.detail || '파일 삭제 실패');
    }
  };

  const filteredFiles = files.filter((f) => {
    const matchesSearch = f.filename.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === 'ALL' || f.media_type === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            미디어 보관함
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            다운로드 완료된 미디어 파일들을 직접 스트리밍 재생하거나 관리합니다.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchFiles}
            title="새로고침"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>새로고침</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="파일명 검색..."
            className="w-full bg-slate-900 border border-slate-700/70 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm text-white focus:outline-none focus:border-rose-500 transition-all placeholder:text-slate-500"
          />
        </div>

        {/* Type Filter */}
        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs w-full sm:w-auto justify-center">
          {[
            { id: 'ALL', label: '전체' },
            { id: 'video', label: '동영상' },
            { id: 'audio', label: '음악/오디오' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                typeFilter === tab.id
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Media Grid */}
      {filteredFiles.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center border border-slate-800/80">
          <FolderOpen className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-300">보관된 미디어 파일이 없습니다</p>
          <p className="text-xs text-slate-500 mt-1">다운로더에서 영상을 다운로드하면 이곳에 안전하게 저장됩니다.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFiles.map((file) => {
            const isVideo = file.media_type === 'video';
            const isAudio = file.media_type === 'audio';
            const tokenParam = token ? `?token=${encodeURIComponent(token)}` : '';
            const downloadUrl = `${API_BASE_URL}/library/download/${encodeURIComponent(file.filename)}${tokenParam}`;

            return (
              <div
                key={file.filename}
                className="glass-panel glass-panel-hover rounded-2xl p-4 flex flex-col justify-between gap-3 border border-slate-800/80 group transition-all"
              >
                {/* Media Icon & Title */}
                <div className="flex items-start gap-3">
                  <div
                    onClick={() => onPlayMedia(file)}
                    className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center flex-shrink-0 cursor-pointer group-hover:border-rose-500/40 relative overflow-hidden transition-all"
                  >
                    {isVideo ? (
                      <Film className="w-5 h-5 text-rose-400" />
                    ) : isAudio ? (
                      <Music className="w-5 h-5 text-amber-400" />
                    ) : (
                      <FileBox className="w-5 h-5 text-slate-400" />
                    )}
                    <div className="absolute inset-0 bg-rose-500/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play className="w-4 h-4 text-white fill-white" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4
                      onClick={() => onPlayMedia(file)}
                      className="text-sm font-semibold text-white truncate cursor-pointer hover:text-rose-400 transition-colors"
                      title={file.filename}
                    >
                      {file.filename}
                    </h4>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                      <span>{file.size_human}</span>
                      <span>•</span>
                      <span className="uppercase font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                        {file.extension.replace('.', '')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 mt-1">
                  <button
                    onClick={() => onPlayMedia(file)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-300 hover:text-white text-xs font-semibold border border-rose-500/20 transition-all"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>재생</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <a
                      href={downloadUrl}
                      download
                      title="로컬로 다운로드"
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>

                    <button
                      onClick={() => handleDelete(file.filename)}
                      title="파일 삭제"
                      className="p-2 rounded-xl bg-slate-800/80 hover:bg-red-500/20 text-slate-400 hover:text-red-400 border border-slate-700 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
