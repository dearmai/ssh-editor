export type AuthType = 'password' | 'publicKey' | 'agent';

export interface JumpHost {
  hostname: string;
  port: number;
  username: string;
  authType: AuthType;
  password?: string;
  identityFile?: string;
}

export type ProxyType = 'http' | 'https' | 'socks5';

export interface ProxyConfig {
  type: ProxyType;
  host: string;
  port: number;
  username?: string;
  password?: string;
  /** HTTPS 프록시 인증서 검증 생략 */
  insecure?: boolean;
}

export interface ConnectionProfile {
  id: string;
  name: string;
  hostname: string;
  port: number;
  username: string;
  authType: AuthType;
  password?: string;
  identityFile?: string;
  lastPath?: string;
  /** 즐겨찾기/시작 디렉토리 목록 (첫 번째가 기본 시작 디렉토리) */
  directories?: string[];
  /** 점프 호스트 체인 (앞에서부터 순서대로 경유) */
  jumpHosts?: JumpHost[];
  /** 첫 번째 홉 접속에 사용할 프록시 */
  proxy?: ProxyConfig | null;
  /** SFTP 전용 서버 — 터미널(셸) 기능을 사용하지 않는다 */
  sftpOnly?: boolean;
  /** 터미널·명령 실행을 SFTP와 별도의 SSH 연결로 연다 (한 연결에 채널 하나만 허용하는 서버용) */
  separateSessions?: boolean;
  /** 대용량 파일 열기·보기 모드(tail -f, 서버 검색) 허용. 기본은 꺼짐 */
  largeFileView?: boolean;
  /** 서버 구분 색 ('#rrggbb'). 읽을 때는 utils/serverColor 의 serverColor() 사용 */
  color?: string | null;
}

export interface PingInfo {
  /** 서버 UTC epoch (초) */
  epoch: number;
  /** 서버 타임존 오프셋 (분) */
  tzOffsetMinutes: number;
  /** 왕복 지연 (ms) */
  pingMs: number;
}

export interface SshConfigHost {
  alias: string;
  hostname: string;
  user?: string;
  port?: number;
  identityFile?: string;
  proxyJump?: string;
}

export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  modified?: number;
  permissions?: number;
}

export interface FileStat {
  size: number;
  mtime?: number;
}

export interface ProbeResult {
  size: number;
  isBinary: boolean;
}

export type ArchiveFormat = 'zip' | 'targz' | 'tarxz';

export interface TransferProgressEvent {
  id: string;
  transferred: number;
  total: number;
  status: 'active' | 'done' | 'canceled' | 'error';
  error?: string;
  speed: number; // 바이트/초
}

export interface EditorTab {
  /** 실제 읽기·저장에 사용하는 인코딩 (BOM 포함 여부도 보존) */
  encoding?: string;
  id: string; // `${connectionId}:${remotePath}`
  connectionId: string;
  remotePath: string;
  fileName: string;
  content: string;
  /** 편집 불가 보기 탭 (대용량·바이너리) */
  viewMode?: boolean;
  /** 보기 탭 종류: log=원격 tail 보기, paged=로컬 구간 보기, hex=Hex 보기 (생략 시 log) */
  viewer?: 'log' | 'paged' | 'hex';
  /** eco: 내용을 메모리에서 해제한 상태 — 다시 보이면 파일에서 새로 읽는다 */
  unloaded?: boolean;
  /** 마지막으로 화면에 보인 시각 (eco 해제 순서) */
  lastActive?: number;
  /** 대용량 파일의 일부 구간만 편집하는 탭 — 저장 시 원본의 [start, end) 를 바꿔 끼운다 */
  segment?: { start: number; end: number; startLine: number; size: number; mtime?: number };
  isDirty: boolean;
  /** 편집하거나 명시적으로 유지하기 전에는 다른 파일을 열 때 교체되는 임시 탭 */
  isPreview?: boolean;
  language: string;
  /** 마지막으로 읽거나 저장한 시점의 원격 파일 mtime/size (외부 변경 감지용) */
  baseMtime?: number;
  baseSize?: number;
  /** 사용자가 이미 "무시"한 외부 변경의 mtime (같은 변경을 반복해서 묻지 않기 위함) */
  seenMtime?: number;
  /** 자동 줄바꿈 (파일별 설정, 기본 off) */
  wordWrap?: boolean;
  /** 마크다운 미리보기 모드 (.md 파일에서만 사용, 기본 off) */
  previewMode?: boolean;
}

export interface TerminalSessionInfo {
  id: string;
  connectionId: string;
  title: string;
  /** 터미널 개별 테마 오버라이드 (비영속). 없으면 앱 테마를 따름 */
  theme?: 'dark' | 'light';
}

export interface ActiveConnection {
  sessionId: string;
  profile: ConnectionProfile;
}

export interface StartupArgs {
  host: string;
  username?: string;
  path?: string;
  profileId?: string;
}

export interface TerminalDataEvent {
  terminalId: string;
  data: string; // Base64
}

/** 원격 셸 종료 통지 (진단 정보 포함) */
export interface TerminalExitEvent {
  terminalId: string;
  exitStatus: number | null;
  exitSignal: string | null;
  /** 종료 직전 출력 끝부분 (최대 2KB) */
  outputTail: string;
}
