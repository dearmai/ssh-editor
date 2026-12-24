import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle } from 'lucide-react';
import { useRef } from 'react';
import { useConfirmStore } from '../../stores/confirmStore';
import { cn } from '../../styles/ui';
import styles from './Dialog.styles';

export default function ConfirmDialog() {
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const current = useConfirmStore((s) => s.current);
  const respond = useConfirmStore((s) => s.respond);

  const open = current !== null;

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && respond(false)}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={cn(styles.content, current?.wide && styles.wideContent)}
          onOpenAutoFocus={(event) => {
            if (current?.focusConfirm) {
              event.preventDefault();
              confirmButtonRef.current?.focus();
            }
          }}
        >
          <div className={styles.header}>
            <Dialog.Title className={styles.title}>
              <AlertTriangle
                size={16}
                style={{ verticalAlign: '-3px', marginRight: 6, color: 'var(--warning)' }}
              />
              {current?.title}
            </Dialog.Title>
          </div>

          <div className={styles.form}>
            <div className={styles.conflictMsg}>{current?.message}</div>

            <div className={styles.buttons}>
              <button className={styles.cancelBtn} onClick={() => respond(false)} autoFocus={!current?.focusConfirm}>
                {current?.cancelLabel ?? '취소'}
              </button>
              <button
                ref={confirmButtonRef}
                className={cn(styles.submitBtn, current?.danger && styles.dangerBtn)}
                onClick={() => respond(true)}
              >
                {current?.confirmLabel ?? '확인'}
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
