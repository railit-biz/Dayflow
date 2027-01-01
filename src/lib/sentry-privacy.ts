// Sentry 로 나가는 이벤트에서 이용자 데이터를 뺀다. 브라우저·서버·edge 설정이 같이 쓴다.
//
// sendDefaultPii: false 만으로는 서버 오류에 요청 본문(서버 액션의 이메일·비밀번호)과 쿠키(로그인 토큰)가,
// 클릭 기록에 aria-label(메모·거래 제목)이 그대로 실린다.
// 보내는 항목을 바꾸면 app/privacy/page.tsx 의 오류 수집 항목도 맞춘다.
import type { init } from "@sentry/nextjs";

type Options = NonNullable<Parameters<typeof init>[0]>;
type SentryEvent = Parameters<NonNullable<Options["beforeSend"]>>[0]
  | Parameters<NonNullable<Options["beforeSendTransaction"]>>[0];

// 화면 요소 표기에서 이용자 글이 들어갈 수 있는 속성. 값에 따옴표가 있을 수 있어 마지막 ] 까지 지운다.
const ELEMENT_LABEL = /\[(?:aria-label|title|alt)=(?:.*\]|.*$)/s;
const URL_PARAMS = /(\/[^\s?#]*)[?#]\S*/g;
// 결제사 주소에는 빌링키와 결제 키가 경로로 들어간다. 스팬에는 주소의 경로만 따로 실리기도 한다.
const TOSS_KEY = /(\/v1\/(?:billing\/(?!authorizations\/)|payments\/(?:orders\/)?))[^\s/?#"']+/g;
const PORTONE_KEY = /(\/billing-keys\/|(?:^|\s|api\.portone\.io)\/payments\/)[^\s/?#"']+/g;
const EMAIL = /[^\s"'<>()=:,]+@[^\s"'<>()=:,]+\.[^\s"'<>()=:,]+/g;
const PRIVATE_KEY = /query|fragment|body|cookie|authorization/i;

function cleanText(text: string): string {
  return text.replace(ELEMENT_LABEL, "").replace(URL_PARAMS, "$1").replace(TOSS_KEY, "$1[키]").replace(PORTONE_KEY, "$1[키]").replace(EMAIL, "[이메일]");
}

function cleanData(data: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(data)) {
    if (PRIVATE_KEY.test(key)) delete data[key];
    else if (typeof value === "string") data[key] = cleanText(value);
  }
}

function cleanEvent<T extends SentryEvent>(event: T): T {
  if (event.request) {
    const { method, url, headers = {} } = event.request;
    event.request = {
      method,
      url: url && cleanText(url),
      headers: Object.fromEntries(Object.entries(headers).filter(([name]) => name.toLowerCase() === "user-agent")),
    };
  }
  if (event.user) event.user = { id: event.user.id };
  if (event.message) event.message = cleanText(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = cleanText(exception.value);
  }
  // Error 가 아닌 값을 던지면 SDK 가 객체 전체를 붙인다. Supabase 오류의 details·hint 에는 저장한 값이 있다.
  const thrown = event.extra?.__serialized__;
  if (event.extra && thrown) {
    event.extra.__serialized__ = { code: (thrown as { code?: unknown }).code };
  }
  for (const context of [event.contexts?.nextjs, event.contexts?.trace?.data]) {
    if (context) cleanData(context);
  }
  return event;
}

export const sentryPrivacy = {
  beforeSend: cleanEvent,
  beforeSendTransaction: cleanEvent,
  beforeSendSpan(span) {
    if (span.description) span.description = cleanText(span.description);
    cleanData(span.data);
    return span;
  },
  beforeBreadcrumb(breadcrumb) {
    if (breadcrumb.category === "console") {
      // 뒤에 붙는 인자는 오류 객체처럼 무엇이든 될 수 있다. 코드에 적은 첫 문구만 남긴다.
      const first: unknown = breadcrumb.data?.arguments?.[0];
      breadcrumb.message = typeof first === "string" ? first : undefined;
      delete breadcrumb.data;
    }
    if (breadcrumb.message) breadcrumb.message = cleanText(breadcrumb.message);
    if (breadcrumb.data) cleanData(breadcrumb.data);
    return breadcrumb;
  },
} satisfies Options;
