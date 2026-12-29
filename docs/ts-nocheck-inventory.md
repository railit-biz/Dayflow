# 타입·린트 우회 코드 목록

타입 검사와 린트를 끄는 코드가 어디에 몇 개 있고 무엇이 막는지 적는다. 숫자는 2026-12-29 에 아래 "다시 세기" 명령으로 잰 값이다.

## 지금 상태

| 항목 | 개수 | 막는 설정 |
| --- | --- | --- |
| `@ts-nocheck`·`@ts-ignore` | 0 | ESLint `ban-ts-comment` 가 오류로 막는다 |
| `@ts-expect-error` | 0 | 설명을 붙이면 허용 |
| `any` (명시) | 1 | 없음. `no-explicit-any` 는 꺼져 있다 |
| 암묵적 `any` | 0 | 없음. `tsconfig.json` 의 `noImplicitAny` 가 `false` 다 |
| `as unknown as` | 1 | 없음 |
| `eslint-disable` 주석 | 7 (그중 3개는 필요 없음) | 없음 |

범위는 `src/`·`app/`·`scripts/` 와 루트의 `*.ts` 다. `tests/` 에는 `as unknown as` 가 5건 있다(`home-screen.test.ts` 2, `dialog.test.ts`, `legal.test.ts`, `dashboard-title.test.ts`). `supabase/functions/` 에는 우회 코드가 없지만 `tsc` 와 ESLint 모두 이 폴더를 검사하지 않는다.

### 남아 있는 곳

| 위치 | 내용 | 이유 |
| --- | --- | --- |
| `src/screens/auth/BrandMark.tsx` | props 가 `any` | 정리할 것 |
| `src/data/LedgerProvider.tsx` | RPC 결과를 `as unknown as Txn[]` | `post_due_ledger_rules()` 가 jsonb 를 돌려준다 |
| `src/screens/tools/ImageTools.tsx` | jsx-a11y `no-static-element-interactions`, `click-events-have-key-events` | 끌어다 놓는 영역. 키보드는 안쪽 "파일 선택" 버튼을 쓴다 |
| `src/components/SearchOverlay/SearchOverlay.tsx` | jsx-a11y `click-events-have-key-events`, `no-noninteractive-element-interactions` | 다이얼로그 안 클릭이 배경으로 번지지 않게만 한다 |
| `src/screens/loan/LoanSearch.tsx` | jsx-a11y `no-noninteractive-tabindex` | 좁은 화면에서 상환표를 키보드로 가로 스크롤한다 |
| `src/screens/home/timers/Stopwatch.tsx` | jsx-a11y `no-noninteractive-tabindex` | 랩 기록이 길어지면 키보드로 스크롤한다 |
| `app/layout.tsx`, `app/tools/pdf/page.tsx`, `app/tools/crop/page.tsx` | `react/no-danger` | 켜져 있지 않은 규칙이라 주석이 필요 없다. 지워도 된다 |

## 무엇이 막나

```mermaid
flowchart LR
  A["pnpm typecheck"] --> V["pnpm verify"]
  B["pnpm lint<br/>경고도 실패"] --> V
  C["pnpm test"] --> V
  D["next build<br/>타입 오류면 실패"] --> V
  V --> E["커밋 전에 직접"]
  V --> F["푸시 · PR: verify.yml"]
```

- git hook 은 없다. 커밋 전에는 사람이 `pnpm verify` 를 돌리고, 푸시와 PR 에서는 [verify.yml](../.github/workflows/verify.yml) 이 돌린다.
- `next build` 는 타입만 보고 ESLint 는 돌리지 않는다.
- 빈틈: `/* eslint-disable @typescript-eslint/ban-ts-comment */` 를 먼저 적으면 `@ts-nocheck` 도 통과한다. 필요 없어진 `eslint-disable` 도 자동으로 걸리지 않는다. 리뷰에서 본다.

## 규칙

- `@ts-nocheck` 를 쓰지 않는다. 2026-05-08 에 이 주석 때문에 랜딩의 `ReferenceError` 가 타입 검사에 걸리지 않아 첫 화면이 깨졌다(커밋 69574d1).
- 꼭 필요하면 `@ts-expect-error <사유>` 를 쓴다. 고쳐지면 오류로 알려 준다.
- `eslint-disable-next-line <규칙> -- <사유>` 로 한 줄만 끈다. 파일 전체를 끄지 않는다.

## 다시 세기

레포 루트에서 bash 로 실행한다.

```bash
F=(--include=*.ts --include=*.tsx --exclude-dir=node_modules --exclude-dir=.next)
T=(src app scripts *.ts)
grep -rnE "${F[@]}" '@ts-(nocheck|ignore|expect-error)' "${T[@]}"
grep -rnE "${F[@]}" 'eslint-disable|as unknown as|as never|as any' "${T[@]}"

# 명시적 any 와 암묵적 any. 설정 파일은 바꾸지 않는다.
node_modules/.bin/eslint . --ext .ts,.tsx --rule '{"@typescript-eslint/no-explicit-any":"error"}'
node_modules/.bin/tsc --noEmit --incremental false --noImplicitAny true -p tsconfig.json

# 필요 없는 disable 주석
node_modules/.bin/eslint . --ext .ts,.tsx --report-unused-disable-directives
```

명시적 `any` 1건을 고치면 `no-explicit-any` 와 `noImplicitAny` 를 켤 수 있다.
