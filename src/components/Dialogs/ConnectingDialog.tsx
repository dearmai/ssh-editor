import * as Dialog from '@radix-ui/react-dialog';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useConnectionStore, type ConnectingState } from '../../stores/connectionStore';
import styles from './Dialog.styles';

/** 서버 접속 중 표시 — 어디서 연결을 시작했든 같은 창에서 중단할 수 있다 */
export default function ConnectingDialog() {
  const connecting = useConnectionStore((s) => s.connecting);
  const cancelConnect = useConnectionStore((s) => s.cancelConnect);

  return (
    <Dialog.Root open={connecting !== null} onOpenChange={(open) => !open && cancelConnect()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.content}
          // 연결 폼에서 누른 Enter 가 반복 입력되어 바로 중단되지 않도록 버튼 대신 창에 포커스
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onInteractOutside={(e) => e.preventDefault()}
        >
          <div className={styles.header}>
            <Dialog.Title className={styles.title}>서버에 접속 중</Dialog.Title>
          </div>
          <div className={styles.form}>
            {connecting && <Progress key={connecting.id} state={connecting} />}
            <div className={styles.buttons}>
              <button type="button" className={styles.cancelBtn} onClick={cancelConnect}>
                접속 중단
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Progress({ state }: { state: ConnectingState }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={styles.connectingRow}>
      <Loader2 size={20} className={styles.connectingSpin} />
      <div className={styles.connectingText}>
        <span className={styles.conflictBtnTitle}>{state.profileName}</span>
        <Dialog.Description className={styles.conflictBtnDesc}>{state.address}</Dialog.Description>
      </div>
      <span className={styles.connectingTime}>{seconds}초</span>
    </div>
  );
}
