// SSH Editor 라이선스 키 생성기. src-tauri/src/license.rs 와 같은 알고리즘을 사용한다.
//   node scripts/license.mjs --init                                  LICENSE_SECRET 생성 (처음 한 번)
//   node scripts/license.mjs --machine XXXX-XXXX --expires YYYY-MM-DD [--serial N]
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const epoch = Date.UTC(2025, 0, 1);
const day = 86_400_000;

/** 기기 고유 ID → 8자리 기기 코드 (앱이 화면에 보여주는 값과 같다) */
export function machineCode(id) {
  const digest = createHash('sha256').update(`ssh-editor-machine-v1:${id.trim().toLowerCase()}`).digest();
  let value = digest.subarray(0, 5).reduce((total, byte) => total * 256n + BigInt(byte), 0n);
  let code = '';
  for (let index = 0; index < 8; index += 1) {
    code = alphabet[Number(value & 31n)] + code;
    value >>= 5n;
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** 대소문자, 하이픈, 공백, 헷갈리는 문자(O, I, L)를 정리한다. */
export function normalizeMachine(input) {
  const code = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (code.length !== 8 || [...code].some((character) => !alphabet.includes(character))) {
    throw new Error(`기기 코드 형식이 올바르지 않습니다: ${input} (예: 7K3M-Q9TX)`);
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function dayNumber(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '');
  const time = match && Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (!match || new Date(time).toISOString().slice(0, 10) !== text) {
    throw new Error(`만료일은 YYYY-MM-DD 형식으로 입력하세요: ${text ?? ''}`);
  }
  return Math.round((time - epoch) / day);
}

export function issueKey(secret, machine, serial, expiry) {
  const head = Buffer.alloc(4);
  head.writeUInt16BE(serial, 0);
  head.writeUInt16BE(expiry, 2);
  const tag = createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from('ssh-editor-license-v1|'), head, Buffer.from(`|${machine}`)]))
    .digest()
    .subarray(0, 12);
  const hex = Buffer.concat([head, tag]).toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function readSecret() {
  if (process.env.LICENSE_SECRET) return process.env.LICENSE_SECRET;
  for (const name of ['.env', '.envrc']) {
    const file = new URL(name, root);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?LICENSE_SECRET=(.*)$/.exec(line);
      if (match) return match[1].trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

function initSecret() {
  if (readSecret()) throw new Error('LICENSE_SECRET이 이미 설정되어 있습니다. 바꾸면 기존 라이선스 키가 모두 무효가 됩니다.');
  const file = new URL('.env', root);
  const text = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const prefix = text && !text.endsWith('\n') ? '\n' : '';
  appendFileSync(file, `${prefix}LICENSE_SECRET=${randomBytes(32).toString('hex')}\n`);
  console.log('.env에 LICENSE_SECRET을 생성했습니다. 이 값을 안전한 곳에 백업하세요. 잃어버리면 기존 키와 호환되는 키를 만들 수 없습니다.');
}

function option(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function main(args) {
  if (args.includes('--init')) {
    initSecret();
    return;
  }
  const secret = readSecret();
  if (secret.length < 16) throw new Error('LICENSE_SECRET이 없거나 16자 미만입니다. make license-secret 으로 먼저 생성하세요.');
  const machine = normalizeMachine(option(args, '--machine') ?? '');
  const expires = option(args, '--expires');
  const expiry = dayNumber(expires);
  // 앱은 UTC 날짜로 만료를 판정한다
  const today = Math.floor((Date.now() - epoch) / day);
  if (expiry < today) throw new Error(`만료일이 이미 지났습니다: ${expires}`);
  if (expiry > 0xffff) throw new Error('만료일이 너무 멉니다.');
  const serialText = option(args, '--serial');
  const serial = serialText === undefined ? randomInt(0, 0x10000) : Number(serialText);
  if (!Number.isInteger(serial) || serial < 0 || serial > 0xffff) throw new Error('발급 번호는 0~65535 사이 정수여야 합니다.');
  const key = issueKey(secret, machine, serial, expiry);
  console.log(`기기 코드   ${machine}`);
  console.log(`만료일     ${expires}`);
  console.log(`발급 번호   ${serial}`);
  console.log(`라이선스 키 ${key}`);
  console.log('\n앱의 라이선스 화면에 키를 입력하거나, 실행 파일 옆(macOS는 .app 옆)의 ssh-editor.lic 파일에 키를 저장하세요.');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
