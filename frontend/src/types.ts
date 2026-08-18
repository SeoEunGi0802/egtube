export type UserRole = 'ADMIN' | 'USER';
export type UserStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED';

export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  created_at: string;
  updated_at: string;
}

export type DownloadStatus = 'QUEUED' | 'DOWNLOADING' | 'PROCESSING' | 'FINISHED' | 'ERROR' | 'CANCELLED';

export interface DownloadTask {
  id: string;
  user_id?: number;
  url: string;
  title: string;
  thumbnail?: string;
  uploader?: string;
  duration?: number;
  format_type: string;
  status: DownloadStatus;
  progress: number;
  speed: string;
  eta: string;
  file_size: string;
  filename?: string;
  file_path?: string;
  error_msg?: string;
  created_at: string;
  updated_at: string;
}

export interface SystemSetting {
  po_token?: string;
  visitor_data?: string;
  player_client: string;
  proxy_url?: string;
  custom_user_agent?: string;
  has_cookies: boolean;
  max_concurrent_downloads: number;
  auto_retry_on_403: boolean;
  ytdlp_version?: string;
  storage_used_bytes?: number;
  storage_free_bytes?: number;
  updated_at?: string;
}

export interface MediaFileItem {
  filename: string;
  size_bytes: number;
  size_human: string;
  extension: string;
  media_type: 'video' | 'audio' | 'image' | 'other';
  modified_at: string;
}

export interface VideoFormatInfo {
  format_id: string;
  ext: string;
  resolution?: string;
  filesize_approx?: number;
  note?: string;
  vcodec?: string;
  acodec?: string;
}

export interface VideoInfoResponse {
  id: string;
  title: string;
  thumbnail?: string;
  uploader?: string;
  duration?: number;
  description?: string;
  formats: VideoFormatInfo[];
}
