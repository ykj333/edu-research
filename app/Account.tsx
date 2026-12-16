import { useState } from "react";
import { KeyRound } from "lucide-react";
import Art from "./Art";
import { post, errorText } from "./client";
export type Quota = {
  cloud: boolean;
  name: string;
  day: string;
  used: number;
  personal: boolean;
};
export function Login() {
  const [register, switchMode] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="login">
      <div className="welcome">
        <div className="cover">
          <small>EduResearch AI</small>
          <h1>유아교육 연구실</h1>
          <p>문헌 탐색부터 선행연구 분석과 논문 작성까지</p>
          <Art />
        </div>
        <section className="card stack">
          <h2>{register ? "연구자 계정 만들기" : "연구자 로그인"}</h2>
          <p>계정별로 연구 자료가 저장됩니다.</p>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await post(
                  register ? "register" : "login",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
                location.reload();
              } catch (e) {
                setError(errorText(e));
              }
            }}
          >
            <label>
              아이디
              <input
                name="name"
                minLength={2}
                maxLength={32}
                required
                autoComplete="username"
              />
            </label>
            <label>
              비밀번호
              <input
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                required
                autoComplete={register ? "new-password" : "current-password"}
                placeholder="8자 이상"
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary">
              {register ? "계정 만들기" : "로그인"}
            </button>
          </form>
          <button
            onClick={() => {
              switchMode(!register);
              setError("");
            }}
          >
            {register
              ? "기존 계정으로 로그인"
              : "처음 사용하시나요?  계정 만들기"}
          </button>
        </section>
      </div>
    </div>
  );
}
export function KeyForm({
  quota,
  update,
}: {
  quota: Quota;
  update: (q: Quota) => void;
}) {
  const [error, setError] = useState("");
  return (
    <section className="card stack">
      <b>
        <KeyRound size={17} /> 이번 주 공용 검색 {quota.used} / 2회 ·{" "}
        {new Date(Date.parse(quota.day) + 7 * 86400000)
          .toISOString()
          .slice(0, 10)}{" "}
        월요일 00시 초기화 (한국 시간)
      </b>
      {quota.personal ? (
        <button
          className="outline"
          onClick={async () => update(await post("personal", { secret: "" }))}
        >
          개인 키 연결 해제
        </button>
      ) : (
        (quota.cloud || quota.used >= 2) && (
          <form
            autoComplete="off"
            className="row"
            onSubmit={async (e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem(
                "personalKey",
              ) as HTMLInputElement;
              const secret = input.value.trim();
              input.value = "";
              try {
                update(await post("personal", { secret }));
                setError("");
              } catch (e) {
                setError(errorText(e));
              }
            }}
          >
            <input
              type="password"
              autoComplete="off"
              name="personalKey"
              required
              placeholder="개인 SciSpace API 키"
              aria-label="개인 SciSpace API 키"
            />
            <button className="primary">세션에 연결</button>
          </form>
        )
      )}
      {error && <p>{error}</p>}
      <small>
        공용 한도 이후 추가 검색은 개인 키로 과금됩니다. 키는 현재 로그인
        세션에서만 사용합니다.{" "}
        {quota.cloud
          ? "AI 분석과 PDF에는 개인 키가 필요합니다."
          : "분석과 PDF는 공용 키를 사용합니다."}
      </small>
    </section>
  );
}
