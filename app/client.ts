import { Activity, Project, Paper, Reference } from "./model";
let activeAccount = "";
export function bindAccount(name: string) {
  activeAccount = encodeURIComponent(name);
}
export async function post(
  action: string,
  params: object | FormData = {},
  binary = false,
) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "x-research": "1", "x-account": activeAccount },
    body:
      params instanceof FormData
        ? params
        : JSON.stringify({ action, ...params }),
    keepalive: action === "save" && JSON.stringify(params).length < 15000,
  });
  if (res.status === 401) {
    location.reload();
    throw new Error("계정이 변경되었습니다.");
  }
  if (!res.ok)
    throw new Error(
      (await res.json().catch(() => ({}))).error || "서버 요청 실패",
    );
  return binary ? res.blob() : res.json();
}
export type UI = {
  p: Project;
  change: (a: Partial<Project>) => void;
  edit: (id: string, a: Partial<Paper>) => void;
  go: (n: number) => void;
  task: (
    label: string,
    instruction: string,
    source?: "papers" | "pdf" | "topic",
    papers?: Paper[],
  ) => void;
  run: (fn: () => Promise<void>) => void;
  logs: Activity[];
  refs: Reference[];
  download: (format: string) => void;
};
export const copy = (s: string) => navigator.clipboard.writeText(s);
export const date = (s: string) => new Date(s).toLocaleString("ko-KR");
export const errorText = (e: unknown) =>
  e instanceof Error ? e.message : "오류가 발생했습니다.";
export function saveFile(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
