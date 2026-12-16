import { useState } from "react";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { Star, Search, Plus, Sparkles } from "lucide-react";
import { UI } from "./client";
import { Paper, fields, values, topics, methods, Fields, merge } from "./model";
function Import({ ui, translate = false }: { ui: UI; translate?: boolean }) {
  const { logs, p, change } = ui;
  const job = logs.find(
    (x) =>
      x.state === "completed" &&
      x.label === (translate ? "번역 및 요약" : "선행연구 분석"),
  );
  if (!job) return null;
  function apply() {
    const text = prompt(
      "최신 결과를 검토하고 JSON 배열을 적용하세요. 일치하는 ID만 반영됩니다.",
      job!.payload,
    );
    if (!text) return;
    try {
      const rows: Fields[] = JSON.parse(
        text.slice(text.indexOf("["), text.lastIndexOf("]") + 1),
      );
      let n = 0;
      const papers = p.papers.map((x) => {
        const row = rows.find((r) => r.id === x.id);
        if (!row) return x;
        n++;
        const data = Object.fromEntries(
          Object.entries(row).filter(
            ([k, v]) =>
              typeof v === "string" &&
              (translate
                ? ["summary", "translated"]
                : [...fields, ...p.extra]
              ).includes(k),
          ),
        );
        return translate
          ? { ...x, ...data }
          : { ...x, values: { ...x.values, ...data } };
      });
      if (!n) throw Error();
      change({ papers });
      alert(n + "편을 반영했습니다.");
    } catch {
      alert("형식이나 ID가 맞지 않습니다. AI 작업에서 결과를 확인하세요.");
    }
  }
  return (
    <button className="outline" onClick={apply}>
      최근 {job.label} 결과 검토·적용
    </button>
  );
}
export function LibraryView(ui: UI & { search: boolean }) {
  const { p, search, change, edit, go, task } = ui;
  const [filters, set] = useState<Fields>({}),
    [selected, choose] = useState<string[]>([]);
  const ids = search ? selected : p.selected;
  const mark = search ? choose : (selected: string[]) => change({ selected });
  const papers = search ? p.results : p.papers;
  const shown = papers
    .filter(
      (x) =>
        ["검색", "연구 대상", "연구 방법", "자료 유형"].every(
          (k) =>
            !filters[k] ||
            (k === "자료 유형" ? x.type : JSON.stringify(x))
              .toLowerCase()
              .includes(filters[k].toLowerCase()),
        ) &&
        (!filters.star || x.star),
    )
    .sort((a, b) =>
      filters.sort === "최신순"
        ? +b.year - +a.year
        : filters.sort === "인용순"
          ? b.count - a.count
          : 0,
    );
  const chosen = papers.filter((x) => ids.includes(x.id));
  function store(rows: Paper[]) {
    const next = merge(p.papers, rows);
    change({
      papers: next,
      selected: [
        ...new Set([
          ...p.selected,
          ...next.slice(p.papers.length).map((x) => x.id),
        ]),
      ],
    });
  }
  return (
    <section className="card stack">
      <div className="row">
        <h2>
          {search ? "검색 결과" : "보관 문헌"} {shown.length}편
        </h2>
        <small>선택 {chosen.length}편</small>
        <button onClick={() => mark(shown.map((x) => x.id))}>전체 선택</button>
        <button onClick={() => mark([])}>선택 해제</button>
        {search ? (
          <button
            disabled={!chosen.length}
            className="primary"
            onClick={() => {
              store(chosen);
              go(4);
            }}
          >
            선택 저장
          </button>
        ) : (
          <>
            <button onClick={() => go(5)} className="primary">
              분석표 열기
            </button>
            <button
              onClick={() =>
                task(
                  "번역 및 요약",
                  "각 문헌의 제목 번역과 초록 요약을 JSON 배열로만 출력. 각 객체에 id 원문 그대로, translated, summary 세 문자열 필드 사용.",
                )
              }
            >
              <Sparkles />
              번역 및 요약
            </button>
            <Import ui={ui} translate />
          </>
        )}
      </div>
      <div className="row filters">
        {["검색", "연구 대상", "연구 방법", "자료 유형"].map((k) => (
          <input
            key={k}
            placeholder={k + " 필터"}
            aria-label={k}
            onChange={(e) => set({ ...filters, [k]: e.target.value })}
          />
        ))}
        <select onChange={(e) => set({ ...filters, sort: e.target.value })}>
          <option>기본순</option>
          <option>최신순</option>
          <option>인용순</option>
        </select>
        {!search && (
          <button
            onClick={() => set({ ...filters, star: filters.star ? "" : "1" })}
          >
            <Star fill={filters.star ? "orange" : "none"} />
            북마크
          </button>
        )}
      </div>
      <small>
        결과 내 텍스트 필터 · 대상과 연구 방법은 초록 및 보유 기록의 단어로
        찾습니다.
      </small>
      {!shown.length && (
        <div className="empty">
          <Search />
          {search ? (
            "검색어를 입력하거나 필터를 조정하세요."
          ) : (
            <button onClick={() => go(3)}>논문 검색으로 이동</button>
          )}
        </div>
      )}
      {shown.map((x) => (
        <section className="paper stack" key={x.id}>
          <div className="row">
            <input
              type="checkbox"
              aria-label={x.title}
              checked={ids.includes(x.id)}
              onChange={(e) =>
                mark(
                  e.target.checked
                    ? [...ids, x.id]
                    : ids.filter((k) => k !== x.id),
                )
              }
            />
            <b className="grow">{x.title}</b>
            {search ? (
              <button
                className="outline"
                disabled={merge(p.papers, [x]).length === p.papers.length}
                onClick={() => store([x])}
              >
                {merge(p.papers, [x]).length === p.papers.length
                  ? "저장됨"
                  : "저장"}
              </button>
            ) : (
              <button
                aria-label="북마크"
                onClick={() => edit(x.id, { star: !x.star })}
              >
                <Star fill={x.star ? "orange" : "none"} />
              </button>
            )}
          </div>
          <small>
            {x.authors.join(", ")} · {x.year} · {x.journal} · 인용 {x.count}회{" "}
            {x.open ? "· 공개" : ""} · {x.type}
          </small>
          {x.translated && <b>{x.translated}</b>}
          {x.summary && <p>{x.summary}</p>}
          <div className="row">
            {x.doi && (
              <a
                target="_blank"
                rel="noreferrer"
                href={"https://doi.org/" + x.doi}
              >
                {x.doi}
              </a>
            )}
            {x.url && (
              <a target="_blank" rel="noreferrer" href={x.url}>
                원문 보기
              </a>
            )}
            <small>
              {x.abstract ? "초록 제공" : "서지정보만 제공"} · {x.id}
            </small>
          </div>
          <details>
            <summary>초록 및 관련성 확인</summary>
            <p>{x.abstract || "초록 미제공"}</p>
            <button
              onClick={() =>
                task(
                  "관련성 검토",
                  "연구 주제와의 관련성을 근거와 함께 제시하고 한국어 제목과 요약을 작성.",
                  "papers",
                  [x],
                )
              }
            >
              관련성·요약 요청
            </button>
          </details>
          {!search && (
            <div className="row">
              <input
                placeholder="태그"
                value={x.tag}
                onChange={(e) => edit(x.id, { tag: e.target.value })}
              />
              <input
                className="grow"
                placeholder="연구 메모"
                value={x.note}
                onChange={(e) => edit(x.id, { note: e.target.value })}
              />
              <button
                onClick={() => {
                  if (confirm("라이브러리에서 제거할까요?"))
                    change({
                      papers: p.papers.filter((v) => v.id !== x.id),
                      selected: ids.filter((k) => k !== x.id),
                    });
                }}
              >
                제거
              </button>
            </div>
          )}
        </section>
      ))}
    </section>
  );
}
export function Research(ui: UI & { tab: number }) {
  const { p, tab, go, change, task } = ui;
  const [focus, set] = useState<Paper>();
  const chosen = p.papers.filter((x) => p.selected.includes(x.id));
  const columns = [...fields, ...p.extra];
  const select = (k: string, list: string[]) => (
    <label>
      {k}
      <select
        value={p.info[k]}
        onChange={(e) => change({ info: { ...p.info, [k]: e.target.value } })}
      >
        {list.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  if (tab === 2 || tab === 8) {
    const design = tab === 8;
    const keys = design
      ? [
          "연구 목적",
          "연구 질문",
          ...(/양적|실험|조사|혼합/.test(p.info.연구방법)
            ? ["연구 가설", "연구 변인"]
            : []),
          "연구 대상",
          "연구 도구",
          "연구 절차",
          "자료 수집",
          "자료 분석",
          "연구 윤리",
          "예상 제한점",
        ]
      : [
          "연구 주제",
          "연구 목적",
          "연구 대상",
          "연령",
          "주요 변인",
          "연구 질문",
          "검색 키워드",
        ];
    return (
      <section className="card stack">
        <div className="row">
          {select("분야", ["유아교육", ...topics])}
          {select("연구방법", methods)}
        </div>
        <div className="grid">
          {keys.map((k) => (
            <label key={k}>
              {k}
              <textarea
                rows={3}
                placeholder={
                  k === "연구 윤리"
                    ? "보호자 동의, 유아 참여 의사, 비식별화, 윤리 심의 검토"
                    : k + " 입력"
                }
                value={p.info[k] || ""}
                onChange={(e) =>
                  change({ info: { ...p.info, [k]: e.target.value } })
                }
              />
            </label>
          ))}
        </div>
        <div className="row">
          <button
            className="primary"
            onClick={() =>
              task(
                design ? "연구 설계" : "주제 추천",
                design
                  ? "선택한 연구 방법에 맞는 연구 설계와 도구, 가설, 절차, 제한점, 유아 연구 윤리 검토안을 제안."
                  : "연구 주제 후보 3개, 한영 제목 및 검색어, 개념, 필요성, 연구 질문과 방법, 문헌 검색 전략을 제안.",
                chosen.length ? "papers" : "topic",
              )
            }
          >
            <Sparkles />
            AI {design ? "설계안" : "주제"} 요청
          </button>
          <button onClick={() => go(design ? 9 : 3)}>다음 단계로 이동</button>
        </div>
      </section>
    );
  }
  if (!chosen.length)
    return (
      <section className="card empty">
        분석에 사용할 문헌을 먼저 선택해 주세요.
        <button className="primary" onClick={() => go(p.papers.length ? 4 : 3)}>
          문헌 선택하기
        </button>
      </section>
    );
  if (tab === 5)
    return (
      <section className="card stack">
        <div className="row">
          <h2>선택 문헌 {chosen.length}편</h2>
          <button
            className="primary"
            onClick={() =>
              task(
                "선행연구 분석",
                "각 논문별로 JSON 배열만 출력. 객체별 id는 원본 id 그대로, 다음 항목을 같은 이름의 문자열 키로 사용. 미확인은 확인 불가. 근거 위치는 항목별 초록 문장 또는 서지 필드. " +
                  columns.join(", "),
              )
            }
          >
            AI 분석 실행
          </button>
          <Import ui={ui} />
          <button
            onClick={() => {
              const k = prompt("새 분석 항목")?.trim();
              if (k && !columns.includes(k)) change({ extra: [...p.extra, k] });
            }}
          >
            <Plus />
            항목 추가
          </button>
          <button onClick={() => ui.download("xlsx")}>전체 Excel</button>
        </div>
        <p>
          저장된 초록과 서지정보 기준입니다. 셀을 선택하면 하단에서 근거를
          확인할 수 있습니다.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>항목</th>
                {chosen.map((x) => (
                  <th key={x.id}>{x.title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {columns.map((k) => (
                <tr key={k}>
                  <th>
                    {k}
                    {p.extra.includes(k) && (
                      <button
                        onClick={() =>
                          change({ extra: p.extra.filter((a) => a !== k) })
                        }
                      >
                        삭제
                      </button>
                    )}
                  </th>
                  {chosen.map((x) => (
                    <td key={x.id}>
                      <textarea
                        aria-label={k}
                        onFocus={() => set(x)}
                        value={values(x)[k] || ""}
                        placeholder="확인 불가"
                        onChange={(e) =>
                          ui.edit(x.id, {
                            values: { ...x.values, [k]: e.target.value },
                          })
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {focus && (
          <details open>
            <summary>{focus.title}</summary>
            <p>{focus.abstract || "서지정보만 제공"}</p>
            <p>{chosen.find((x) => x.id === focus.id)?.values["근거 위치"]}</p>
          </details>
        )}
      </section>
    );
  return (
    <>
      <section className="card stack">
        <h2>분석 대상 {chosen.length}편</h2>
        <p>
          선택 문헌의 분석표와 서지정보를 사용합니다. 빈 값은 분포에서
          제외됩니다.
        </p>
        <button
          className="primary"
          onClick={() =>
            task(
              tab === 6 ? "동향 분석" : "연구 공백 분석",
              "수집 범위를 명시하고 연구 동향, 공통점과 상반된 결과, 이론·방법·대상·실천적 공백과 후속 주제를 근거 문헌 ID 및 편수와 함께 제시. 전체 분야로 일반화 금지.",
            )
          }
        >
          AI 종합 분석 요청
        </button>
      </section>
      <div className="grid">
        {[
          "발행 연도",
          "대상 연령",
          "연구 방법",
          "연구 국가",
          "독립변인",
          "종속변인",
          "키워드",
          "연구 목적",
        ].map((k) => {
          const counts = new Map<string, number>();
          let missing = 0;
          for (const x of chosen) {
            const v = values(x)[k];
            if (!v || v === "확인 불가") {
              missing++;
              continue;
            }
            for (const s of new Set(
              v
                .split(/[,;，]/)
                .map((t) => t.trim())
                .filter(Boolean),
            ))
              counts.set(s, (counts.get(s) || 0) + 1);
          }
          const data = Array.from(counts, ([name, n]) => ({ name, n })).sort(
            (a, b) =>
              k === "발행 연도" ? a.name.localeCompare(b.name) : b.n - a.n,
          );
          return (
            <section className="card" key={k}>
              <h2>{k}</h2>
              <small>
                전체 {chosen.length}편 · 결측 {missing}편
              </small>
              {data.length ? (
                <ResponsiveContainer width="100%" height={215}>
                  <BarChart data={data}>
                    <XAxis
                      dataKey="name"
                      tickFormatter={(s) => s.slice(0, 8)}
                      fontSize={11}
                    />
                    <YAxis allowDecimals={false} width={26} />
                    <Tooltip />
                    <Bar dataKey="n" name="편수" fill="#168777" radius={5} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <button onClick={() => go(5)}>분석표에서 입력</button>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
