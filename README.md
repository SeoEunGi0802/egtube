# egtube (Next-Gen YouTube & Media Downloader Hub)

> **[metube](https://github.com/alexta69/metube)** 를 현대적인 아키텍처로 재설계한 미디어 다운로더 웹 서비스  
> **사용자 회원가입 승인제**와 **YouTube 403/400 Bot 차단 우회 시스템**을 기본 탑재

---

## ✨ 핵심 기능

1. **사용자 가입 승인제 & 접근 통제 (RBAC)**:
   - 일반 사용자는 회원가입 직후 **대기(`PENDING`)** 상태
   - 관리자(`ADMIN`)가 대시보드에서 승인(`APPROVED`)해야 로그인 및 서비스를 이용 가능
   - 관리자는 언제든지 사용자를 **접근 미허가(`SUSPENDED`)** 상태로 변경하여 차단 가능

2. **yt-dlp 403 Forbidden / 400 Bot 차단 우회**:
   - **Player Client 자동 폴백**: 웹 클라이언트 차단 시 `android`, `ios`, `mweb`, `tv_embedded` 등으로 자동 전환
   - **PO Token (Proof of Origin) & Visitor Data**: YouTube Bot 차단 토큰을 UI에서 손쉽게 등록 및 주입
   - **`cookies.txt` 브라우저 업로드 & 관리**: 연령 제한 및 비공개 영상을 안전하게 다운로드
   - **Live In-App Updater**: 관리자 패널에서 클릭 한 번으로 최신 yt-dlp 패키지로 즉시 업그레이드
   - **프록시(Proxy) 및 스마트 3회 재시도** 지원

3. **실시간 다운로드 큐 & 미디어 보관함**:
   - WebSocket 기반의 실시간 다운로드 프로그레스, 속도, ETA 모니터링
   - 최고 화질(Best), 1080p, 720p, MP3(320k), M4A, FLAC 등 다양한 포맷 프리셋 지원
   - 다운로드 완료된 비디오/오디오를 웹 브라우저에서 재생

---

## Docker로 실행하기

### 1. Docker Compose 실행 (권장)
```bash
docker-compose up -d --build
```
브라우저에서 `http://localhost:8080` 으로 접속

### 2. 기본 관리자(Admin) 계정
- **아이디**: `admin`
- **비밀번호**: `admin`
*(최초 로그인 후 비밀번호를 변경하거나, `docker-compose.yml` 환경변수에서 설정 가능)*

---

## 데이터 디렉토리 구조 (Data Persistence)

Docker 컨테이너를 제거 후 다시 기동해도 호스트의 아래 두 디렉토리에 데이터가 영구 보존됩니다.

```
./data/           <--->  /app/data (SQLite DB: egtube.db, cookies.txt, 시스템 설정)
./downloads/      <--->  /app/downloads (다운로드 완료된 비디오/오디오 파일)
```

---

## YouTube 403 Forbidden 오류 해결 가이드

YouTube는 주기적으로 웹 클라이언트의 영상 추출을 차단(`403 Forbidden` / `400 Bad Request`)  
다음 3가지 방법으로 해결 시도

### 1. 관리자 패널에서 Player Client 프리셋 변경
1. `관리자 패널` -> `yt-dlp & 403 우회 설정`으로 이동
2. **Player Client 우선순위**를 `android,ios,web` 또는 `ios,web`으로 변경하고 저장

### 2. `cookies.txt` 업로드
1. 브라우저 확장 프로그램 (예: Chrome의 *Get cookies.txt LOCALLY*)을 설치
2. YouTube에 로그인된 상태에서 `cookies.txt`를 내보내기
3. `관리자 패널` -> `cookies.txt 업로드` 버튼을 눌러 등록

### 3. PO Token (Proof of Origin) 등록
1. YouTube 웹 브라우저 개발자 도구(F12)의 Network 탭에서 `visitor_data` 및 `po_token`을 확인
2. 관리자 패널의 **YouTube PO Token** 입력란에 등록하고 저장

---

## 로컬 개발 환경 실행 방법

### 백엔드 (Python 3.12+)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 프론트엔드 (Node.js 20+)
```bash
cd frontend
npm install
npm run dev
```
프론트엔드 개발 서버(`http://localhost:3000`) 접속 시 백엔드(`http://127.0.0.1:8000`)로 자동 프록시됩니다.

---

## 기술 스택
- **Backend**: Python 3.12, FastAPI, SQLAlchemy 2.0 (Async), aiosqlite, Pydantic V2, yt-dlp, ffmpeg
- **Frontend**: React 18, TypeScript, Vite, TailwindCSS, Lucide Icons, WebSocket
- **Deployment**: Docker, Docker Compose
