/** TOML 문법 하이라이트 — Monaco 내장 언어가 없어 커스텀 Monarch 토크나이저 등록 */

interface MonacoLike {
  languages: {
    getLanguages: () => { id: string }[];
    register: (l: {
      id: string;
      extensions?: string[];
      filenames?: string[];
      aliases?: string[];
    }) => void;
    setMonarchTokensProvider: (id: string, def: unknown) => void;
    setLanguageConfiguration: (id: string, cfg: unknown) => void;
  };
}

let registered = false;

export function registerTomlLanguage(monaco: MonacoLike) {
  if (registered) return;
  registered = true;

  // 다른 곳에서 이미 id만 등록돼 있어도 토크나이저는 우리가 설정
  if (!monaco.languages.getLanguages().some((l) => l.id === 'toml')) {
    monaco.languages.register({
      id: 'toml',
      extensions: ['.toml'],
      filenames: ['Cargo.lock', 'Pipfile', 'poetry.lock', 'uv.lock'],
      aliases: ['TOML', 'toml'],
    });
  }

  monaco.languages.setLanguageConfiguration('toml', {
    comments: { lineComment: '#' },
    brackets: [
      ['{', '}'],
      ['[', ']'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"', notIn: ['string'] },
      { open: "'", close: "'", notIn: ['string'] },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
    ],
  });

  monaco.languages.setMonarchTokensProvider('toml', {
    defaultToken: '',
    tokenPostfix: '.toml',
    tokenizer: {
      root: [
        { include: '@whitespace' },
        // 테이블 헤더 [table] / [[array.of.tables]] (쉼표 없는 키 경로만)
        [/^(\s*)(\[\[)([\w\-."' ]+)(\]\])/, ['', 'delimiter.bracket', 'type', 'delimiter.bracket']],
        [/^(\s*)(\[)([\w\-."' ]+)(\])/, ['', 'delimiter.bracket', 'type', 'delimiter.bracket']],
        // 키 (bare / 따옴표, 점 구분 포함) — 뒤에 . 또는 = 가 오는 경우
        // (3.14 같은 부동소수를 키로 오인하지 않도록 . 뒤에 숫자가 오면 제외)
        [/[A-Za-z0-9_-]+(?=\s*(?:=|\.\s*[A-Za-z_"'-]))/, 'attribute.name'],
        [/"(?:[^"\\]|\\.)*"(?=\s*[.=])/, 'attribute.name'],
        [/'[^']*'(?=\s*[.=])/, 'attribute.name'],
        [/=/, 'delimiter'],
        [/[.,]/, 'delimiter'],
        [/[{}[\]]/, 'delimiter.bracket'],
        { include: '@literal' },
      ],

      literal: [
        // 문자열 (여러 줄 먼저)
        [/"""/, { token: 'string.quote', next: '@mlBasic' }],
        [/'''/, { token: 'string.quote', next: '@mlLiteral' }],
        [/"/, { token: 'string.quote', next: '@basic' }],
        [/'/, { token: 'string.quote', next: '@literalStr' }],
        // 날짜/시간 (RFC 3339)
        [/\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?/, 'number.date'],
        [/\d{2}:\d{2}:\d{2}(?:\.\d+)?/, 'number.date'],
        // 불리언
        [/\b(?:true|false)\b/, 'keyword'],
        // 특수 부동소수
        [/[+-]?(?:inf|nan)\b/, 'number.float'],
        // 정수 (16/8/2진)
        [/0x[0-9A-Fa-f](?:_?[0-9A-Fa-f])*/, 'number.hex'],
        [/0o[0-7](?:_?[0-7])*/, 'number.octal'],
        [/0b[01](?:_?[01])*/, 'number.binary'],
        // 부동소수 / 정수
        [/[+-]?\d(?:_?\d)*(?:\.\d(?:_?\d)*)?(?:[eE][+-]?\d(?:_?\d)*)?/, 'number'],
      ],

      basic: [
        [/[^"\\]+/, 'string'],
        [/\\(?:[btnfr"\\]|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"/, { token: 'string.quote', next: '@pop' }],
      ],
      literalStr: [
        [/[^']+/, 'string'],
        [/'/, { token: 'string.quote', next: '@pop' }],
      ],
      mlBasic: [
        [/[^"\\]+/, 'string'],
        [/\\(?:[btnfr"\\]|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})/, 'string.escape'],
        [/\\\s*$/, 'string.escape'],
        [/\\./, 'string.escape.invalid'],
        [/"""/, { token: 'string.quote', next: '@pop' }],
        [/"/, 'string'],
      ],
      mlLiteral: [
        [/[^']+/, 'string'],
        [/'''/, { token: 'string.quote', next: '@pop' }],
        [/'/, 'string'],
      ],

      whitespace: [
        [/[ \t\r\n]+/, ''],
        [/#.*$/, 'comment'],
      ],
    },
  });
}
