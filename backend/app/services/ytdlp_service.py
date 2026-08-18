import asyncio
import os
import re
import shutil
from typing import Dict, Any, Optional, Callable
from pathlib import Path
import yt_dlp

try:
    import static_ffmpeg
    static_ffmpeg.add_paths()
except Exception:
    pass

from app.config import settings
from app.models.setting import SystemSetting


def clean_ansi(text: str) -> str:
    """Remove ANSI escape sequences from yt-dlp logs."""
    ansi_escape = re.compile(r'\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])')
    return ansi_escape.sub('', text)


def get_format_tag(format_type: str) -> str:
    tags = {
        "best": "Best",
        "1080p": "1080p",
        "720p": "720p",
        "480p": "480p",
        "audio_mp3": "MP3",
        "audio_m4a": "M4A",
        "audio_flac": "FLAC",
    }
    return tags.get(format_type, format_type.upper())


def build_ytdlp_options(
    system_setting: Optional[SystemSetting],
    format_type: str = "best",
    output_template: Optional[str] = None,
    output_dir: Optional[Path] = None,
    progress_hook: Optional[Callable[[Dict[str, Any]], None]] = None,
    player_client_override: Optional[str] = None
) -> Dict[str, Any]:
    """
    Build yt-dlp options configured specifically to prevent 403 Forbidden & 400 Bad Request errors,
    and avoid overwriting files of different formats or duplicate downloads.
    """
    if output_template is None:
        target_dir = output_dir if output_dir is not None else settings.DOWNLOADS_DIR
        target_dir.mkdir(parents=True, exist_ok=True)
        format_tag = get_format_tag(format_type)
        output_template = str(target_dir / f"%(title)s [%(id)s] [{format_tag}].%(ext)s")

    # Determine player_client priority
    player_client = player_client_override
    if not player_client:
        if system_setting and system_setting.player_client:
            player_client = system_setting.player_client
        else:
            player_client = settings.DEFAULT_PLAYER_CLIENT

    # Base Youtube Extractor Args
    extractor_args: Dict[str, Any] = {
        "youtube": {
            "player_client": [c.strip() for c in player_client.split(",") if c.strip()],
        }
    }

    # Inject PO Token and Visitor Data if configured
    if system_setting:
        if system_setting.po_token and system_setting.po_token.strip():
            # Support web po_token format
            po = system_setting.po_token.strip()
            if not po.startswith("web+") and not po.startswith("android+"):
                po = f"web+{po}"
            extractor_args["youtube"]["po_token"] = [po]

        if system_setting.visitor_data and system_setting.visitor_data.strip():
            extractor_args["youtube"]["visitor_data"] = [system_setting.visitor_data.strip()]

    opts: Dict[str, Any] = {
        "outtmpl": output_template,
        "extractor_args": extractor_args,
        "nocheckcertificate": True,
        "ignoreerrors": False,
        "logtostderr": False,
        "quiet": True,
        "no_warnings": False,
        "retries": 10,
        "fragment_retries": 10,
        "buffersize": 1024 * 64,
        "http_chunk_size": 10485760,  # 10MB chunking to prevent throttling
        "writethumbnail": False,
    }

    # Cookies setup
    if settings.COOKIES_FILE.exists() and settings.COOKIES_FILE.stat().st_size > 0:
        opts["cookiefile"] = str(settings.COOKIES_FILE)

    # Proxy setup
    if system_setting and system_setting.proxy_url and system_setting.proxy_url.strip():
        opts["proxy"] = system_setting.proxy_url.strip()

    # User Agent
    if system_setting and system_setting.custom_user_agent and system_setting.custom_user_agent.strip():
        opts["user_agent"] = system_setting.custom_user_agent.strip()
    else:
        # Modern Chrome User Agent
        opts["user_agent"] = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"

    # Progress Hook
    if progress_hook:
        opts["progress_hooks"] = [progress_hook]

    # Resolve FFmpeg location
    ffmpeg_path = shutil.which("ffmpeg")
    if ffmpeg_path:
        opts["ffmpeg_location"] = os.path.dirname(ffmpeg_path)

    # Format handling
    if format_type == "best":
        opts["format"] = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"
        opts["merge_output_format"] = "mp4"
    elif format_type == "1080p":
        opts["format"] = "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=1080]+bestaudio/best[height<=1080]"
        opts["merge_output_format"] = "mp4"
    elif format_type == "720p":
        opts["format"] = "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=720]+bestaudio/best[height<=720]"
        opts["merge_output_format"] = "mp4"
    elif format_type == "480p":
        opts["format"] = "bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=480]+bestaudio/best[height<=480]"
        opts["merge_output_format"] = "mp4"
    elif format_type == "audio_mp3":
        opts["format"] = "bestaudio/best"
        opts["postprocessors"] = [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "320",
            },
            {"key": "FFmpegMetadata"},
        ]
    elif format_type == "audio_m4a":
        opts["format"] = "bestaudio/best"
        opts["postprocessors"] = [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "m4a",
                "preferredquality": "256",
            },
            {"key": "FFmpegMetadata"},
        ]
    elif format_type == "audio_flac":
        opts["format"] = "bestaudio/best"
        opts["postprocessors"] = [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "flac",
            },
            {"key": "FFmpegMetadata"},
        ]
    else:
        opts["format"] = format_type

    return opts


async def extract_media_info(url: str, system_setting: Optional[SystemSetting] = None) -> Dict[str, Any]:
    """
    Extract metadata (title, thumbnail, duration, available formats) without downloading.
    """
    def _extract():
        opts = build_ytdlp_options(system_setting, format_type="best")
        opts["extract_flat"] = "in_playlist"
        with yt_dlp.YoutubeDL(opts) as ydl:
            return ydl.extract_info(url, download=False)

    return await asyncio.to_thread(_extract)


async def execute_ytdlp_download(
    url: str,
    format_type: str,
    system_setting: Optional[SystemSetting],
    progress_callback: Callable[[Dict[str, Any]], None],
    fallback_clients: Optional[list] = None,
    output_dir: Optional[Path] = None
) -> Dict[str, Any]:
    """
    Execute download with automatic 403 / 400 error detection and client fallback.
    """
    if fallback_clients is None:
        # Fallback sequence for YouTube bot detection evasion
        fallback_clients = [
            None,  # default from settings
            "android,web",
            "ios,web",
            "mweb,android",
            "tv,web"
        ]

    last_exception = None

    for client_override in fallback_clients:
        try:
            def _run_download():
                opts = build_ytdlp_options(
                    system_setting=system_setting,
                    format_type=format_type,
                    output_dir=output_dir,
                    progress_hook=progress_callback,
                    player_client_override=client_override
                )
                with yt_dlp.YoutubeDL(opts) as ydl:
                    info = ydl.extract_info(url, download=True)
                    target_filename = ydl.prepare_filename(info)
                    
                    # Check if postprocessor changed extension (e.g. mp3, m4a, mp4, etc.)
                    base, ext = os.path.splitext(target_filename)
                    resolved_file = target_filename

                    possible_extensions = []
                    if format_type == "audio_mp3":
                        possible_extensions = [".mp3", ".m4a", ".opus", ".webm", ext]
                    elif format_type == "audio_m4a":
                        possible_extensions = [".m4a", ".mp3", ".aac", ext]
                    elif format_type == "audio_flac":
                        possible_extensions = [".flac", ".mp3", ext]
                    elif opts.get("merge_output_format") == "mp4":
                        possible_extensions = [".mp4", ".mkv", ".webm", ext]
                    else:
                        possible_extensions = [ext, ".mp4", ".mkv", ".webm"]

                    for test_ext in possible_extensions:
                        candidate = f"{base}{test_ext}"
                        if os.path.exists(candidate) and os.path.isfile(candidate):
                            resolved_file = candidate
                            break

                    return {
                        "info": info,
                        "file_path": resolved_file,
                        "filename": os.path.basename(resolved_file),
                    }

            return await asyncio.to_thread(_run_download)

        except Exception as e:
            error_str = str(e)
            last_exception = e
            # If error is 403 Forbidden or 400 Bad Request, attempt next fallback client
            if "HTTP Error 403" in error_str or "HTTP Error 400" in error_str or "Sign in to confirm you’re not a bot" in error_str:
                continue
            else:
                # Other errors (e.g. Invalid URL, Format not found) don't need client fallback
                raise e

    if last_exception:
        raise last_exception
    raise RuntimeError("Download failed after trying all fallback configurations.")
