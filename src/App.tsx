import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import { categories, forms } from "./data/forms";
import {
  blankProfile,
  clearWorkspace,
  demoWorkspace,
  loadWorkspace,
  saveWorkspace,
} from "./lib/storage";
import {
  analyzeSchoolTemplate,
  buildSchoolTemplatePreview,
  download,
  downloadStoredTemplate,
  exportDocx,
  exportHangulHtml,
  exportWithSchoolTemplate,
  fileToBase64,
  generateDocument,
  maskPii,
} from "./lib/documents";
import type { DocumentTemplate, SchoolProfile, Workspace } from "./types";

const I = ({ children }: { children: React.ReactNode }) => (
  <span className="icon">{children}</span>
);

export default function App() {
  const [ws, setWs] = useState<Workspace | null | undefined>(undefined);
  const [toast, setToast] = useState("");
  useEffect(() => {
    loadWorkspace()
      .then(setWs)
      .catch(() => setWs(null));
  }, []);
  const update = async (next: Workspace) => {
    next.updatedAt = new Date().toISOString();
    setWs(next);
    await saveWorkspace(next);
    flash("브라우저에 안전하게 저장했어요.");
  };
  const flash = (s: string) => {
    setToast(s);
    setTimeout(() => setToast(""), 2400);
  };
  if (ws === undefined)
    return (
      <div className="loader">
        <span>돌봄이지</span>
        <small>업무 공간을 준비하고 있어요</small>
      </div>
    );
  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            ws ? (
              <Navigate to="/dashboard" />
            ) : (
              <PublicStart
                onDemo={async () => {
                  const d = demoWorkspace();
                  await saveWorkspace(d);
                  setWs(d);
                }}
              />
            )
          }
        />
        <Route
          path="/setup"
          element={
            <Setup
              initial={ws?.schoolProfile ?? blankProfile}
              onSave={async (p) => {
                const now = new Date().toISOString();
                await update(
                  ws
                    ? { ...ws, schoolProfile: p }
                    : {
                        id: crypto.randomUUID(),
                        workspaceName: `${p.schoolName} ${p.schoolYear} 돌봄업무`,
                        schoolProfile: p,
                        createdAt: now,
                        updatedAt: now,
                        drafts: {},
                        documentTemplates: {},
                      },
                );
              }}
            />
          }
        />
        <Route element={ws ? <Shell ws={ws} /> : <Navigate to="/" />}>
          <Route path="/dashboard" element={<Dashboard ws={ws!} />} />
          <Route path="/forms" element={<FormLibrary ws={ws!} />} />
          <Route
            path="/forms/:id"
            element={
              <SchoolFormEditor ws={ws!} onUpdate={update} flash={flash} />
            }
          />
          <Route
            path="/templates"
            element={
              <SchoolTemplateLibrary ws={ws!} onUpdate={update} flash={flash} />
            }
          />
          <Route
            path="/safety"
            element={
              <ModulePage
                title="안전·귀가 센터"
                eyebrow="학생의 하루를 안전하게"
                desc="매일 확인해야 할 안전 항목과 귀가 관련 서식을 한곳에서 관리하세요."
                category="safety"
              />
            }
          />
          <Route
            path="/snack"
            element={
              <ModulePage
                title="간식·급식 관리"
                eyebrow="복잡한 계산은 간단하게"
                desc="간식비 안내부터 수익자부담금 정산까지 필요한 문서를 이어서 작성하세요."
                category="snack"
                calculator
              />
            }
          />
          <Route
            path="/settings"
            element={
              <Settings
                ws={ws!}
                onUpdate={update}
                onReset={async () => {
                  await clearWorkspace();
                  setWs(null);
                }}
              />
            }
          />
        </Route>
      </Routes>
      {toast && <div className="toast">✓ {toast}</div>}
    </>
  );
}

function PublicStart({ onDemo }: { onDemo: () => void }) {
  return (
    <div className="public">
      <header className="public-nav">
        <Brand />
        <div>
          <a href="#features">주요 기능</a>
          <a href="#privacy">데이터 안내</a>
          <Link className="btn small" to="/setup">
            바로 시작하기
          </Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="pill">
              ✦ 초등 돌봄교실 선생님을 위한 AI 업무 도우미
            </div>
            <h1>
              서류는 가볍게,
              <br />
              <em>돌봄은 더 깊게.</em>
            </h1>
            <p>
              반복되는 신청 안내, 운영 계획, 안전 점검, 강사 계약 문서를
              <br className="desktop" /> 한 번의 입력으로 빠르고 정확하게
              작성하세요.
            </p>
            <div className="hero-actions">
              <Link className="btn primary" to="/setup">
                학교 정보 입력하고 시작 <b>→</b>
              </Link>
              <button className="btn ghost" onClick={onDemo}>
                샘플로 둘러보기
              </button>
            </div>
            <div className="trust">
              <span>✓ 회원가입 없음</span>
              <span>✓ 브라우저에만 저장</span>
              <span>✓ 개인정보 AI 전송 전 마스킹</span>
            </div>
          </div>
          <div className="hero-visual">
            <div className="sun"></div>
            <div className="paper-card">
              <div className="paper-top">
                <span className="logo-dot">봄</span>
                <div>
                  <b>2026 돌봄교실 운영 계획</b>
                  <small>해솔초등학교 · 늘봄지원실</small>
                </div>
                <span className="complete">작성 완료</span>
              </div>
              <div className="paper-body">
                <div className="paper-line w80"></div>
                <div className="paper-line w95"></div>
                <div className="paper-line w65"></div>
                <div className="paper-grid">
                  <div>
                    <small>운영 교실</small>
                    <b>2개 교실</b>
                  </div>
                  <div>
                    <small>참여 학생</small>
                    <b>42명</b>
                  </div>
                  <div>
                    <small>운영 시간</small>
                    <b>13:00–17:00</b>
                  </div>
                </div>
                <div className="ai-note">
                  <span>✦</span>
                  <div>
                    <b>AI 문장 검토 완료</b>
                    <small>일정과 첨부 문서를 한 번 더 확인해 주세요.</small>
                  </div>
                </div>
              </div>
            </div>
            <div className="float-card fc1">
              <b>24</b>
              <span>
                바로 쓰는
                <br />
                행정 서식
              </span>
            </div>
            <div className="float-card fc2">
              ✓
              <span>
                개인정보
                <br />
                자동 마스킹
              </span>
            </div>
          </div>
        </section>
        <section className="quick" id="features">
          <div>
            <span>하나의 업무 공간에서</span>
            <h2>선생님의 행정 흐름을 그대로 담았어요</h2>
          </div>
          <div className="quick-grid">
            {[
              [
                "01",
                "학교 정보 한 번만",
                "학교명과 운영시간을 모든 문서에 자동 반영해요.",
              ],
              [
                "02",
                "필요한 서식 바로 찾기",
                "업무 시기와 종류로 24개 핵심 서식을 찾아요.",
              ],
              [
                "03",
                "AI로 초안·검토",
                "공문체 초안을 만들고 빠진 항목을 점검해요.",
              ],
              [
                "04",
                "문서로 바로 활용",
                "DOCX, Markdown, 인쇄용 문서로 내보내요.",
              ],
            ].map((x) => (
              <article key={x[0]}>
                <i>{x[0]}</i>
                <b>{x[1]}</b>
                <p>{x[2]}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="privacy" id="privacy">
          <span className="privacy-icon">⌂</span>
          <div>
            <b>입력한 업무 데이터는 이 브라우저에만 저장됩니다.</b>
            <p>
              별도 계정이나 서버 저장 없이 사용할 수 있으며, 다른 PC로 옮길 때는
              JSON 백업 파일을 이용하세요.
            </p>
          </div>
        </section>
      </main>
      <footer>
        <Brand />
        <span>
          초등 돌봄교실 행정업무 보조 도구 · 최종 문서는 담당자가 학교 지침에
          따라 확인해 주세요.
        </span>
      </footer>
    </div>
  );
}

function Brand() {
  return (
    <Link to="/" className="brand">
      <span>봄</span>
      <div>
        <b>돌봄이지</b>
        <small>DOLBOM EASY AI</small>
      </div>
    </Link>
  );
}

function Setup({
  initial,
  onSave,
}: {
  initial: SchoolProfile;
  onSave: (p: SchoolProfile) => Promise<void>;
}) {
  const [p, setP] = useState(initial);
  const nav = useNavigate();
  const set = (k: keyof SchoolProfile, v: string | number) =>
    setP({ ...p, [k]: v });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(p);
    nav("/dashboard");
  };
  return (
    <div className="setup-page">
      <header>
        <Brand />
        <span>
          <b>1</b> 학교 정보 <i></i>
          <b className="muted">2</b> 업무 시작
        </span>
      </header>
      <main>
        <div className="setup-intro">
          <div className="pill">3분이면 충분해요</div>
          <h1>
            우리 학교 정보를
            <br />
            먼저 알려주세요.
          </h1>
          <p>
            한 번 입력한 정보는 앞으로 만드는 모든 문서에 자동으로 채워집니다.
          </p>
          <div className="local-note">
            <I>⌂</I>
            <div>
              <b>현재 브라우저에만 저장돼요</b>
              <span>서버나 다른 사용자에게 전송되지 않습니다.</span>
            </div>
          </div>
        </div>
        <form className="setup-form" onSubmit={submit}>
          <div className="form-heading">
            <span>01</span>
            <div>
              <h2>기본 정보</h2>
              <p>문서의 기관명과 시행 정보에 사용됩니다.</p>
            </div>
          </div>
          <div className="field-grid">
            <Field label="학교명 *">
              <input
                required
                value={p.schoolName}
                onChange={(e) => set("schoolName", e.target.value)}
                placeholder="예: 해솔초등학교"
              />
            </Field>
            <Field label="학년도 *">
              <select
                value={p.schoolYear}
                onChange={(e) => set("schoolYear", e.target.value)}
              >
                <option>2026</option>
                <option>2027</option>
              </select>
            </Field>
            <Field label="지역">
              <input
                value={p.region}
                onChange={(e) => set("region", e.target.value)}
                placeholder="예: 서울특별시"
              />
            </Field>
            <Field label="담당 부서">
              <input
                value={p.departmentName}
                onChange={(e) => set("departmentName", e.target.value)}
              />
            </Field>
          </div>
          <div className="form-heading">
            <span>02</span>
            <div>
              <h2>운영 정보</h2>
              <p>기본 운영 현황을 알려주세요.</p>
            </div>
          </div>
          <div className="field-grid">
            <Field label="담당자명 *">
              <input
                required
                value={p.managerName}
                onChange={(e) => set("managerName", e.target.value)}
              />
            </Field>
            <Field label="학교 연락처">
              <input
                value={p.officePhone}
                onChange={(e) => set("officePhone", e.target.value)}
                placeholder="02-000-0000"
              />
            </Field>
            <Field label="돌봄 교실 수">
              <input
                type="number"
                min="1"
                value={p.classCount}
                onChange={(e) => set("classCount", +e.target.value)}
              />
            </Field>
            <Field label="참여 학생 수">
              <input
                type="number"
                min="0"
                value={p.studentCount}
                onChange={(e) => set("studentCount", +e.target.value)}
              />
            </Field>
            <Field label="기본 시작 시간">
              <input
                type="time"
                value={p.startTime}
                onChange={(e) => set("startTime", e.target.value)}
              />
            </Field>
            <Field label="기본 종료 시간">
              <input
                type="time"
                value={p.endTime}
                onChange={(e) => set("endTime", e.target.value)}
              />
            </Field>
          </div>
          <button className="btn primary wide">
            저장하고 업무 시작하기 <b>→</b>
          </button>
          <small className="consent">
            계속하면 로컬 데이터 저장 안내를 확인하고 동의한 것으로 간주합니다.
          </small>
        </form>
      </main>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Shell({ ws }: { ws: Workspace }) {
  return (
    <div className="app-shell">
      <aside>
        <Brand />
        <nav>
          <small>업무 공간</small>
          <NavLink end to="/dashboard">
            <I>⌂</I>오늘의 업무
          </NavLink>
          <NavLink end to="/forms">
            <I>▦</I>서식 라이브러리
          </NavLink>
          <NavLink end className="template-nav" to="/templates">
            <I>★</I>내 문서 템플릿{" "}
            <b>{Object.keys(ws.documentTemplates ?? {}).length}</b>
          </NavLink>
          <small>업무 관리</small>
          <NavLink end to="/safety">
            <I>◇</I>안전·귀가
          </NavLink>
          <NavLink end to="/snack">
            <I>◒</I>간식·급식
          </NavLink>
          <Link to="/forms?category=instructor">
            <I>♧</I>강사·인력
          </Link>
          <small>내 작업공간</small>
          <NavLink end to="/settings">
            <I>⚙</I>데이터 백업·초기화
          </NavLink>
        </nav>
      </aside>
      <div className="content">
        <header className="app-top">
          <div>
            <b>{ws.schoolProfile.schoolName}</b>
            <span>{ws.schoolProfile.schoolYear}학년도</span>
          </div>
          <div className="top-actions">
            <span className="local-badge">● 이 PC 브라우저에 저장 중</span>
            <Link to="/forms" className="btn primary small">
              ＋ 새 문서
            </Link>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Dashboard({ ws }: { ws: Workspace }) {
  const drafted = Object.keys(ws.drafts).length;
  const templateCount = Object.keys(ws.documentTemplates ?? {}).length;
  return (
    <div className="dashboard">
      <div className="welcome">
        <div>
          <span>
            {new Date().toLocaleDateString("ko-KR", {
              month: "long",
              day: "numeric",
              weekday: "long",
            })}
          </span>
          <h1>선생님, 안녕하세요.</h1>
          <p>
            로그인 없이 바로 시작하세요. 작업 내용은 현재 PC 브라우저에만
            저장됩니다.
          </p>
        </div>
        <div className="weather-art">
          ☀<span>♧</span>
        </div>
      </div>
      <Link to="/templates" className="template-feature">
        <span>★</span>
        <div>
          <small>MY DOCUMENT TEMPLATE</small>
          <h2>내 문서 템플릿</h2>
          <p>
            자주 쓰는 결재 문서와 가정통신문 양식을 저장하고, 새 문서에 바로
            적용하세요.
          </p>
        </div>
        <b>
          {templateCount ? `${templateCount}개 관리하기` : "첫 템플릿 만들기"} →
        </b>
      </Link>
      <section className="stats">
        <article>
          <I>▤</I>
          <div>
            <small>작성한 문서</small>
            <b>
              {drafted}
              <em>건</em>
            </b>
          </div>
        </article>
        <article>
          <I>★</I>
          <div>
            <small>저장한 템플릿</small>
            <b>
              {templateCount}
              <em>개</em>
            </b>
          </div>
        </article>
        <article>
          <I>◒</I>
          <div>
            <small>참여 학생</small>
            <b>
              {ws.schoolProfile.studentCount}
              <em>명</em>
            </b>
          </div>
        </article>
        <article>
          <I>♡</I>
          <div>
            <small>운영 교실</small>
            <b>
              {ws.schoolProfile.classCount}
              <em>개</em>
            </b>
          </div>
        </article>
      </section>
      <section className="dash-grid">
        <div>
          <SectionTitle sub="시기에 맞춰 준비할 업무를 모았어요">
            지금 하면 좋은 업무
          </SectionTitle>
          <div className="task-list">
            {forms.slice(2, 6).map((f, i) => (
              <Link to={`/forms/${f.id}`} key={f.id}>
                <span className={`task-icon c${i}`}>
                  {["✦", "▤", "◎", "◇"][i]}
                </span>
                <div>
                  <b>{f.title}</b>
                  <small>{f.description}</small>
                </div>
                <span className="due">{f.timing}</span>
                <i>›</i>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <SectionTitle sub="자주 찾는 기능을 바로 시작하세요">
            빠른 시작
          </SectionTitle>
          <div className="quick-start">
            <Link to="/templates">
              <span>★</span>
              <b>내 템플릿</b>
              <small>저장·적용</small>
            </Link>
            <Link to="/forms">
              <span>▦</span>
              <b>서식 찾기</b>
              <small>24개 서식</small>
            </Link>
            <Link to="/snack">
              <span>◒</span>
              <b>간식비 계산</b>
              <small>자동 계산</small>
            </Link>
            <Link to="/settings">
              <span>⇩</span>
              <b>데이터 백업</b>
              <small>JSON 저장</small>
            </Link>
          </div>
          <div className="notice-card">
            <span>!</span>
            <div>
              <b>개인정보를 한 번 더 확인해 주세요</b>
              <p>AI 기능 이용 전 학생 이름과 연락처는 자동으로 가려집니다.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
function SectionTitle({
  children,
  sub,
}: {
  children: React.ReactNode;
  sub: string;
}) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      <p>{sub}</p>
    </div>
  );
}

function FormLibrary({ ws }: { ws: Workspace }) {
  const params = new URLSearchParams(location.search);
  const [cat, setCat] = useState(params.get("category") || "all");
  const [q, setQ] = useState("");
  const list = useMemo(
    () =>
      forms.filter(
        (f) =>
          (cat === "all" || f.category === cat) &&
          `${f.title}${f.description}${f.code}`.includes(q),
      ),
    [cat, q],
  );
  return (
    <div className="library">
      <div className="page-title">
        <div>
          <span>DOCUMENT LIBRARY</span>
          <h1>필요한 서식을 바로 찾아보세요.</h1>
          <p>
            학교 정보는 자동으로 채워지고, 선생님은 핵심 내용만 입력하면 돼요.
          </p>
        </div>
        <div className="doc-count">
          <b>{forms.length}</b>
          <span>
            사용 가능한
            <br />
            업무 서식
          </span>
        </div>
      </div>
      <div className="search">
        <span>⌕</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="서식명이나 업무 내용으로 검색하세요"
        />
      </div>
      <div className="category-tabs">
        {categories.map((c) => (
          <button
            className={cat === c.id ? "active" : ""}
            onClick={() => setCat(c.id)}
            key={c.id}
          >
            <i>{c.icon}</i>
            {c.label}
          </button>
        ))}
      </div>
      <div className="library-meta">
        <b>{categories.find((c) => c.id === cat)?.label}</b>
        <span>{list.length}개 서식</span>
      </div>
      <div className="form-cards">
        {list.map((f) => (
          <article key={f.id}>
            <div className="form-card-top">
              <span className={`category-dot ${f.category}`}>
                {categories.find((c) => c.id === f.category)?.icon}
              </span>
              <span className="timing">{f.timing}</span>
            </div>
            <small>{f.code}</small>
            <h3>{f.title}</h3>
            <p>{f.description}</p>
            <div className="card-foot">
              <span>{ws.drafts[f.id] ? "● 작성 중" : "○ 미작성"}</span>
              <Link to={`/forms/${f.id}`}>
                {ws.drafts[f.id] ? "이어 쓰기" : "작성하기"} →
              </Link>
            </div>
          </article>
        ))}
      </div>
      {list.length === 0 && (
        <div className="empty">
          검색 결과가 없어요. 다른 검색어를 입력해 보세요.
        </div>
      )}
    </div>
  );
}

function SchoolFormEditor({
  ws,
  onUpdate,
  flash,
}: {
  ws: Workspace;
  onUpdate: (w: Workspace) => Promise<void>;
  flash: (s: string) => void;
}) {
  const { id } = useParams();
  const form = forms.find((item) => item.id === id) ?? forms[0];
  const saved = ws.drafts[form.id];
  const templates = Object.values(ws.documentTemplates ?? {}).filter(
    (item) => item.format === "docx" && item.fileDataBase64,
  );
  const [values, setValues] = useState<Record<string, string>>(
    saved?.values ?? { date: new Date().toISOString().slice(0, 10) },
  );
  const [content, setContent] = useState(
    saved?.content ?? generateDocument(form, ws.schoolProfile, values),
  );
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [appliedTemplate, setAppliedTemplate] = useState("");
  const [templatePreview, setTemplatePreview] = useState("");
  const [templatePreviewError, setTemplatePreviewError] = useState("");
  const [templatePreviewLoading, setTemplatePreviewLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const nav = useNavigate();
  useEffect(() => {
    if (!saved) setContent(generateDocument(form, ws.schoolProfile, values));
  }, [values, form.id]);
  useEffect(() => {
    if (!appliedTemplate) {
      setTemplatePreview("");
      setTemplatePreviewError("");
      setTemplatePreviewLoading(false);
      return;
    }
    const template = ws.documentTemplates[appliedTemplate];
    if (!template) return;
    let active = true;
    setTemplatePreviewLoading(true);
    setTemplatePreviewError("");
    const timer = window.setTimeout(() => {
      buildSchoolTemplatePreview(template, content)
        .then((html) => {
          if (active) setTemplatePreview(html);
        })
        .catch((error) => {
          if (active)
            setTemplatePreviewError(
              error instanceof Error
                ? error.message
                : "학교 양식 미리보기를 만들 수 없습니다.",
            );
        })
        .finally(() => {
          if (active) setTemplatePreviewLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [appliedTemplate, content, ws.documentTemplates]);
  const saveDraft = () =>
    onUpdate({
      ...ws,
      drafts: {
        ...ws.drafts,
        [form.id]: {
          formId: form.id,
          values,
          content,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  const applyTemplate = () => {
    if (!selectedTemplate) return;
    setAppliedTemplate(selectedTemplate);
    setTab("preview");
    flash(
      `“${ws.documentTemplates[selectedTemplate]?.name}” 학교 양식을 적용했어요.`,
    );
  };
  const downloadApplied = async () => {
    const template = ws.documentTemplates[appliedTemplate];
    if (!template) return;
    try {
      await exportWithSchoolTemplate(template, content, form.title);
      flash("학교 양식에 맞춘 DOCX를 내려받았어요.");
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "템플릿 적용 중 문제가 발생했습니다.",
      );
    }
  };
  const ai = async () => {
    setAiLoading(true);
    try {
      const response = await fetch("/.netlify/functions/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "draft",
          formId: form.id,
          tone: "official",
          schoolContext: ws.schoolProfile,
          payload: values,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setContent(data.draft || data.content || content);
      flash("AI 초안을 문서에 반영했어요.");
    } catch {
      setContent(
        content +
          "\n\n[AI 검토 제안]\n• 시행 일정과 첨부 문서명을 확인하세요.\n• 학교별 지침에 맞는 표현인지 최종 검토하세요.",
      );
      flash("AI 연결 전이라 기본 검토 의견을 반영했어요.");
    } finally {
      setAiLoading(false);
    }
  };
  return (
    <div className="editor">
      <div className="editor-head">
        <button onClick={() => nav("/forms")}>←</button>
        <div>
          <small>{form.code}</small>
          <h1>{form.title}</h1>
        </div>
        <div>
          <button className="btn ghost small" onClick={saveDraft}>
            임시 저장
          </button>
          {appliedTemplate && (
            <button className="btn primary small" onClick={downloadApplied}>
              학교 양식으로 내려받기
            </button>
          )}
          <button
            className="btn ghost small"
            onClick={() => exportDocx(form.title, content)}
          >
            일반 Word
          </button>
        </div>
      </div>
      <div className="editor-layout">
        <div className="editor-input">
          <div className="template-apply">
            <div className="template-apply-title">
              <span>★</span>
              <div>
                <b>학교 문서 양식 적용</b>
                <small>
                  업로드해 둔 실제 학교 DOCX 양식에 현재 본문을 넣습니다.
                </small>
              </div>
              <Link to="/templates">양식 등록·관리</Link>
            </div>
            {templates.length ? (
              <>
                <select
                  value={selectedTemplate}
                  onChange={(event) => {
                    setSelectedTemplate(event.target.value);
                    setAppliedTemplate("");
                  }}
                >
                  <option value="">적용할 학교 양식을 선택하세요</option>
                  {templates.map((template) => (
                    <option value={template.id} key={template.id}>
                      {template.name} · {template.fileName}
                    </option>
                  ))}
                </select>
                <button disabled={!selectedTemplate} onClick={applyTemplate}>
                  선택한 학교 양식 불러오기
                </button>
                {appliedTemplate && (
                  <div className="template-applied">
                    ✓ {ws.documentTemplates[appliedTemplate]?.name} 적용됨 ·
                    최종 DOCX를 내려받을 수 있어요.
                  </div>
                )}
              </>
            ) : (
              <div className="template-empty">
                <span>등록된 학교 양식이 없어요.</span>
                <Link className="template-register-link" to="/templates">
                  학교 양식 파일 등록하기
                </Link>
              </div>
            )}
          </div>
          <div className="step-label">
            <span>1</span>
            <div>
              <b>문서 내용을 입력하세요</b>
              <small>입력 내용은 현재 PC 브라우저에 자동 반영됩니다.</small>
            </div>
          </div>
          <div className="school-context">
            <span>{ws.schoolProfile.schoolName.charAt(0)}</span>
            <div>
              <b>{ws.schoolProfile.schoolName}</b>
              <small>
                {ws.schoolProfile.schoolYear}학년도 ·{" "}
                {ws.schoolProfile.departmentName}
              </small>
            </div>
            <Link to="/setup">수정</Link>
          </div>
          {form.fields.map((field) => (
            <Field
              key={field.key}
              label={field.label + (field.key === "purpose" ? " *" : "")}
            >
              {field.key === "details" || field.key === "purpose" ? (
                <textarea
                  rows={field.key === "details" ? 5 : 3}
                  value={values[field.key] || ""}
                  onChange={(event) =>
                    setValues({ ...values, [field.key]: event.target.value })
                  }
                  placeholder={field.placeholder}
                />
              ) : (
                <input
                  type={field.type || "text"}
                  value={values[field.key] || ""}
                  onChange={(event) =>
                    setValues({ ...values, [field.key]: event.target.value })
                  }
                  placeholder={field.placeholder}
                />
              )}
            </Field>
          ))}
          <div className="ai-box">
            <div>
              <span>✦</span>
              <div>
                <b>AI로 공문 초안 다듬기</b>
                <small>개인정보를 가린 뒤 문장과 누락 항목을 검토해요.</small>
              </div>
            </div>
            <button onClick={ai} disabled={aiLoading}>
              {aiLoading ? "작성 중…" : "AI 초안 만들기"}
            </button>
            <details>
              <summary>AI 전송 전 마스킹 미리보기</summary>
              <pre>{maskPii(JSON.stringify(values, null, 2))}</pre>
            </details>
          </div>
          <div className="checklist">
            <b>제출 전 확인</b>
            {form.checklist.map((item) => (
              <label key={item}>
                <input type="checkbox" /> {item}
              </label>
            ))}
          </div>
        </div>
        <div className="preview-panel">
          <div className="preview-tabs">
            <button
              className={tab === "edit" ? "active" : ""}
              onClick={() => setTab("edit")}
            >
              직접 편집
            </button>
            <button
              className={tab === "preview" ? "active" : ""}
              onClick={() => setTab("preview")}
            >
              최종서식 미리보기
            </button>
            <span>담당자 확인 필요</span>
          </div>
          {tab === "edit" ? (
            <textarea
              className="doc-editor"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          ) : (
            <div
              className={`paper-preview ${appliedTemplate ? "school-template-preview" : ""}`}
            >
              {appliedTemplate ? (
                <>
                  <div className="preview-template-label">
                    <span>적용된 학교 양식</span>
                    <b>{ws.documentTemplates[appliedTemplate]?.name}</b>
                  </div>
                  {templatePreviewLoading ? (
                    <div className="template-preview-status">
                      학교 양식을 미리보기에 반영하고 있어요…
                    </div>
                  ) : templatePreviewError ? (
                    <div className="template-preview-status error">
                      {templatePreviewError}
                    </div>
                  ) : (
                    <div
                      className="docx-preview-content"
                      dangerouslySetInnerHTML={{ __html: templatePreview }}
                    />
                  )}
                </>
              ) : (
                content
                  .split("\n")
                  .map((line, index) =>
                    index === 0 ? (
                      <h2 key={index}>{line}</h2>
                    ) : (
                      <p key={index}>{line || "\u00a0"}</p>
                    ),
                  )
              )}
            </div>
          )}
          <div className="export-bar">
            <button
              onClick={() =>
                navigator.clipboard
                  .writeText(content)
                  .then(() => flash("문서 내용을 복사했어요."))
              }
            >
              ▣ 복사
            </button>
            {appliedTemplate && (
              <button
                className="school-template-download"
                onClick={downloadApplied}
              >
                ★ 학교 양식 DOCX
              </button>
            )}
            <button onClick={() => exportDocx(form.title, content)}>
              ↓ 일반 Word
            </button>
            <button onClick={() => exportHangulHtml(form.title, content)}>
              ↓ 한글용(.html)
            </button>
            <button onClick={() => window.print()}>▤ 인쇄 / PDF</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ModulePage({
  title,
  eyebrow,
  desc,
  category,
  calculator,
}: {
  title: string;
  eyebrow: string;
  desc: string;
  category: string;
  calculator?: boolean;
}) {
  const selected = forms.filter((f) => f.category === category);
  const [unit, setUnit] = useState(2500),
    [days, setDays] = useState(20),
    [count, setCount] = useState(40);
  return (
    <div className="module">
      <div className="module-hero">
        <span>{eyebrow}</span>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {calculator && (
        <div className="calculator">
          <div>
            <b>간식비 빠른 계산</b>
            <p>단가 × 제공일수 × 인원으로 총액을 계산합니다.</p>
          </div>
          <Field label="1일 단가">
            <input
              type="number"
              value={unit}
              onChange={(e) => setUnit(+e.target.value)}
            />
          </Field>
          <Field label="제공일수">
            <input
              type="number"
              value={days}
              onChange={(e) => setDays(+e.target.value)}
            />
          </Field>
          <Field label="학생 수">
            <input
              type="number"
              value={count}
              onChange={(e) => setCount(+e.target.value)}
            />
          </Field>
          <div className="total">
            <small>예상 총액</small>
            <b>{(unit * days * count).toLocaleString()}원</b>
          </div>
        </div>
      )}
      <SectionTitle sub="업무 순서에 맞춰 필요한 문서를 준비하세요">
        관련 업무 서식
      </SectionTitle>
      <div className="task-list module-list">
        {selected.map((f, i) => (
          <Link to={`/forms/${f.id}`} key={f.id}>
            <span className={`task-icon c${i % 4}`}>
              {categories.find((c) => c.id === f.category)?.icon}
            </span>
            <div>
              <b>{f.title}</b>
              <small>{f.description}</small>
            </div>
            <span className="due">{f.timing}</span>
            <i>›</i>
          </Link>
        ))}
      </div>
    </div>
  );
}

function SchoolTemplateLibrary({
  ws,
  onUpdate,
  flash,
}: {
  ws: Workspace;
  onUpdate: (w: Workspace) => Promise<void>;
  flash: (s: string) => void;
}) {
  const items = Object.values(ws.documentTemplates ?? {}).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedId, setSelectedId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<Awaited<
    ReturnType<typeof analyzeSchoolTemplate>
  > | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const selected = ws.documentTemplates[selectedId];
  const resetUpload = () => {
    setSelectedId("");
    setFile(null);
    setAnalysis(null);
    setName("");
    setDescription("");
    setConfirmed(false);
    if (inputRef.current) inputRef.current.value = "";
  };
  const chooseFile = async (chosen?: File) => {
    if (!chosen) return;
    setBusy(true);
    setFile(chosen);
    setName(chosen.name.replace(/\.[^.]+$/, ""));
    setConfirmed(false);
    setSelectedId("");
    const result = await analyzeSchoolTemplate(chosen);
    setAnalysis(result);
    setBusy(false);
    if (result.possibleBody)
      alert(
        "양식 안에 기존 본문이 남아 있을 가능성이 있습니다. 제목·표·결재란처럼 유지할 서식 요소를 제외한 예시 본문은 모두 삭제한 뒤 등록해 주세요.",
      );
  };
  const save = async () => {
    if (!file || !analysis?.supported || !analysis.markerFound) {
      alert("사용 가능한 DOCX 양식과 {{본문}} 위치를 먼저 확인해 주세요.");
      return;
    }
    if (!name.trim()) {
      alert("양식 이름을 입력해 주세요.");
      return;
    }
    if (!confirmed) {
      alert("기존 본문 삭제 및 {{본문}} 위치 확인에 체크해 주세요.");
      return;
    }
    setBusy(true);
    try {
      const now = new Date().toISOString();
      const item: DocumentTemplate = {
        id: crypto.randomUUID(),
        name: name.trim(),
        description: description.trim(),
        format: "docx",
        fileName: file.name,
        fileSize: file.size,
        fileDataBase64: await fileToBase64(file),
        bodyMarker: "{{본문}}",
        detectedTextLength: analysis.detectedTextLength,
        content: "",
        createdAt: now,
        updatedAt: now,
      };
      await onUpdate({
        ...ws,
        documentTemplates: { ...(ws.documentTemplates ?? {}), [item.id]: item },
      });
      setSelectedId(item.id);
      setFile(null);
      setAnalysis(null);
      setConfirmed(false);
      if (inputRef.current) inputRef.current.value = "";
      flash("학교 문서 양식을 이 브라우저에 저장했어요.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (item: DocumentTemplate) => {
    if (!confirm(`“${item.name}” 양식을 삭제할까요?`)) return;
    const next = { ...(ws.documentTemplates ?? {}) };
    delete next[item.id];
    await onUpdate({ ...ws, documentTemplates: next });
    if (selectedId === item.id) resetUpload();
  };
  const size = (bytes?: number) =>
    bytes ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : "—";
  return (
    <div className="templates-page school-template-page">
      <div className="template-page-hero">
        <div>
          <span>★ SCHOOL DOCUMENT TEMPLATE</span>
          <h1>학교 문서 양식</h1>
          <p>
            학교에서 실제 사용하는 빈 문서 파일을 등록하고, 작성한 내용을 그
            양식에 맞춰 내려받으세요.
          </p>
        </div>
        <div>
          <button className="btn primary" onClick={resetUpload}>
            ＋ 학교 양식 등록
          </button>
        </div>
      </div>
      <div className="format-decision">
        <div className="format-best">
          <span>권장</span>
          <b>DOCX로 등록</b>
          <p>
            표·결재란·머리말을 유지하면서 작성 내용을 자동 삽입하고, 한/글과
            Word에서 다시 편집할 수 있습니다.
          </p>
        </div>
        <div>
          <b>HWP·HWPX</b>
          <p>
            한/글에서 <strong>다른 이름으로 저장 → Word 문서(.docx)</strong>로
            변환한 뒤 등록해 주세요.
          </p>
        </div>
        <div>
          <b>PDF</b>
          <p>
            출력 모양은 보존되지만 편집 가능한 본문 자동 삽입에는 적합하지 않아
            템플릿으로 받지 않습니다.
          </p>
        </div>
      </div>
      <div className="template-local-banner">
        <I>⌂</I>
        <div>
          <b>내 PC 전용 양식 보관함</b>
          <p>
            업로드 파일은 서버로 전송하지 않고 현재 브라우저 IndexedDB에
            저장합니다. 사이트 데이터 삭제 전 전체 백업을 내려받으세요.
          </p>
        </div>
        <Link to="/settings">백업·초기화 설정 →</Link>
      </div>
      <div className="template-workspace">
        <aside>
          <div className="template-list-head">
            <b>저장된 학교 양식</b>
            <span>{items.filter((item) => item.format === "docx").length}</span>
          </div>
          {items.length ? (
            items.map((item) => (
              <button
                className={selectedId === item.id ? "active" : ""}
                key={item.id}
                onClick={() => {
                  setSelectedId(item.id);
                  setFile(null);
                  setAnalysis(null);
                }}
              >
                <span>{item.format === "docx" ? "W" : "!"}</span>
                <div>
                  <b>{item.name}</b>
                  <small>
                    {item.format === "docx"
                      ? `${item.fileName} · ${size(item.fileSize)}`
                      : "이전 텍스트 템플릿 · 재등록 필요"}
                  </small>
                </div>
              </button>
            ))
          ) : (
            <div className="template-list-empty">
              <span>★</span>
              <b>저장된 학교 양식이 없어요</b>
              <p>오른쪽 안내에 따라 빈 DOCX 양식을 등록해 보세요.</p>
            </div>
          )}
        </aside>
        <section className="template-builder">
          {selected ? (
            <>
              <div className="template-builder-head">
                <div>
                  <span>저장된 학교 양식</span>
                  <h2>{selected.name}</h2>
                </div>
                <div>
                  {selected.fileDataBase64 && (
                    <button onClick={() => downloadStoredTemplate(selected)}>
                      원본 받기
                    </button>
                  )}
                  <button className="delete" onClick={() => remove(selected)}>
                    삭제
                  </button>
                </div>
              </div>
              {selected.format === "docx" ? (
                <div className="stored-template-detail">
                  <span className="docx-badge">DOCX</span>
                  <div>
                    <b>{selected.fileName}</b>
                    <p>
                      {selected.description || "설명 없음"} ·{" "}
                      {size(selected.fileSize)}
                    </p>
                  </div>
                  <Link className="btn primary" to="/forms">
                    이 양식으로 문서 만들기
                  </Link>
                </div>
              ) : (
                <div className="legacy-template-warning">
                  <b>이전 방식으로 저장한 텍스트 템플릿입니다.</b>
                  <p>
                    실제 학교 문서 파일을 적용하려면 이 항목을 삭제하고 DOCX
                    양식을 새로 등록해 주세요.
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="template-builder-head">
                <div>
                  <span>새 학교 양식 등록</span>
                  <h2>실제 사용하는 빈 문서 양식을 첨부하세요</h2>
                </div>
              </div>
              <ol className="upload-steps">
                <li>
                  <span>1</span>
                  <div>
                    <b>한/글 원본을 DOCX로 저장</b>
                    <p>
                      HWP/HWPX 파일은 한/글에서 열고 ‘다른 이름으로 저장’에서
                      Word 문서(.docx)를 선택하세요.
                    </p>
                  </div>
                </li>
                <li>
                  <span>2</span>
                  <div>
                    <b>기존 본문을 모두 삭제</b>
                    <p>
                      표, 결재란, 머리말, 로고, 쪽 설정은 남기고 이전 문서의
                      제목·날짜·안내문 등 본문 내용은 지워 주세요.
                    </p>
                  </div>
                </li>
                <li>
                  <span>3</span>
                  <div>
                    <b>
                      본문 위치에 <code>{"{{본문}}"}</code> 입력
                    </b>
                    <p>
                      작성 결과가 들어갈 한 곳에 정확히 입력한 뒤 파일을
                      저장하고 아래에서 첨부하세요.
                    </p>
                  </div>
                </li>
              </ol>
              <input
                hidden
                ref={inputRef}
                type="file"
                accept=".docx,.hwp,.hwpx,.pdf"
                onChange={(event) => chooseFile(event.target.files?.[0])}
              />
              <button
                className={`template-dropzone ${analysis?.supported && analysis.markerFound ? "ready" : ""}`}
                onClick={() => inputRef.current?.click()}
              >
                <span>
                  {busy
                    ? "…"
                    : analysis?.supported && analysis.markerFound
                      ? "✓"
                      : "⇧"}
                </span>
                <b>{file ? file.name : "학교 양식 파일 선택"}</b>
                <small>
                  DOCX 권장 · HWP/HWPX/PDF 선택 시 변환 방법을 안내합니다 · 최대
                  10MB
                </small>
              </button>
              {analysis && (
                <div
                  className={`template-analysis ${analysis.supported && analysis.markerFound ? "success" : "error"}`}
                >
                  <b>
                    {analysis.supported && analysis.markerFound
                      ? "양식 확인 완료"
                      : "등록 전 파일을 수정해 주세요"}
                  </b>
                  <p>{analysis.message}</p>
                  {analysis.possibleBody && (
                    <strong>
                      ⚠ 문서에 글자가 많이 남아 있습니다. 기존 본문이 모두
                      삭제되었는지 다시 확인하세요.
                    </strong>
                  )}
                </div>
              )}
              {analysis?.supported && analysis.markerFound && (
                <>
                  <div className="template-fields">
                    <Field label="양식 이름 *">
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="예: 우리 학교 가정통신문 양식"
                      />
                    </Field>
                    <Field label="사용 설명">
                      <input
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="예: 학부모 안내문 작성 시 사용"
                      />
                    </Field>
                  </div>
                  <label className="body-delete-confirm">
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                    />
                    <span>
                      <b>
                        기존 본문을 모두 삭제했고, 새 본문 위치에 {"{{본문}}"}을
                        넣었습니다.
                      </b>
                      <small>
                        남아 있는 기존 내용은 최종 문서에도 그대로 표시될 수
                        있습니다.
                      </small>
                    </span>
                  </label>
                  <div className="template-builder-actions">
                    <button
                      className="btn primary"
                      disabled={busy || !confirmed}
                      onClick={save}
                    >
                      {busy ? "저장 중…" : "이 PC에 학교 양식 저장"}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Settings({
  ws,
  onUpdate,
  onReset,
}: {
  ws: Workspace;
  onUpdate: (w: Workspace) => Promise<void>;
  onReset: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const backup = () =>
    download(
      new Blob(
        [
          JSON.stringify(
            { ...ws, documentTemplates: ws.documentTemplates ?? {} },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
      `${ws.schoolProfile.schoolName}-${ws.schoolProfile.schoolYear}-돌봄이지-전체백업.json`,
    );
  const restore = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const parsed = JSON.parse(String(r.result));
        if (parsed.schoolProfile && parsed.drafts)
          onUpdate({
            ...parsed,
            documentTemplates: parsed.documentTemplates ?? {},
          });
        else alert("올바른 돌봄이지 백업 파일이 아닙니다.");
      } catch {
        alert("파일을 읽을 수 없습니다.");
      }
    };
    r.readAsText(file);
  };
  const clearDrafts = () =>
    confirm("작성 중인 문서만 모두 삭제할까요? 템플릿은 유지됩니다.") &&
    onUpdate({ ...ws, drafts: {} });
  const clearTemplates = () =>
    confirm("내 문서 템플릿을 모두 삭제할까요? 먼저 JSON 백업을 권장합니다.") &&
    onUpdate({ ...ws, documentTemplates: {} });
  return (
    <div className="settings">
      <div className="page-title">
        <div>
          <span>LOCAL DATA CONTROL</span>
          <h1>데이터 백업 및 초기화</h1>
          <p>
            로그인 없이 사용하는 현재 PC의 업무 데이터와 문서 템플릿을 직접
            관리하세요.
          </p>
        </div>
      </div>
      <div className="storage-status">
        <span>⌂</span>
        <div>
          <b>현재 브라우저 로컬 저장소 사용 중</b>
          <p>
            돌봄이지는 로그인 쿠키를 사용하지 않습니다. 아래 삭제 기능은 이
            사이트가 저장한 IndexedDB 데이터만 정리하며 브라우저 전체 캐시는
            변경하지 않습니다.
          </p>
        </div>
        <strong>
          {Object.keys(ws.drafts).length}개 문서 ·{" "}
          {Object.keys(ws.documentTemplates ?? {}).length}개 템플릿
        </strong>
      </div>
      <div className="settings-grid">
        <section>
          <I>⇩</I>
          <div>
            <h2>전체 데이터 백업</h2>
            <p>
              작성 문서와 업로드한 학교 양식 파일을 하나의 JSON 백업으로
              저장합니다. PC를 바꾸거나 브라우저 데이터를 삭제하기 전에
              내려받으세요.
            </p>
            <button className="btn primary" onClick={backup}>
              전체 백업 내보내기
            </button>
          </div>
        </section>
        <section>
          <I>⇧</I>
          <div>
            <h2>백업 파일 복원</h2>
            <p>
              다른 PC에서 만든 전체 백업 파일을 이 브라우저에 복원합니다. 기존
              데이터는 백업 내용으로 교체됩니다.
            </p>
            <input
              ref={input}
              hidden
              type="file"
              accept=".json"
              onChange={(e) => restore(e.target.files?.[0])}
            />
            <button
              className="btn ghost"
              onClick={() => input.current?.click()}
            >
              JSON 백업 선택
            </button>
          </div>
        </section>
        <section>
          <I>▤</I>
          <div>
            <h2>작성 문서만 비우기</h2>
            <p>
              업로드한 학교 문서 양식은 유지하고 임시 저장한 작성 문서만
              삭제합니다.
            </p>
            <button className="btn ghost" onClick={clearDrafts}>
              작성 문서 삭제
            </button>
          </div>
        </section>
        <section>
          <I>★</I>
          <div>
            <h2>학교 문서 양식만 비우기</h2>
            <p>
              이 브라우저에 저장한 학교 DOCX 양식만 삭제합니다. 필요하면 원본
              파일이나 전체 JSON 백업에서 다시 등록할 수 있습니다.
            </p>
            <button className="btn ghost" onClick={clearTemplates}>
              학교 양식 삭제
            </button>
          </div>
        </section>
        <section className="danger settings-wide">
          <I>!</I>
          <div>
            <h2>이 사이트의 모든 로컬 데이터 삭제</h2>
            <p>
              학교 정보, 작성 문서, 개인 템플릿을 현재 브라우저에서 모두
              삭제합니다. 돌봄이지 첫 화면으로 돌아가며 되돌릴 수 없습니다.
            </p>
            <button
              className="btn danger-btn"
              onClick={() =>
                confirm(
                  "돌봄이지가 이 브라우저에 저장한 모든 데이터를 삭제할까요?",
                ) && onReset()
              }
            >
              모든 로컬 데이터 초기화
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
