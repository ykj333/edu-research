import { digest, seal, unlock, weekStart } from "./session-key";
import { cookies } from "next/headers";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { create, Paper, Project } from "../model";
import { generate } from "./export";
const globalDB = globalThis as typeof globalThis & { research?: PrismaClient };
const db = (globalDB.research ??= new PrismaClient({
  datasourceUrl: process.env.PRISMA_DB_URL,
}));
const json = Response.json.bind(Response);
const cloud = !!process.env.VERCEL;
export const maxDuration = 120;
class Notice extends Error {}
type Session = { user: number; name: string; expires: number; secret?: Buffer };
const sessions = ((
  globalThis as typeof globalThis & { sessions?: Map<string, Session> }
).sessions ??= new Map<string, Session>());

async function session() {
  const token = (await cookies()).get("edu_session")?.value || "";
  if (!token) return;
  if (cloud) {
    const record = await db.loginSession.findUnique({
      where: { id: digest(token) },
    });
    if (!record || record.expires.getTime() <= Date.now()) return;
    const sealed = (await cookies()).get("__Host-edu_key")?.value;
    return {
      user: record.user,
      name: record.name,
      expires: record.expires.getTime(),
      secret: sealed ? Buffer.from(sealed, "base64url") : undefined,
    } as Session;
  }
  const s = sessions.get(digest(token));
  if (s && s.expires > Date.now()) return s;
  sessions.delete(digest(token));
}
async function storePersonal(s: Session, value?: Buffer) {
  s.secret = value;
  if (!cloud) return;
  const jar = await cookies();
  jar.set("__Host-edu_key", value?.toString("base64url") || "", {
    secure: true,
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    expires: new Date(value ? s.expires : 0),
  });
}
async function auth(b: { name: string; password: string; action: string }) {
  const jar = await cookies();
  const old = jar.get("edu_session")?.value || "";
  async function revoke() {
    if (cloud) {
      await db.loginSession.deleteMany({
        where: { OR: [{ id: digest(old) }, { expires: { lte: new Date() } }] },
      });
      jar.set("__Host-edu_key", "", {
        secure: true,
        httpOnly: true,
        path: "/",
        sameSite: "strict",
        maxAge: 0,
      });
    } else sessions.delete(digest(old));
  }
  if (b.action === "logout") {
    await revoke();
    jar.set("edu_session", "", {
      secure: cloud,
      httpOnly: true,
      path: "/",
      sameSite: "strict",
      maxAge: 0,
    });
    return json(true);
  }
  const name = b.name.trim().normalize().toLowerCase();
  if (
    !/^[가-힣a-z0-9_.-]{2,32}$/.test(name) ||
    b.password.length < 8 ||
    b.password.length > 128
  )
    throw new Notice(
      "아이디는 한글·영문·숫자 등 2~32자, 비밀번호는 8~128자로 입력하세요.",
    );
  let member = await db.member.findUnique({ where: { name } });
  const salt =
    member?.password.split(":")[0] || randomBytes(16).toString("hex");
  const hash = scryptSync(b.password, salt, 64);
  if (b.action === "register") {
    if (member) throw new Notice("이미 사용 중인 아이디입니다.");
    member = await db.member.create({
      data: { name, password: salt + ":" + hash.toString("hex") },
    });
  } else if (
    !member ||
    !timingSafeEqual(hash, Buffer.from(member.password.split(":")[1], "hex"))
  )
    throw new Notice("계정 정보를 확인하세요.");
  const token = randomBytes(32).toString("hex");
  await revoke();
  const lifetime = 8 * 3600;
  const sessionId = digest(token);
  if (cloud) {
    await db.loginSession.create({
      data: {
        id: sessionId,
        user: member.id,
        name,
        expires: new Date(Date.now() + lifetime * 1000),
      },
    });
  } else {
    sessions.set(sessionId, {
      user: member.id,
      name,
      expires: Date.now() + lifetime * 1000,
    });
    setTimeout(() => sessions.delete(sessionId), lifetime * 1000).unref();
  }
  jar.set("edu_session", token, {
    secure: cloud,
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: lifetime,
  });
  return json(true);
}
async function quota(s: Session) {
  const day = weekStart();
  const row = await db.daily.findUnique({
    where: { user_day: { user: s.user, day } },
  });
  return {
    name: s.name,
    day,
    used: row?.used || 0,
    personal: !!s.secret,
    cloud,
  };
}
function key() {
  if (cloud) return process.env.SCISPACE_API_KEY || "";
  try {
    return (
      process.env.SCISPACE_API_KEY ||
      parseEnv(readFileSync(join(process.cwd(), "..", ".env"), "utf8"))
        .SCISPACE_API_KEY
    );
  } catch {
    return "";
  }
}
const errors: Record<number, string> = {
  400: "요청 조건이나 자료 분량을 확인해 주세요.",
  401: "SciSpace API 키를 확인해 주세요.",
  402: "SciSpace 잔액이나 사용 한도를 확인해 주세요.",
  403: "접근 권한을 확인하세요.",
  404: "자료를 찾을 수 없습니다.",
  413: "파일이 너무 큽니다.",
  429: "요청이 많습니다. 잠시 후 다시 시도하세요.",
};
async function sci(
  path: string,
  body?: object,
  binary = false,
  secret?: string,
) {
  if (!secret && cloud) {
    const account = await session();
    if (!account?.secret)
      throw new Notice(
        "사용량 및 설정에서 개인 SciSpace 키를 먼저 연결하세요.",
      );
    secret = await unlock(account.secret);
  }
  if (!cloud && !secret) secret = key();
  if (!secret)
    throw new Notice("상위 폴더 .env에 SCISPACE_API_KEY가 필요합니다.");
  const form = body instanceof FormData;
  for (let i = 0; ; i++) {
    const res = await fetch("https://api.scispace.com/v1/" + path, {
      headers: {
        "api-key": secret,
        "SciSpace-Version": "2026-10-19",
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
      },
      method: body ? "POST" : "GET",
      body: form ? body : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(90000),
    });
    if (res.ok) {
      if (binary) return res;
      const result = await res.json();
      if (JSON.stringify(result).includes(secret))
        throw new Notice("민감 정보가 포함된 응답을 차단했습니다.");
      return result;
    }
    if (!body && i < 2 && [429, 500, 502, 503, 504].includes(res.status)) {
      await new Promise((r) =>
        setTimeout(
          r,
          Math.max(
            1000 * 2 ** i + Math.random() * 400,
            Number(res.headers.get("Retry-After") || 0) * 1000,
          ),
        ),
      );
      continue;
    }
    throw new Notice(errors[res.status] || "SciSpace 오류 " + res.status);
  }
}
type Hit = {
  id: string;
  title: string;
  authors?: { data: { name: string }[] };
  year?: number;
  doi?: string;
  journal?: { name: string };
  abstract?: string;
  citation_count?: number;
  is_open_access?: boolean;
  fulltext_url?: string;
  open_access_url?: string;
  publication_type?: string;
};
function paper(x: Hit): Paper {
  const url = x.fulltext_url || x.open_access_url || "";
  return {
    id: x.id,
    title: x.title || "제목 미상",
    authors: x.authors?.data?.map((a) => a.name) || [],
    year: String(x.year || ""),
    doi: x.doi || "",
    journal: x.journal?.name || "",
    abstract: x.abstract || "",
    count: x.citation_count || 0,
    open: !!x.is_open_access,
    url: /^https?:\/\//i.test(url) ? url : "",
    type: x.publication_type || "",
    tag: "",
    note: "",
    star: false,
    values: {},
  };
}
function local(req: Request) {
  const host = req.headers.get("host") || "";
  if (cloud) {
    const origin = req.headers.get("origin");
    return (
      !!host &&
      req.headers.get("sec-fetch-site") !== "cross-site" &&
      (req.method === "GET"
        ? !origin || origin === "https://" + host
        : origin === "https://" + host)
    );
  }
  return (
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    (!req.headers.get("origin") ||
      req.headers.get("origin") === "http://" + host) &&
    req.headers.get("sec-fetch-site") !== "cross-site"
  );
}
async function data(id: number) {
  const state = await db.workspace.upsert({
    where: { id },
    create: { id, content: JSON.stringify([create("나의 첫 연구")]) },
    update: {},
  });
  return {
    revision: state.revision,
    projects: JSON.parse(state.content) as Project[],
  };
}
export async function GET(req: Request) {
  if (!local(req)) return new Response(null, { status: 403 });
  const s = await session();
  if (!s) return json({ login: true });
  const q = new URL(req.url).searchParams;
  const project = s.user + "-" + q.get("project");
  const id = q.get("file");
  try {
    if ((id || q.get("events")) && !/^[\w-]+$/.test(q.get("project") || ""))
      return new Response(null, { status: 400 });
    if (id && /^file_[\w-]+$/.test(id)) {
      const files = await sci(
        "files?path=" + encodeURIComponent(folder(project)) + "&recursive=true",
      );
      if (!files.data.some((f: { id: string }) => f.id === id))
        return new Response(null, { status: 403 });
      const res = await sci("files/" + id + "/content", undefined, true);
      return new Response(res.body, {
        headers: {
          "Content-Disposition": 'attachment; filename="' + id + '.pdf"',
          "Content-Type": "application/pdf",
        },
      });
    }
    const events = q.get("events");
    if (events && /^task_[\w-]+$/.test(events)) {
      if (
        !(await db.activity.findFirst({ where: { remote: events, project } }))
      )
        return new Response(null, { status: 403 });
      const res = await sci("tasks/" + events + "/events", undefined, true);
      return new Response(res.body, {
        headers: { "Content-Type": "text/event-stream" },
      });
    }
    return json({
      ...(await data(s.user)),
      quota: await quota(s),
      ready: !!key(),
    });
  } catch {
    return new Response("자료를 불러올 수 없습니다.", { status: 502 });
  }
}
const folder = (id: string) => "/EduResearch/" + id;
async function upload(project: string, file: File) {
  const form = new FormData();
  form.append(
    "path",
    folder(project) +
      "/" +
      crypto.randomUUID().slice(0, 8) +
      "-" +
      file.name.replace(/[\\/]/g, "_"),
  );
  form.append("file", file);
  return sci("files", form);
}
export async function POST(req: Request) {
  if (!local(req) || req.headers.get("x-research") !== "1")
    return new Response(null, { status: 403 });
  try {
    const s = await session();
    const expected = req.headers.get("x-account");
    if (expected && (!s || expected !== encodeURIComponent(s.name)))
      return new Response(null, { status: 401 });
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData(),
        file = form.get("file"),
        project = String(form.get("project"));
      if (
        !s ||
        !(file instanceof File) ||
        !/^[-\w]+$/.test(project) ||
        (await file.slice(0, 5).text()) !== "%PDF-"
      )
        throw new Notice("유효한 PDF를 선택해 주세요.");
      return json(await upload(s.user + "-" + project, file));
    }
    const b = await req.json();
    if (["login", "register", "logout"].includes(b.action))
      return await auth(b);
    if (!s)
      throw new Notice("세션이 만료되었습니다. 새로고침 후 로그인하세요.");
    if (b.action === "quota") return json(await quota(s));
    if (b.action === "personal") {
      if (b.secret === "") await storePersonal(s);
      else if (typeof b.secret === "string" && /^[!-~]{8,512}$/.test(b.secret))
        await storePersonal(s, await seal(b.secret));
      else throw new Notice("키 형식을 확인하세요.");
      return json(await quota(s));
    }
    if (b.action === "save") {
      if (
        !Array.isArray(b.projects) ||
        !b.projects.length ||
        !Number.isInteger(b.revision)
      )
        throw new Notice("프로젝트 데이터 오류");
      const result = await db.workspace.updateMany({
        where: { id: s.user, revision: b.revision },
        data: {
          content: JSON.stringify(b.projects),
          revision: { increment: 1 },
        },
      });
      if (!result.count)
        throw new Notice(
          "다른 창에서 변경했습니다. 현재 내용을 복사한 뒤 새로고침하세요.",
        );
      return json(b.revision + 1);
    }
    if (b.action === "export") return generate(b.project, b.format);
    if (b.action === "doi") {
      const res = await fetch(
        "https://api.crossref.org/works/" + encodeURIComponent(b.doi),
        { signal: AbortSignal.timeout(12000) },
      );
      if (!res.ok) throw new Notice("Crossref에서 DOI를 확인할 수 없습니다.");
      const { message: m } = await res.json();
      return json({
        title: m.title?.[0],
        authors: m.author?.map(
          (a: { given: string; family: string; name: string }) =>
            a.name || [a.given, a.family].filter(Boolean).join(" "),
        ),
        names: m.author?.every((a: { family: string }) => a.family)
          ? m.author
          : undefined,
        year: String(m.published?.["date-parts"]?.[0]?.[0] || ""),
        journal: m["container-title"]?.[0],
        volume: m.volume,
        issue: m.issue,
        page: m.page,
        doi: m.DOI,
        verified: true,
      });
    }
    const p = (await data(s.user)).projects.find((x) => x.id === b.project);
    if (!p || !/^[-\w]+$/.test(p.id))
      throw new Notice("프로젝트를 다시 열어 주세요.");
    const project = s.user + "-" + p.id;
    if (b.action === "files") {
      try {
        return json(
          (
            await sci(
              "files?path=" +
                encodeURIComponent(folder(project)) +
                "&recursive=true",
            )
          ).data.filter((x: { name: string }) => /\.pdf$/i.test(x.name)),
        );
      } catch (e) {
        if (e instanceof Notice && e.message === errors[404]) return json([]);
        throw e;
      }
    }
    if (b.action === "history")
      return json(
        await db.activity.findMany({
          where: { project },
          orderBy: { created: "desc" },
        }),
      );
    if (b.action === "poll" || b.action === "stop") {
      const row = await db.activity.findFirst({ where: { id: b.id, project } });
      if (!row?.remote) throw new Notice("연구 작업을 찾지 못했습니다.");
      const url = "tasks/" + encodeURIComponent(row.remote);
      const job =
        b.action === "stop" ? await sci(url + "/stop", {}) : await sci(url);
      const run = job.runs?.data?.[0];
      return json(
        await db.activity.update({
          where: { id: row.id },
          data: {
            state: job.status,
            cost: Number(job.usage?.cost || 0),
            payload: run?.output?.text || run?.stop_reason || "",
          },
        }),
      );
    }
    if (!["search", "task"].includes(b.action))
      throw new Notice("지원하지 않는 요청입니다.");
    const search = b.action === "search";
    const label = search ? JSON.stringify(b.params) : String(b.label);
    if (search) {
      const cached = await db.activity.findFirst({
        where: {
          project,
          kind: "search",
          label,
          state: "completed",
          created: { gt: new Date(Date.now() - 900000) },
        },
      });
      if (cached) return json(JSON.parse(cached.payload));
    }
    const day = weekStart(),
      user = s.user;
    let privateKey: Buffer | undefined;
    let reserved = false;
    const row = await db.$transaction(async (tx) => {
      const logs = await tx.activity.findMany({ where: { project } });
      const active = logs.filter(
        (x) =>
          ["queued", "sending", "running"].includes(x.state) &&
          (x.remote || Date.now() - x.created.getTime() < 180000),
      );
      if (active.some((x) => x.label === label))
        throw new Notice("이미 진행 중입니다.");
      const used = logs.reduce((n, x) => n + x.cost, 0);
      if (
        p.budget > 0 &&
        used + active.length + (search ? 0.015 : 1) > p.budget + 1e-8
      )
        throw new Notice(
          "설정한 예산을 초과할 수 있습니다. 사용량 및 설정을 확인하세요.",
        );
      if (search) {
        await tx.daily.upsert({
          where: { user_day: { user, day } },
          create: { user, day },
          update: {},
        });
        const usedSlot = await tx.daily.updateMany({
          where: { user, day, used: { lt: 2 } },
          data: { used: { increment: 1 } },
        });
        if (!usedSlot.count) {
          if (!s.secret)
            throw new Notice(
              "이번 주 공용 검색 2회를 모두 사용했습니다. 개인 키를 연결해 주세요.",
            );
          privateKey = s.secret;
        } else reserved = true;
      }
      return tx.activity.create({
        data: {
          id: crypto.randomUUID(),
          project,
          kind: b.action,
          label,
          state: "sending",
        },
      });
    });
    try {
      if (search) {
        let response;
        try {
          response = await sci(
            "search",
            b.params,
            false,
            privateKey ? await unlock(privateKey) : key(),
          );
        } catch (e) {
          if (reserved)
            await db.daily.updateMany({
              where: { user, day, used: { gt: 0 } },
              data: { used: { decrement: 1 } },
            });
          if (
            privateKey &&
            e instanceof Notice &&
            e.message === errors[401] &&
            s.secret === privateKey
          )
            await storePersonal(s);
          throw e;
        }
        const hits: Paper[] = response.data.map(paper);
        await db.activity.update({
          where: { id: row.id },
          data: {
            cost: 0.015,
            state: "completed",
            payload: JSON.stringify(hits),
          },
        });
        return json(hits);
      }
      const ids: string[] = b.ids || [];
      if (ids.length) {
        const owned = await sci(
          "files?path=" +
            encodeURIComponent(folder(project)) +
            "&recursive=true",
        );
        if (
          !ids.every((id) =>
            owned.data.some((x: { id: string }) => x.id === id),
          )
        )
          throw new Notice("현재 프로젝트의 파일을 선택하세요.");
      }
      if (b.evidence)
        ids.push(
          (
            await upload(
              project,
              new File([b.evidence], "sources.txt", { type: "text/plain" }),
            )
          ).id,
        );
      const task = await sci("tasks", {
        input: { query: b.query },
        ...(ids.length ? { sources: [{ type: "files", ids }] } : {}),
      });
      return json(
        await db.activity.update({
          where: { id: row.id },
          data: { remote: task.id, state: task.status },
        }),
      );
    } catch (e) {
      await db.activity.update({
        where: { id: row.id },
        data: { state: "failed" },
      });
      throw e;
    }
  } catch (e) {
    return json(
      {
        error:
          e instanceof Notice
            ? e.message
            : "연결 또는 데이터 처리 오류입니다. 네트워크와 서버 상태를 확인하세요.",
      },
      { status: 400 },
    );
  }
}
