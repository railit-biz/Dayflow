// 약관·개인정보처리방침에 들어가는 운영자 정보. 여기 한 곳만 채우면 두 문서에 함께 나온다.
// 확인하지 않은 값을 지어내 적지 않는다. 비어 있으면 두 문서에 "초안" 안내가 뜨고 검색에서 빠진다.
// 저장소와 화면에 공개되는 값이므로 공개해도 되는 정보만 적는다.

export const TERMS_PATH = "/terms";
export const PRIVACY_PATH = "/privacy";

interface LegalInfo {
  /** 상호(사업자등록증 기준) */
  company: string | null;
  representative: string | null;
  businessNumber: string | null;
  /** 통신판매업 신고번호 */
  mailOrderNumber: string | null;
  address: string | null;
  phone: string | null;
  /** 실제로 받을 수 있는 문의 메일 */
  email: string | null;
  privacyOfficer: string | null;
  /** 운영 Supabase 프로젝트의 데이터 보관 국가(Settings → General → Region) */
  databaseCountry: string | null;
  /** 시행일. 예: "2027년 1월 5일" */
  effectiveDate: string | null;
}

export const LEGAL_INFO: LegalInfo = {
  company: "레일릿",
  representative: "김상헌",
  businessNumber: "491-12-02435",
  mailOrderNumber: "2026-성남수정-0751",
  address: "경기도 성남시 수정구 남문로 113번길 4-1, 101호",
  phone: null,
  email: "railit.biz@gmail.com",
  privacyOfficer: "김상헌",
  databaseCountry: "대한민국(서울)",
  effectiveDate: null,
};

export const LEGAL_LABEL: Record<keyof LegalInfo, string> = {
  company: "상호",
  representative: "대표자",
  businessNumber: "사업자등록번호",
  mailOrderNumber: "통신판매업 신고번호",
  address: "주소",
  phone: "전화번호",
  email: "문의 메일",
  privacyOfficer: "개인정보 보호책임자",
  databaseCountry: "데이터 보관 국가",
  effectiveDate: "시행일",
};

/** 아직 정하지 않은 항목의 이름. 비어 있으면 문서가 완성된 것이다. */
export function missingLegalInfo(info: LegalInfo = LEGAL_INFO): string[] {
  return (Object.keys(LEGAL_LABEL) as (keyof LegalInfo)[])
    .filter((key) => !info[key]?.trim())
    .map((key) => LEGAL_LABEL[key]);
}

export const isLegalReady = () => missingLegalInfo().length === 0;

/** 문서 본문용 값. 비어 있으면 무엇이 빠졌는지 그대로 보인다. */
export const legalValue = (key: keyof LegalInfo): string => LEGAL_INFO[key] ?? `[${LEGAL_LABEL[key]} 확인 필요]`;
