import { useState, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Project, Reference, Paper, outline, types, textOf } from "./model";
import { UI, copy, post, date } from "./client";
function citations(r: Reference) {
  return [r.cite, r.narrative, r.cite.slice(0, -1)];
}
export function References({ p, edit, refs, download, run }: UI) {
  const text = Object.values(p.draft).map(textOf).join("\n");
  const [ids, set] = useState<string[]>([]);
  const suspects = Array.from(text.matchAll(/\([^()]*\d{4}[a-z]?[^()]*\)/g))
    .map((m) => m[0])
    .filter(
      (s) =>
        !refs.some(
          (r) =>
            s.includes(r.cite.slice(1, -1)) ||
            s === r.narrative.match(/\(.*\)/)?.[0],
        ),
    );
  return (
    <section className="card stack">
      <h2>APA 7판 · {refs.length}편</h2>
      <p>
        저자 이름 분리와 권·호·쪽수는 원문과 대조하세요. 저장한 문헌 전체가
        내보내기에 포함됩니다.
      </p>
      <div className="row">
        <button
          className="primary"
          onClick={() => copy(refs.map((r) => r.entry).join("\n\n"))}
        >
          목록 복사
        </button>
        <button onClick={() => download("bib")}>BibTeX</button>
        <button onClick={() => download("ris")}>RIS</button>
        <button
          disabled={!ids.length}
          onClick={() =>
            copy(
              "(" +
                refs
                  .filter((x) => ids.includes(x.id))
                  .map((x) => x.cite.slice(1, -1))
                  .join("; ") +
                ")",
            )
          }
        >
          선택 복수 인용 복사
        </button>
      </div>
      {suspects.length > 0 && (
        <p>출처 확인 필요 (괄호·연도 기준) · {suspects.join(" ")}</p>
      )}
      {refs.map((r) => {
        const x = p.papers.find((v) => v.id === r.id);
        if (!x) return null;
        return (
          <div className="paper stack" key={r.id}>
            <label>
              <input
                type="checkbox"
                checked={ids.includes(r.id)}
                onChange={(e) =>
                  set(
                    e.target.checked
                      ? [...ids, r.id]
                      : ids.filter((a) => a !== r.id),
                  )
                }
              />
              {r.entry}
            </label>
            <small>
              {x.verified ? "Crossref 반영" : "서지 검토 필요"} ·{" "}
              {citations(r).some((s) => text.includes(s))
                ? "본문 일치"
                : "본문 인용 확인 필요"}{" "}
              ·{" "}
              {["year", "volume", "issue", "page", "doi"]
                .filter((k) => !x[k as keyof Paper])
                .join(", ")}{" "}
            </small>
            <div className="row">
              <button className="outline" onClick={() => copy(r.cite)}>
                {r.cite}
              </button>
              <button onClick={() => copy(r.narrative)}>{r.narrative}</button>
              <button
                onClick={() => {
                  const n = prompt("직접 인용 페이지");
                  if (n) copy(r.cite.slice(0, -1) + ", p. " + n + ")");
                }}
              >
                직접 인용 복사
              </button>
              <button
                disabled={!x.doi}
                onClick={() =>
                  run(async () => {
                    const m = await post("doi", { doi: x.doi });
                    if (
                      confirm(
                        [
                          m.title,
                          m.authors?.join(", "),
                          m.year,
                          m.journal,
                          m.volume,
                          m.issue,
                          m.page,
                          "Crossref 정보를 반영할까요?",
                        ].join("\n"),
                      )
                    )
                      edit(x.id, { names: undefined, ...m });
                  })
                }
              >
                DOI 대조
              </button>
            </div>
            <details>
              <summary>서지정보 수정</summary>
              <div className="grid">
                {(
                  [
                    "title",
                    "authors",
                    "year",
                    "journal",
                    "volume",
                    "issue",
                    "page",
                    "doi",
                  ] as const
                ).map((k, i) => (
                  <label key={k}>
                    {
                      [
                        "제목",
                        "저자 (세미콜론 구분)",
                        "연도",
                        "학술지",
                        "권",
                        "호",
                        "페이지",
                        "DOI",
                      ][i]
                    }
                    <input
                      value={k === "authors" ? x.authors.join(";") : x[k] || ""}
                      onChange={(e) =>
                        edit(x.id, {
                          verified: false,
                          ...(k === "authors"
                            ? {
                                authors: e.target.value.split(";"),
                                names: undefined,
                              }
                            : { [k]: e.target.value }),
                        })
                      }
                    />
                  </label>
                ))}
              </div>
            </details>
          </div>
        );
      })}
    </section>
  );
}
export function Writing({ p, change, task, logs, refs }: UI) {
  const [part, choose] = useState(outline(p)[0]),
    [instruction, set] = useState("문단 생성");
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ link: false })],
    content: p.draft[part] || "",
    onUpdate: ({ editor }) => {
      change({ draft: { ...p.draft, [part]: editor.getHTML() } });
    },
  });
  function switchTo(k: string) {
    choose(k);
    editor?.commands.setContent(p.draft[k] || "", { emitUpdate: false });
  }
  function snapshot() {
    change({
      versions: [
        { ...p.draft, 저장시각: new Date().toISOString() },
        ...p.versions,
      ].slice(0, 20),
    });
  }
  return (
    <>
      <div className="row">
        <select
          value={p.info.연구유형}
          onChange={(e) => {
            switchTo("국문초록");
            change({ info: { ...p.info, 연구유형: e.target.value } });
          }}
        >
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button className="outline" onClick={snapshot}>
          버전 저장
        </button>
        <select
          value=""
          onChange={(e) => {
            if (
              e.target.value !== "" &&
              confirm("저장한 전체 초안으로 복원할까요?")
            ) {
              const { 저장시각, ...draft } = p.versions[+e.target.value];
              if (저장시각) {
                change({ draft });
                editor?.commands.setContent(draft[part] || "", {
                  emitUpdate: false,
                });
              }
            }
          }}
        >
          <option value="">버전 복원 ({p.versions.length})</option>
          {p.versions.map((v, i) => (
            <option value={i} key={i}>
              {date(v.저장시각)}
            </option>
          ))}
        </select>
      </div>
      <div className="writing">
        <section className="card">
          {outline(p).map((k) => (
            <button
              key={k}
              className={part === k ? "active" : ""}
              onClick={() => switchTo(k)}
            >
              {k}
            </button>
          ))}
        </section>
        <section className="card stack">
          <h2>{part}</h2>
          <div className="row">
            <button onClick={() => editor?.chain().focus().toggleBold().run()}>
              굵게
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              기울임
            </button>
            <button
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              목록
            </button>
            <button onClick={() => editor?.chain().focus().undo().run()}>
              실행 취소
            </button>
          </div>
          <EditorContent editor={editor} />
        </section>
        <section className="card stack">
          <h2>AI 작성 도구</h2>
          <select value={instruction} onChange={(e) => set(e.target.value)}>
            {[
              "문단 생성",
              "문단 확장",
              "문장 다듬기",
              "학술적 표현으로 수정",
              "논리적 연결 개선",
              "중복 내용 검사",
              "근거 논문 찾기",
              "인용 검증",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <small>라이브러리 선택 {p.selected.length}편</small>
          <button
            className="primary"
            onClick={() =>
              task(
                part + " · " + instruction,
                instruction +
                  " · " +
                  part +
                  " 한국어 학술 문체로 작성. APA 7판 인용. 실제 데이터 없는 연구 결과는 작성 항목과 분석 계획만 제시. 현재 내용 " +
                  textOf(p.draft[part] || ""),
              )
            }
          >
            실행
          </button>
          {logs
            .filter((x) => x.kind === "task" && x.state === "completed")
            .map((j) => (
              <details key={j.id}>
                <summary>{j.label}</summary>
                <pre>{j.payload}</pre>
                <button
                  onClick={() =>
                    editor
                      ?.chain()
                      .focus()
                      .insertContent({ type: "text", text: j.payload })
                      .run()
                  }
                >
                  검토한 결과 삽입
                </button>
              </details>
            ))}
          <h2>인용 삽입</h2>
          {refs.map((r) => (
            <details key={r.id}>
              <summary>{r.cite}</summary>
              <p>{r.entry}</p>
              {[r.cite, r.narrative].map((t) => (
                <button
                  key={t}
                  onClick={() =>
                    editor
                      ?.chain()
                      .focus()
                      .insertContent({ type: "text", text: t })
                      .run()
                  }
                >
                  {t}
                </button>
              ))}
            </details>
          ))}
        </section>
      </div>
    </>
  );
}
type FileItem = { id: string; name: string };
export function Files({ p, change, task, run }: UI) {
  const [files, list] = useState<FileItem[]>([]),
    [pending, set] = useState<File[]>([]),
    [question, ask] = useState(
      "각 논문의 연구 방법과 결과를 요약하고 비교해 주세요.",
    );
  async function refresh() {
    list(await post("files", { project: p.id }));
  }
  const [loadError, report] = useState("");
  useEffect(() => {
    post("files", { project: p.id })
      .then(list)
      .catch((e) => report(e.message));
  }, [p.id]);
  return (
    <section className="card stack">
      <h2>SciSpace PDF 보관함</h2>
      {loadError && <p>{loadError}</p>}
      <p>
        유아의 개인 식별 정보를 제거하세요. 업로드한 파일은 SciSpace에
        저장됩니다.
      </p>
      <input
        type="file"
        multiple
        accept="application/pdf"
        onChange={(e) => set(Array.from(e.target.files || []))}
      />
      <div className="row">
        <button
          className="primary"
          disabled={!pending.length}
          onClick={() => {
            if (
              confirm(
                pending.map((f) => f.name).join("\n") +
                  "\nSciSpace에 업로드할까요?",
              )
            )
              run(async () => {
                for (const file of pending) {
                  const body = new FormData();
                  body.set("project", p.id);
                  body.set("file", file);
                  await post("upload", body);
                  set((current) => current.filter((x) => x !== file));
                }
                await refresh();
              });
          }}
        >
          선택 파일 업로드
        </button>
        <button onClick={() => run(refresh)}>목록 새로고침</button>
      </div>
      {files.map((x) => (
        <div className="row" key={x.id}>
          <label>
            <input
              type="checkbox"
              checked={p.files.includes(x.id)}
              onChange={(e) =>
                change({
                  files: e.target.checked
                    ? [...p.files, x.id]
                    : p.files.filter((i) => i !== x.id),
                })
              }
            />
            {x.name}
          </label>
          <a
            href={"/api?file=" + encodeURIComponent(x.id) + "&project=" + p.id}
          >
            다운로드
          </a>
        </div>
      ))}
      <textarea
        rows={4}
        value={question}
        onChange={(e) => ask(e.target.value)}
      />
      <button
        className="primary"
        disabled={!p.files.length}
        onClick={() => task("PDF 질의응답", question, "pdf")}
      >
        선택 PDF {p.files.length}개 분석
      </button>
    </section>
  );
}
export function ExportView({
  p,
  refs,
  download,
}: {
  p: Project;
  refs: Reference[];
  download: UI["download"];
}) {
  return (
    <>
      <section className="card stack noPrint">
        <h2>논문 및 자료 다운로드</h2>
        <p>
          Word에는 전체 분석표가 포함됩니다. PDF는 인쇄 창에서 PDF로 저장을
          선택하세요.
        </p>
        <div className="row">
          {["docx", "md", "xlsx", "csv", "bib", "ris"].map((k) => (
            <button key={k} className="outline" onClick={() => download(k)}>
              {k.toUpperCase()}
            </button>
          ))}
          <button className="primary" onClick={() => window.print()}>
            PDF 저장
          </button>
        </div>
      </section>
      <section className="card stack print">
        <h1>{p.name}</h1>
        {outline(p)
          .filter((k) => p.draft[k])
          .map((k) => (
            <div key={k}>
              <h2>{k}</h2>
              <pre>{textOf(p.draft[k])}</pre>
            </div>
          ))}
        <h2>참고문헌</h2>
        {refs.map((x) => (
          <p key={x.id}>{x.entry}</p>
        ))}
      </section>
    </>
  );
}
