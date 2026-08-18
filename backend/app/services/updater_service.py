import asyncio
import sys
from typing import Dict, Any
import httpx
import yt_dlp
import logging

logger = logging.getLogger("egtube.updater")


def get_current_ytdlp_version() -> str:
    return yt_dlp.version.__version__


async def check_latest_ytdlp_version() -> str:
    """Check the latest release version of yt-dlp from PyPI."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get("https://pypi.org/pypi/yt-dlp/json")
            if resp.status_code == 200:
                data = resp.json()
                return data.get("info", {}).get("version", get_current_ytdlp_version())
    except Exception as e:
        logger.warning(f"Failed to check PyPI for yt-dlp version: {e}")
    return get_current_ytdlp_version()


async def upgrade_ytdlp() -> Dict[str, Any]:
    """Execute pip upgrade for yt-dlp in a subprocess."""
    current_ver = get_current_ytdlp_version()
    cmd = [sys.executable, "-m", "pip", "install", "--upgrade", "yt-dlp"]

    process = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE
    )
    stdout, stderr = await process.communicate()

    success = process.returncode == 0
    return {
        "success": success,
        "previous_version": current_ver,
        "stdout": stdout.decode() if stdout else "",
        "stderr": stderr.decode() if stderr else "",
    }
