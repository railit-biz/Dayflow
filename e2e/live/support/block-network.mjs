// 앱 서버 프로세스에 --import 로 먼저 불러와 바깥으로 나가는 fetch 를 막는다. 앱 코드는 바꾸지 않는다.
// 포트원과 구글 API 주소는 앱 코드에 고정돼 있어 같은 경로의 가짜 서버로 돌리고, 그 밖의 바깥 주소는 실패시킨다.
const backend = process.env.E2E_BACKEND_URL;
if (!backend) throw new Error("E2E_BACKEND_URL 이 없습니다.");

const FAKES = {
  "https://api.portone.io": "/portone",
  "https://oauth2.googleapis.com": "/google",
  "https://www.googleapis.com": "/google",
};
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const original = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (LOCAL.has(url.hostname)) return original(input, init);
  const fake = FAKES[url.origin];
  if (fake) {
    const target = `${backend}${fake}${url.pathname}${url.search}`;
    return original(input instanceof Request ? new Request(target, input) : target, init);
  }
  const message = `앱 서버의 바깥 요청 ${url.origin}${url.pathname}`;
  await original(`${backend}/__test/unexpected`, { method: "POST", body: JSON.stringify({ message }) });
  throw new TypeError(message);
};
