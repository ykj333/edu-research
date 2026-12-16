export type Fields = Record<string, string>;
export type Paper = {
  id: string;
  title: string;
  authors: string[];
  year: string;
  doi: string;
  journal: string;
  abstract: string;
  count: number;
  url: string;
  open: boolean;
  type: string;
  tag: string;
  note: string;
  star: boolean;
  values: Fields;
  volume?: string;
  issue?: string;
  page?: string;
  translated?: string;
  summary?: string;
  verified?: boolean;
  names?: { family: string; given: string }[];
};
export type Project = {
  id: string;
  name: string;
  created: string;
  updated: string;
  info: Fields;
  papers: Paper[];
  results: Paper[];
  selected: string[];
  draft: Fields;
  versions: Fields[];
  budget: number;
  queries: string[];
  extra: string[];
  files: string[];
};
export type Activity = {
  id: string;
  project: string;
  kind: string;
  state: string;
  label: string;
  remote: string;
  cost: number;
  created: string;
  payload: string;
};
export const now = () => new Date().toISOString();
export function create(name: string): Project {
  return {
    id: crypto.randomUUID(),
    name,
    created: now(),
    updated: now(),
    info: { 분야: "유아교육", 연구유형: "학술지 논문", 연구방법: "문헌연구" },
    papers: [],
    results: [],
    selected: [],
    draft: {},
    versions: [],
    budget: 0,
    queries: [],
    extra: [],
    files: [],
  };
}
export const fields =
  "연구자|발행 연도|논문 제목|연구 국가|연구 목적|연구 문제|연구 대상|대상 연령|표본 수|연구 방법|연구 설계|독립변인|종속변인|매개변인|조절변인|연구 도구|도구 신뢰도|연구 기간|프로그램 구성|자료 수집|통계 분석|주요 결과|제한점|교육적 시사점|후속 연구|키워드|근거 위치".split(
    "|",
  );
export const topics =
  "유아 놀이,유아 언어교육,유아 수학교육,유아 과학교육,유아 예술교육,유아 사회정서발달,유아 창의성,유아 인성교육,유아 디지털 교육,유아 AI 교육,유아교사 교육,부모교육,유아교육과정,유아 생태환경교육,유아 특수교육".split(
    ",",
  );
export const methods =
  "양적연구 질적연구 혼합연구 실험연구 조사연구 사례연구 실행연구 문헌연구 체계적문헌고찰 메타분석".split(
    " ",
  );
export const types = [
  "연구계획서",
  "학술지 논문",
  "석사학위논문",
  "박사학위논문",
  "문헌연구",
  "연구동향 분석",
  "체계적 문헌고찰",
];
export function outline(p: Project) {
  const t = p.info.연구유형,
    review = /문헌|동향/.test(t);
  return [
    "국문초록",
    "주제어",
    "Ⅰ. 서론",
    "연구의 필요성 및 목적",
    "연구 문제",
    "용어의 정의",
    "Ⅱ. 이론적 배경",
    "주요 개념과 이론",
    "주요 연구 변인",
    "변인 간의 관계",
    "선행연구 고찰",
    "Ⅲ. 연구 방법",
    ...(review
      ? ["검색 전략", "문헌 선정 기준", "자료 추출 및 분석"]
      : ["연구 대상", "연구 도구", "연구 절차", "자료 분석", "연구 윤리"]),
    ...(t === "연구계획서"
      ? ["연구 일정", "기대 효과"]
      : ["Ⅳ. 연구 결과", "Ⅴ. 논의 및 결론", "연구의 제한점과 제언"]),
    "영문초록",
  ];
}
export function merge(a: Paper[], b: Paper[]) {
  let out = [...a];
  const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  for (const item of b)
    if (
      !out.some(
        (x) =>
          x.id === item.id ||
          (item.doi && x.doi.toLowerCase() === item.doi.toLowerCase()) ||
          clean(x.title) === clean(item.title),
      )
    )
      out.push(item);
  return out;
}
export function values(p: Paper) {
  return {
    연구자: p.authors.join(", "),
    "발행 연도": p.year,
    "논문 제목": p.title,
    ...p.values,
  } as Fields;
}
export function textOf(html: string) {
  return html
    .replace(/<\/(p|h\d|li)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&nbsp;", " ")
    .trim();
}
export const pending = (x: Activity) =>
  ["queued", "running", "sending"].includes(x.state);
export const status: Fields = {
  queued: "대기",
  running: "분석 중",
  sending: "전송 중",
  completed: "완료",
  incomplete: "미완료",
  failed: "실패",
  cancelled: "취소됨",
};
export type Reference = {
  id: string;
  entry: string;
  cite: string;
  narrative: string;
};
