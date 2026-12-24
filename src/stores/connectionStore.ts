import { create } from 'zustand';
import { message } from '@tauri-apps/plugin-dialog';
import { confirmUnsavedChanges } from '../utils/confirmUnsavedChanges';
import { parseProxyJump } from '../utils/proxyJump';
import {
  deleteProfile,
  getActiveConnections,
  loadProfiles,
  loadSshConfig,
  saveProfile,
  sshCancelConnect,
  sshConnect,
  sshDisconnect,
  sshHealthCheck,
  sshReconnect,
  sshFileAccess,
} from '../ipc/commands';
import type { ActiveConnection, ConnectionProfile, SshConfigHost } from '../types';
import { log } from './logStore';
import { useEditorStore } from './editorStore';
import { useFileTreeStore } from './fileTreeStore';
import { useTerminalStore } from './terminalStore';

/** 끊긴 연결 복구 다이얼로그 상태 */
export interface ReconnectState {
  sessionId: string;
  profileName: string;
  /** 'reconnecting': 자동 재접속 시도 중 / 'failed': 5초 내 실패 → 사용자 선택 대기 */
  phase: 'reconnecting' | 'failed';
}

/** 진행 중인 최초 접속 */
export interface ConnectingState {
  id: string;
  profileId: string;
  profileName: string;
  address: string;
}

/** 사용자가 접속을 중단했을 때 connect() 가 던지는 오류 — 화면에 실패로 표시하지 않는다 */
export class ConnectCancelledError extends Error {
  constructor() {
    super('접속을 중단했습니다.');
  }
}

/** 진행 중인 접속의 connect() 를 즉시 끝내는 함수 */
let abortConnect: (() => void) | null = null;

const RECONNECT_TIMEOUT_MS = 5000;
const pendingDisconnects = new Set<string>();

interface ConnectionStore {
  profiles: ConnectionProfile[];
  sshConfigHosts: SshConfigHost[];
  activeConnections: ActiveConnection[];
  selectedSessionId: string | null;
  isLoading: boolean;
  error: string | null;
  /** 끊긴 연결 복구 다이얼로그 상태 (null이면 닫힘) */
  reconnect: ReconnectState | null;
  /** 접속 중 다이얼로그 상태 (null이면 닫힘) */
  connecting: ConnectingState | null;

  loadAll: () => Promise<void>;
  addProfile: (profile: ConnectionProfile) => Promise<void>;
  updateProfile: (profile: ConnectionProfile) => Promise<void>;
  removeProfile: (id: string) => Promise<void>;
  /** startPath: 이 세션이 열릴 시작 경로 (기본 터미널의 cwd로도 사용) */
  connect: (profile: ConnectionProfile, startPath?: string) => Promise<string>;
  /** 진행 중인 접속 중단 */
  cancelConnect: () => void;
  connectFromSshConfig: (host: SshConfigHost) => Promise<string>;
  /** 미저장 파일 확인 후 연결 해제. 취소/저장 실패 시 false를 반환하고 상태를 유지한다. */
  disconnect: (sessionId: string) => Promise<boolean>;
  setSelectedSession: (id: string | null) => void;
  refreshActiveConnections: () => Promise<void>;
  /** 활성 연결의 시작 디렉토리 목록을 갱신하고 프로필에 영속화 */
  saveActiveDirectories: (sessionId: string, directories: string[]) => Promise<void>;

  /** 활성 연결들의 생존을 점검하고, 끊긴 연결이 있으면 자동 재접속을 시도한다 (창 복귀 시 호출) */
  checkConnections: () => Promise<void>;
  /** 끊긴 세션을 5초 제한으로 재접속 시도. 실패 시 다이얼로그를 'failed'로 전환 */
  attemptReconnect: (sessionId: string) => Promise<void>;
  /** 재접속 다이얼로그에서의 사용자 선택 처리 ('retry' 재시도 / 'close' 세션 종료) */
  resolveReconnect: (action: 'retry' | 'close') => Promise<void>;
}

export const useConnectionStore = create<ConnectionStore>((set, get) => ({
  profiles: [],
  sshConfigHosts: [],
  activeConnections: [],
  selectedSessionId: null,
  isLoading: false,
  error: null,
  reconnect: null,
  connecting: null,

  loadAll: async () => {
    set({ isLoading: true, error: null });
    try {
      const [profiles, sshConfigHosts, activeConnections] = await Promise.all([
        loadProfiles(),
        loadSshConfig(),
        getActiveConnections(),
      ]);
      set({ profiles, sshConfigHosts, activeConnections });
    } catch (e) {
      set({ error: String(e) });
    } finally {
      set({ isLoading: false });
    }
  },

  addProfile: async (profile) => {
    await saveProfile(profile);
    const profiles = await loadProfiles();
    set({ profiles });
  },

  updateProfile: async (profile) => {
    await saveProfile(profile);
    const profiles = await loadProfiles();
    // 대용량 파일 열기와 색상은 화면에서만 쓰므로 재접속 없이 연결 중인 서버에도 바로 적용한다.
    set((state) => ({
      profiles,
      activeConnections: state.activeConnections.map((c) =>
        c.profile.id === profile.id
          ? { ...c, profile: { ...c.profile, largeFileView: profile.largeFileView, color: profile.color } }
          : c
      ),
    }));
  },

  removeProfile: async (id) => {
    await deleteProfile(id);
    set((state) => ({ profiles: state.profiles.filter((p) => p.id !== id) }));
  },

  connect: async (profile, startPath) => {
    if (get().connecting) throw new Error('다른 서버에 접속하는 중입니다.');
    const id = crypto.randomUUID();
    let cancelled = false;
    const aborted = new Promise<never>((_, reject) => {
      abortConnect = () => {
        cancelled = true;
        reject(new ConnectCancelledError());
      };
    });
    const address = `${profile.username ? `${profile.username}@` : ''}${profile.hostname}:${profile.port}`;
    set({
      isLoading: true,
      error: null,
      connecting: { id, profileId: profile.id, profileName: profile.name, address },
    });
    log.info(`연결 시도: ${profile.username}@${profile.hostname}:${profile.port}`);
    try {
      const pending = sshConnect(profile, id);
      // 중단 요청보다 접속 완료가 먼저였다면 남은 세션을 정리한다
      pending
        .then((sid) => (cancelled ? sshDisconnect(sid) : undefined))
        .catch(() => {});
      const sessionId = await Promise.race([pending, aborted]);
      set((state) => ({
        activeConnections: [
          ...state.activeConnections,
          { sessionId, profile },
        ],
        selectedSessionId: sessionId,
      }));
      log.info(`연결됨: ${profile.name} (${profile.hostname})`);
      sshFileAccess(sessionId)
        .then((mode) => {
          if (mode !== 'sftp') {
            log.warn(`SFTP 서브시스템 사용 불가 — 셸 명령으로 파일 접근 (${mode}): ${profile.hostname}`);
          }
        })
        .catch(() => {});
      // 최초 접속 시 기본 터미널 1개 생성 (세션 시작 경로에서 시작). SFTP 전용 서버는 셸이 없으므로 생략
      if (profile.sftpOnly) {
        log.info(`SFTP 전용 서버 — 터미널을 사용하지 않습니다: ${profile.name}`);
      } else {
        const base = startPath ?? profile.directories?.[0] ?? profile.lastPath;
        useTerminalStore
          .getState()
          .createSession(sessionId, '터미널', base)
          .catch((e) => log.warn(`기본 터미널 생성 실패: ${e}`));
      }
      return sessionId;
    } catch (e) {
      if (e instanceof ConnectCancelledError) {
        log.warn(`접속 중단: ${profile.name} (${profile.hostname})`);
        throw e;
      }
      set({ error: String(e) });
      log.error(`연결 실패: ${profile.hostname} — ${e}`);
      throw e;
    } finally {
      abortConnect = null;
      set({ isLoading: false, connecting: null });
    }
  },

  cancelConnect: () => {
    const current = get().connecting;
    if (!current || !abortConnect) return;
    abortConnect();
    sshCancelConnect(current.id).catch((e) => log.warn(`접속 중단 요청 실패: ${String(e)}`));
  },

  connectFromSshConfig: async (host) => {
    const profile: ConnectionProfile = {
      id: `ssh-config:${host.alias}`,
      name: host.alias,
      hostname: host.hostname,
      port: host.port ?? 22,
      username: host.user ?? '',
      authType: host.identityFile ? 'publicKey' : 'agent',
      identityFile: host.identityFile,
      jumpHosts: parseProxyJump(host.proxyJump, get().sshConfigHosts),
    };
    return get().connect(profile);
  },

  disconnect: async (sessionId) => {
    if (pendingDisconnects.has(sessionId)) return false;
    const conn = get().activeConnections.find((c) => c.sessionId === sessionId);
    if (!conn) return false;
    pendingDisconnects.add(sessionId);
    try {
      const approved = await confirmUnsavedChanges({
        title: `서버 연결 해제 — ${conn.profile.name}`,
        countDirty: () => Object.values(useEditorStore.getState().tabsById)
          .filter((tab) => tab.connectionId === sessionId && tab.isDirty).length,
        saveDirtyTabs: () => useEditorStore.getState().saveDirtyTabs(sessionId),
        message,
      });
      if (!approved) return false;

      // 확인을 마친 뒤에만 해당 서버의 파일 탭 · 터미널 · 파일 트리를 정리한다.
      useEditorStore.getState().closeConnectionTabs(sessionId);
      await useTerminalStore.getState().closeConnectionSessions(sessionId).catch(() => {});
      useFileTreeStore.getState().clearConnection(sessionId);
      await sshDisconnect(sessionId);
      set((state) => ({
        activeConnections: state.activeConnections.filter((c) => c.sessionId !== sessionId),
        selectedSessionId:
          state.selectedSessionId === sessionId ? null : state.selectedSessionId,
      }));
      log.warn(`연결 해제: ${conn.profile.name} (${conn.profile.hostname})`);
      return true;
    } catch (e) {
      set({ error: String(e) });
      log.error(`연결 해제 실패: ${conn.profile.name} — ${e}`);
      return false;
    } finally {
      pendingDisconnects.delete(sessionId);
    }
  },

  setSelectedSession: (id) => set({ selectedSessionId: id }),

  refreshActiveConnections: async () => {
    const activeConnections = await getActiveConnections();
    set({ activeConnections });
  },

  saveActiveDirectories: async (sessionId, directories) => {
    const conn = get().activeConnections.find((c) => c.sessionId === sessionId);
    if (!conn) return;
    const updated: ConnectionProfile = { ...conn.profile, directories };

    // 활성 연결 스냅샷 + 저장된 프로필 목록 즉시 갱신
    set((state) => ({
      activeConnections: state.activeConnections.map((c) =>
        c.sessionId === sessionId ? { ...c, profile: updated } : c
      ),
      profiles: state.profiles.some((p) => p.id === updated.id)
        ? state.profiles.map((p) => (p.id === updated.id ? updated : p))
        : state.profiles,
    }));

    // 프로필에 영속화 (upsert)
    try {
      await saveProfile(updated);
      log.info(`시작 디렉토리 저장: ${updated.name} (${directories.length}개)`);
    } catch (e) {
      log.warn(`시작 디렉토리 저장 실패: ${e}`);
    }
  },

  checkConnections: async () => {
    // 이미 복구 다이얼로그가 떠 있으면 중복 점검하지 않음
    if (get().reconnect) return;
    for (const c of get().activeConnections) {
      const alive = await sshHealthCheck(c.sessionId).catch(() => false);
      // 점검 도중 다른 흐름이 다이얼로그를 띄웠으면 중단
      if (get().reconnect) return;
      if (!alive) {
        await get().attemptReconnect(c.sessionId);
        return; // 한 번에 하나씩 처리 (성공/종료 후 이어서 재점검)
      }
    }
  },

  attemptReconnect: async (sessionId) => {
    const conn = get().activeConnections.find((c) => c.sessionId === sessionId);
    if (!conn) {
      set({ reconnect: null });
      return;
    }
    const profileName = conn.profile.name;
    set({ reconnect: { sessionId, profileName, phase: 'reconnecting' } });
    log.warn(`연결 끊김 감지 — 재접속 시도: ${profileName}`);

    const ok = await Promise.race([
      sshReconnect(sessionId).then(() => true).catch(() => false),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), RECONNECT_TIMEOUT_MS)),
    ]);

    if (ok) {
      set({ reconnect: null });
      log.info(`재접속 성공: ${profileName}`);
      // 열린 디렉토리 새로고침 + 죽은 터미널 재생성
      await useFileTreeStore.getState().refreshConnection(sessionId).catch(() => {});
      await useTerminalStore.getState().recreateConnectionSessions(sessionId).catch(() => {});
      // 다른 끊긴 연결이 있으면 이어서 점검
      get().checkConnections();
    } else {
      set({ reconnect: { sessionId, profileName, phase: 'failed' } });
      log.error(`재접속 실패 (${RECONNECT_TIMEOUT_MS / 1000}초 초과): ${profileName}`);
    }
  },

  resolveReconnect: async (action) => {
    const r = get().reconnect;
    if (!r) return;
    if (action === 'retry') {
      await get().attemptReconnect(r.sessionId);
      return;
    }
    // 'close'도 동일한 미저장 확인을 거친다. 취소하면 복구 다이얼로그와 파일을 유지한다.
    const { sessionId, profileName } = r;
    if (!(await get().disconnect(sessionId))) return;
    if (get().reconnect?.sessionId === sessionId) set({ reconnect: null });
    log.warn(`세션 종료: ${profileName}`);
    // 남은 연결 재점검
    get().checkConnections();
  },
}));
