import { DOCS } from "./docs.js?v=20261227b";
import { deepReport, profileLines, resultPreface, summaryInterpret } from "./interpret.js?v=20261227b";
import {
  GENDERS,
  PUBLIC_CODE,
  REGIONS,
  SCALE_ORDER,
  SCALES,
  TEST_NAME,
  editionLabel,
  gradeLabel,
  gradesFor,
  itemsFor,
  likertFor,
  nowHint,
  trackLabel,
  tracksFor,
} from "./items.js?v=20261227b";
import { store, usingCloud } from "./storage.js?v=20261227b";
import { scoreAnswers } from "./scoring.js?v=20261227b";

const TOTAL_ITEMS = itemsFor("univ").length;
const MAINTENANCE_MODE = false;

function devMode() {
  return new URLSearchParams(location.search).get("mode") === "dev";
}

function expertGateMode() {
  // 운영(=Supabase 연결)에서도 EXP- 코드로 전문가 자료를 열 수 있게 합니다.
  // (이메일 로그인/코드 해금 둘 다 지원)
  return usingCloud() ? "both" : "code";
}

function buildVersion() {
  // app.js?v=YYYYMMDDx 를 버전으로 사용합니다.
  try {
    return new URL(import.meta.url).searchParams.get("v") || "";
  } catch {
    return "";
  }
}

const expertGate = {
  code: "",
  email: "",
  password: "",
  applyName: "",
  applyOrg: "",
  applyRole: "",
  applyEducation: "",
  applyMajor: "",
  applyExpertise: "",
  applyPhone: "",
  applyNote: "",
  err: "",
  next: "",
  busy: false,
};

function expertCodeUnlocked() {
  const v = buildVersion();
  const tok = sessionStorage.getItem("aop.expert") || "";
  // 이전 버전에서 열어둔 상태는 자동 만료(업데이트 후 재해금 필요)
  if (tok && v && tok !== v) sessionStorage.removeItem("aop.expert");
  return Boolean(v) && sessionStorage.getItem("aop.expert") === v;
}

function expertApplyFormHtml() {
  return `
      <div class="card" style="margin:16px 0">
        <h2 style="margin-top:0">전문가 회원가입 신청</h2>
        <p class="progress">기본정보를 작성한 뒤 <b>신청 메일 열기</b>를 누르세요. 메일 앱(또는 Gmail 작성 화면)이 열리면 내용을 확인한 뒤 <b>전송</b>을 눌러 주시면 됩니다. 승인 후 계정을 발급합니다. (아이디=이메일)</p>
        <div class="grid two">
          <div class="row"><label for="apname">성명</label><input id="apname" value="${esc(expertGate.applyName)}" /></div>
          <div class="row"><label for="aporg">소속(기관/학교/조직)</label><input id="aporg" value="${esc(expertGate.applyOrg)}" /></div>
          <div class="row"><label for="aprole">역할(연구/상담/수업 등)</label><input id="aprole" value="${esc(expertGate.applyRole)}" /></div>
          <div class="row"><label for="apphone">연락처</label><input id="apphone" value="${esc(expertGate.applyPhone)}" placeholder="010-0000-0000" /></div>
          <div class="row"><label for="apemail">이메일(아이디)</label><input id="apemail" value="${esc(expertGate.email)}" placeholder="you@example.com" /></div>
          <div class="row"><label for="apedu">학력(최종학력/과정)</label><input id="apedu" value="${esc(expertGate.applyEducation)}" placeholder="예: 교육학 박사 / 석사 과정" /></div>
          <div class="row"><label for="apmajor">전공</label><input id="apmajor" value="${esc(expertGate.applyMajor)}" /></div>
          <div class="row"><label for="apexp">전문 분야/경험</label><input id="apexp" value="${esc(expertGate.applyExpertise)}" placeholder="예: 학습상담, 교수설계, 데이터 분석" /></div>
        </div>
        <div class="row"><label for="apnote">추가 메모(선택)</label><input id="apnote" value="${esc(expertGate.applyNote)}" /></div>
        ${expertGate.err ? `<p class="err">${esc(expertGate.err)}</p>` : ""}
        <div class="actions">
          <button class="btn" data-act="expert-apply" ${expertGate.busy ? "disabled" : ""}>신청 메일 열기</button>
        </div>
      </div>
  `;
}

function expertGateView(mode) {
  const contact = `
    <p class="progress">신청 후 승인 방식으로 운영합니다. 필요하시면 바이브스타틱스 학습멘탈연구소로 연락해 주십시오.</p>
    <p style="margin:0 0 8px"><b>현용찬</b> 010-3105-6999</p>
    <p class="progress">신청 메일을 <b>전송</b>하신 뒤, 전화로 한 번 더 연락해 주세요.</p>
  `;

  const authBox = `
    <p class="lede">계정을 발급받으셨다면 로그인해 주세요.</p>
    <div class="row">
      <label for="expem">이메일</label>
      <input id="expem" value="${esc(expertGate.email)}" placeholder="you@example.com" />
    </div>
    <div class="row">
      <label for="exppw">비밀번호</label>
      <input id="exppw" type="password" value="${esc(expertGate.password)}" />
    </div>
    ${expertGate.err ? `<p class="err">${esc(expertGate.err)}</p>` : ""}
    <div class="actions">
      <button class="btn" data-act="expert-login" ${expertGate.busy ? "disabled" : ""}>${expertGate.busy ? "확인 중…" : "로그인"}</button>
      <button class="btn ghost" data-act="expert-logout">로그아웃</button>
    </div>
  `;

  const codeBox = `
    <p class="lede">관리자에게 받은 EXP- 코드를 소문자로 넣어 주세요. 대문자를 누르지 않아도 됩니다.</p>
    <div class="row">
      <label for="expcode">EXP- 코드</label>
      <input id="expcode" value="${esc(expertGate.code)}" placeholder="exp-xxxxxx" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" />
    </div>
    ${expertGate.err ? `<p class="err">${esc(expertGate.err)}</p>` : ""}
    <div class="actions">
      <button class="btn" data-act="expert-unlock" ${expertGate.busy ? "disabled" : ""}>${expertGate.busy ? "확인 중…" : "코드 확인"}</button>
    </div>
  `;

  const body = mode === "both"
    ? `
      <p class="lede">전문가 자료는 <b>계정 로그인</b> 또는 <b>EXP- 코드</b>로 열 수 있습니다.</p>
      ${contact}
      ${expertApplyFormHtml()}
      <div class="grid two" style="margin-top:10px">
        <div class="card">${authBox}</div>
        <div class="card">${codeBox}</div>
      </div>
      <div class="actions" style="margin-top:10px">
        <button class="btn ghost" data-act="expert-clear">잠금 해제 해제</button>
        <a class="btn ghost" href="#/">홈으로</a>
      </div>
    `
    : mode === "auth"
      ? `
        <p class="lede">해석요강·전문가 학습자료·개발 배경은 공동 연구(또는 전문가)에게만 공유합니다.</p>
        ${contact}
        ${expertApplyFormHtml()}
        <div class="card" style="margin-top:10px">${authBox}</div>
        <div class="actions" style="margin-top:10px">
          <button class="btn ghost" data-act="expert-clear">잠금 해제 해제</button>
          <a class="btn ghost" href="#/">홈으로</a>
        </div>
      `
      : `
        <p class="lede">해석요강·전문가 학습자료·개발 배경은 공동 연구(또는 전문가)에게만 공유합니다.</p>
        ${contact}
        ${expertApplyFormHtml()}
        <div class="card" style="margin-top:10px">${codeBox}</div>
        <div class="actions" style="margin-top:10px">
          <button class="btn ghost" data-act="expert-clear">잠금 해제 해제</button>
          <a class="btn ghost" href="#/">홈으로</a>
        </div>
      `;

  return `<main>
    <h1>전문가 자료</h1>
    <div class="card">${body}</div>
  </main>`;
}

function maintenanceView() {
  return `<main>
    <h1>학업 방식 검사 v2.0 (AOP) 시스템 고도화 작업 안내</h1>
    <div class="card">
      <p class="lede">현재 스키마·문항 인덱스 튜닝 중입니다. 잠시 후 다시 시도해 주세요.</p>
      <p class="progress" style="margin-top:12px">개발: 바이브스타틱스 학습멘탈연구소 현용찬(교육학박사)</p>
    </div>
  </main>`;
}

function esc(s) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function mailtoHref(to, subject, body) {
  const q = new URLSearchParams();
  if (subject) q.set("subject", subject);
  if (body) q.set("body", body);
  const qs = q.toString();
  return `mailto:${to}${qs ? `?${qs}` : ""}`;
}

function route() {
  const h = location.hash.replace(/^#/, "") || "/";
  return h.startsWith("/") ? h : "/" + h;
}

function navLink(href, label, r) {
  const key = href.slice(1) || "/";
  const on = r === key || (key !== "/" && r.startsWith(key));
  return `<a href="${href}" class="${on ? "active" : ""}">${label}</a>`;
}

function brandMarkSvg() {
  return `
    <svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="aopG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#2b6a57" />
          <stop offset="1" stop-color="#1b3d32" />
        </linearGradient>
      </defs>
      <path d="M12 2.2c4.4 0 8 3.6 8 8 0 5-3.3 9.6-8 11.6-4.7-2-8-6.6-8-11.6 0-4.4 3.6-8 8-8z" fill="url(#aopG)" opacity="0.18"/>
      <path d="M12 3.6c3.6 0 6.4 2.9 6.4 6.4 0 4.1-2.7 8-6.4 9.7C8.3 18 5.6 14.1 5.6 10c0-3.5 2.8-6.4 6.4-6.4z" fill="none" stroke="url(#aopG)" stroke-width="1.4"/>
      <path d="M12 6.7l1.9 3.8-3.8-1.9z" fill="url(#aopG)"/>
      <circle cx="12" cy="10" r="2.1" fill="#fff" stroke="url(#aopG)" stroke-width="1.2"/>
    </svg>
  `;
}

function layout(inner, opts = {}) {
  const r = route();
  const cloudNote = usingCloud()
    ? ""
    : " 현재는 이 브라우저에만 저장됩니다. 연구 보관은 Supabase 연결 후입니다.";
  const subtitle = r.startsWith("/take/adult") ? "성인: 업무 방식 검사" : "초등용 · 중고등용 · 대학생용 · 성인용";
  const expertOk = Boolean(opts.expertOk);
  return `
    <div class="shell">
      <header class="top">
        <a class="brand" href="#/" style="text-decoration:none;color:inherit">
          ${brandMarkSvg()}<span class="brand-text">학업 방식 검사 (AOP)</span><span class="ver-badge">v2.0</span>
          <small>${subtitle}</small>
        </a>
        <nav class="nav">
          <a class="home-main" href="https://vibestatics.com/">홈으로 가기</a>
          ${navLink("#/take", "검사 하기", r)}
          ${navLink("#/lookup", "결과조회", r)}
          ${navLink("#/manual", "사용설명서", r)}
          ${expertOk ? navLink("#/guide", "해석요강", r) : ""}
          ${navLink("#/expert", "전문가", r)}
          ${navLink("#/admin", "관리자", r)}
        </nav>
      </header>
      ${inner}
      <footer class="footer">
        <p>© 2026 바이브스타틱스 학습멘탈연구소 (VibeStatics) · 개발 현용찬(교육학 박사). All rights reserved.</p>
        <p>개발: 바이브스타틱스 학습멘탈연구소 현용찬(교육학박사)</p>
        <p>문의: <a href="mailto:hyc6999@gmail.com">hyc6999@gmail.com</a> · <a href="tel:+821031056999">010-3105-6999</a></p>
        <p><a href="https://vibestatics.com/">홈으로 가기</a></p>
        <p>초등용·중고등용·대학생용·성인용 ${TEST_NAME}. 문항·채점·해석의 무단 복제·배포를 금합니다.${cloudNote}</p>
      </footer>
    </div>`;
}

function subjectRankFields(t) {
  const field = (id, label, value, required) => `
    <div class="row"><label for="${id}">${label}${required ? "" : " (선택)"}</label>
    <input id="${id}" value="${esc(value)}" maxlength="40" autocomplete="off" placeholder="과목 이름" /></div>`;
  return `
    <p class="progress">좋아하는 과목과 점수가 잘 나오는 과목은 검사 점수에 넣지 않고, 나중에 분석할 때만 씁니다. 1순위는 필수이고, 2·3순위는 비워 두어도 됩니다.</p>
    <div class="grid two">
      ${field("favSubject1", "좋아하는 과목 1순위", t.favSubject1, true)}
      ${field("scoreSubject1", "점수가 잘 나오는 과목 1순위", t.scoreSubject1, true)}
      ${field("favSubject2", "좋아하는 과목 2순위", t.favSubject2, false)}
      ${field("scoreSubject2", "점수가 잘 나오는 과목 2순위", t.scoreSubject2, false)}
      ${field("favSubject3", "좋아하는 과목 3순위", t.favSubject3, false)}
      ${field("scoreSubject3", "점수가 잘 나오는 과목 3순위", t.scoreSubject3, false)}
    </div>`;
}

function subjectRankError(values, label) {
  const vals = values.map((v) => String(v || "").trim());
  if (!vals[0]) return `${label} 1순위를 적어 주세요.`;
  if (vals[2] && !vals[1]) return `${label}은 1순위부터 순서대로 적어 주세요.`;
  const filled = vals.filter(Boolean).map((v) => v.toLowerCase());
  if (new Set(filled).size !== filled.length) return `${label}에 같은 과목을 두 번 적지 말아 주세요.`;
  return "";
}

function options(list, selected) {
  return `<option value="">선택</option>` + list.map((o) =>
    `<option value="${esc(o)}" ${o === selected ? "selected" : ""}>${esc(o)}</option>`,
  ).join("");
}

function isIOS() {
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua);
}

const SCHOOL_LEVELS = ["중학교", "고등학교"];
const SCHOOL_YEARS = ["1학년", "2학년", "3학년"];
const HIGH_SCHOOL_TYPES = ["전문계고", "일반/인문계고", "특목·자사고"];
const UNIV_LEVELS = ["학부", "대학원"];
const UNIV_YEARS = ["1학년", "2학년", "3학년", "4학년"];
const GRAD_LEVELS = ["석사 과정", "박사 과정"];
const ADULT_ROLE_TYPES = ["일반", "전문직"];
const PERFORMANCE_LEVELS = ["상", "중", "하", "응답하지 않음"];

function bucketRegion(province) {
  const p = String(province || "").trim();
  if (!p) return "";
  if (p === "서울") return "서울";
  if (p === "경기" || p === "인천") return "경기 / 인천";
  if (p === "강원") return "강원";
  if (p === "대전" || p === "충남" || p === "충북" || p === "세종") return "충청 / 대전 / 세종";
  if (p === "광주" || p === "전남" || p === "전북") return "전라 / 광주";
  if (p === "대구" || p === "부산" || p === "경북" || p === "경남" || p === "울산") return "경상 / 대구 / 부산 / 울산";
  if (p === "제주") return "제주 / 기타";
  // 방어: 값이 예상 밖이면 원값 보존
  return p;
}

function buildDisplayGrade(ed, t) {
  if (ed === "school") {
    if (t.schoolLevel === "중학교" && t.schoolYear) return `중학교 ${t.schoolYear}`;
    if (t.schoolLevel === "고등학교" && t.schoolYear && t.highSchoolType) {
      return `고등학교 ${t.schoolYear}(${t.highSchoolType})`;
    }
    return "";
  }
  if (ed === "univ") {
    if (t.univLevel === "학부" && t.univYear) return `대학(학부) ${t.univYear}`;
    if (t.univLevel === "대학원" && t.gradLevel) return `대학원 ${t.gradLevel}`;
    return "";
  }
  return String(t.grade || "");
}

const take = {
  step: 0,
  edition: "",
  code: "",
  codeKind: "",
  displayName: "",
  gender: "",
  grade: "",
  schoolPerformance: "",
  favSubject1: "",
  favSubject2: "",
  favSubject3: "",
  scoreSubject1: "",
  scoreSubject2: "",
  scoreSubject3: "",
  // v2.0 파일럿용 세분화 인구통계(분석용 전용 컬럼으로 저장)
  regionProvince: "",
  schoolLevel: "",
  schoolYear: "",
  highSchoolType: "",
  univLevel: "",
  univYear: "",
  gradLevel: "",
  adultRoleType: "일반",
  major: "",
  region: "",
  answers: {},
  err: "",
  busy: false,
};

function steps(n) {
  const names = ["안내", "코드", "정보", "문항"];
  return `<div class="steps">${names.map((name, i) => `<span class="${i === n ? "on" : ""}">${i + 1} ${name}</span>`).join("")}</div>`;
}

function developerNote() {
  return `<div class="card developer">
      <p class="dev-kicker">개발자 인사</p>
      <p>공부든 일이든, 이렇게 되면 좋습니다.</p>
      <ul class="dev-values">
        <li><b>효과성</b> 이번에 하려던 것에 실제로 닿았는가</li>
        <li><b>효율성</b> 시간·힘을 너무 쓰지 않고 해냈는가</li>
        <li><b>매력성</b> 그 과정이 끌려서, 다음에 또 하고 싶은가</li>
      </ul>
      <p class="progress">본 검사는 대학생용 파일럿을 바탕으로 신뢰도·타당도를 확보한 뒤, 초등(4학년 이상)부터 성인까지 확장한 검사입니다.</p>
      <p>무엇을 할지 분명할 때(<b>명확성</b>) 이 셋이 살아납니다. 분명한 내용을 효율적으로 익히는 일이 학습이며, 그것이 학습공학입니다.</p>
      <p>대학에서 수년간 강의해 온 현장과 학습상담 경험을 바탕으로, 지금 학업·업무 방식을 확인하고 이 방향으로 운영을 돕기 위해 이 검사를 개발하였습니다.</p>
      <p class="dev-src">개발 배경: 생성형 AI 보급과 비정형 과제가 늘어난 대학 환경에서 72문항 예비풀로 시작해 응답을 수집하고, 불성실·왜곡 응답을 정제한 뒤 탐색적 요인분석으로 4요인(IE/SA/WD/IO) 구조를 확인해 초기 타당화했습니다. 이를 바탕으로 v2.0은 38문항(채점 28 + 쿤 5 + 점검 5) 고정 구조로 정리해 초등(4학년 이상)~성인 장면의 말로 확장했으며, 전국 규준은 후속 데이터로 보강합니다.</p>
      <p class="dev-src">교육공학에서는 타일러의 목표 명확성, 가네의 학습 조건, 라이겔루스의 효과성·효율성·매력성을 이렇게 읽어 왔습니다. 네 축은 그 가치를 지금 학업·업무 운영으로 옮긴 프로파일입니다.</p>
      <div class="dev-who">
        <strong>현용찬</strong>
        <span>교육학 박사 · 남서울대학교 출강 · 바이브스타틱스 학습멘탈연구소 대표</span>
        <span>저서: 기적의학습멘탈수업(2025), AI주니어 길들이기</span>
        <span>논문: 텍스트마이닝을 이용한 청소년의 학습상담 호소문제 분석(2022), 텍스트 마이닝 방법을 활용한 국내 학습 상담 연구 동향 분석(2022), U&I 학습성격 진단 도구의 통계적 타당성 검증 및 심리측정학적 적절성 검토(2026) 등 10여편</span>
      </div>
    </div>`;
}

function editionMeta(key) {
  if (key === "elementary") {
    return {
      badge: "초등",
      theme: "elem",
      icon: `
        <svg class="eicon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.5 18.4c3.2-.2 6.8-2.1 8.6-5.1 1.1-1.8 1.4-3.6 1.1-5.5-1.9.1-3.7.7-5.3 1.8-2.9 2-4.7 5.7-4.4 8.8z" fill="currentColor" opacity="0.25"/>
          <path d="M6.3 18.7c.2-2.8 1.8-5.9 4.4-7.7 1.5-1 3.1-1.6 4.8-1.7-.1 1.6-.6 3.1-1.5 4.6-1.7 2.8-5 4.7-7.7 4.8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M4.5 19.5c2.2-.3 4.3-1.4 5.7-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      `,
    };
  }
  if (key === "school") {
    return {
      badge: "중고등",
      theme: "school",
      icon: `
        <svg class="eicon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 7.3h10.1a2 2 0 0 1 2 2v8.7a1.7 1.7 0 0 0-1.7-1.7H6a2 2 0 0 1-2-2V9.3a2 2 0 0 1 2-2z" fill="currentColor" opacity="0.18"/>
          <path d="M6 7.3h10.1a2 2 0 0 1 2 2v8.7a1.7 1.7 0 0 0-1.7-1.7H6a2 2 0 0 1-2-2V9.3a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path d="M8 10.2h6.8M8 12.6h5.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      `,
    };
  }
  if (key === "univ") {
    return {
      badge: "대학생",
      theme: "univ",
      icon: `
        <svg class="eicon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 6.2 3.7 10.3 12 14.4l8.3-4.1L12 6.2z" fill="currentColor" opacity="0.18"/>
          <path d="M3.7 10.3 12 6.2l8.3 4.1L12 14.4 3.7 10.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
          <path d="M6.3 12.1v4.2c1.8 1.5 3.9 2.2 5.7 2.2s3.9-.7 5.7-2.2v-4.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        </svg>
      `,
    };
  }
  return {
    badge: "성인",
    theme: "adult",
    icon: `
      <svg class="eicon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 5.8h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7.8a2 2 0 0 1 2-2z" fill="currentColor" opacity="0.16"/>
        <path d="M7 5.8h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7.8a2 2 0 0 1 2-2z" fill="none" stroke="currentColor" stroke-width="1.5"/>
        <path d="M8.5 9.4h7M8.5 12.1h6.1M8.5 14.8h5.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `,
  };
}

function editionCards(longCopy) {
  const cards = [
    {
      key: "elementary",
      title: "초등용",
      href: "#/take/elementary",
      desc: longCopy
        ? `초등학생 눈높이 문항으로 되어 있습니다. 초등학교 4학년 이상을 권합니다. 닉네임과 간단한 배경 정보 뒤 총 ${TOTAL_ITEMS}문항에 답합니다.`
        : "초등학생 문항.",
      cta: longCopy ? "초등용 검사 시작" : "초등용 시작",
    },
    {
      key: "school",
      title: "중고등용",
      href: "#/take/school",
      desc: longCopy
        ? `숙제·수행평가·모둠 등 학교 장면의 말로 되어 있습니다. 닉네임과 간단한 배경 정보 뒤 총 ${TOTAL_ITEMS}문항에 답합니다.`
        : "숙제·수행평가·모둠 장면.",
      cta: longCopy ? "중고등용 검사 시작" : "중고등용 시작",
    },
    {
      key: "univ",
      title: "대학생용",
      href: "#/take/univ",
      desc: longCopy
        ? `대학 과제·팀·AI 장면의 말로 되어 있습니다. 닉네임과 간단한 배경 정보 뒤 총 ${TOTAL_ITEMS}문항에 답합니다.`
        : "대학 과제·팀·AI 장면.",
      cta: longCopy ? "대학생용 검사 시작" : "대학생용 시작",
    },
    {
      key: "adult",
      title: "성인용",
      href: "#/take/adult",
      desc: longCopy
        ? `업무·보고·프로젝트 등 일과 연구 장면의 언어로 되어 있습니다. 닉네임과 간단한 배경 정보 뒤 총 ${TOTAL_ITEMS}문항에 답합니다.`
        : "업무·보고·프로젝트 장면.",
      cta: longCopy ? "성인용 검사 시작" : "성인용 시작",
    },
  ];

  return `
    <div class="edition-cards">
      ${cards.map((c) => {
        const m = editionMeta(c.key);
        return `
          <div class="card edition ${m.theme}">
            <div class="edition-top">
              <div class="badge">${esc(m.badge)}</div>
              <div class="icon">${m.icon}</div>
            </div>
            <h2 style="margin-top:0">${esc(c.title)}</h2>
            <p>${esc(c.desc)}</p>
            <a class="btn" href="${c.href}">${esc(c.cta)}</a>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

function home() {
  const shareUrl = "https://aop.vibestatics.com/start/";
  return `
    <main class="hero">
      <div class="credit">초등용 · 중고등용 · 대학생용 · 성인용 · 개발 현용찬</div>
      <h1>여러분의 학업 방식을<br>확인해 보세요</h1>
      <p class="lede">
        배움과 탐구에서, 목표했던 것에 닿고(효과성), 힘과 시간을 아끼며(효율성), 다음에 또 몰입하고 싶어지는 것(매력성). 무엇을 할지 분명할 때 이 셋이 살아납니다.
        이 검사는 지금 나의 운영 방식을 확인하고, 단단한 성장을 돕습니다.
      </p>
      <div class="card share-card">
        <h2 style="margin-top:0">다른 분께 보낼 검사 주소</h2>
        <p>문자·카톡으로 보내실 때는 아래 주소를 사용해 주세요. 열면 최신 검사 화면으로 들어갑니다.</p>
        <p class="share-url"><a href="${esc(shareUrl)}">${esc(shareUrl)}</a></p>
        <button class="btn" type="button" data-act="copy-share" data-url="${esc(shareUrl)}">주소 복사</button>
      </div>
      <div class="banner note">
        지금은 누구나 바로 해 보실 수 있습니다. 이후 실시 방법이 바뀌면 다시 공지합니다.
        맞다·틀리다가 없습니다. 지금 시기에 가까운 쪽을 고르면 됩니다.
        결과는 즉흥 실행, 체계 분석, 위임·위축, 영향 지향 네 축으로 바로 보여 드립니다.
        약간의 시간이 필요합니다. 공개 코드는 ${PUBLIC_CODE.toLowerCase()} 입니다. 소문자로 입력하면 됩니다. 문의할 때는 결과번호를 알려 주십시오.
      </div>
      ${editionCards(true)}
      <div class="card">
        <h2 style="margin-top:0">전문가</h2>
        <p>상담·수업용 EXP- 코드로 들어온 결과만 그 전문가 몫입니다. 실시 전에 자료를 읽으십시오.</p>
        <a class="btn ghost" href="#/expert">전문가 자료</a>
      </div>
    </main>`;
}

function takeEdition() {
  const r = route();
  if (r.startsWith("/take/elementary")) return "elementary";
  if (r.startsWith("/take/school")) return "school";
  if (r.startsWith("/take/adult")) return "adult";
  if (r.startsWith("/take/univ")) return "univ";
  return "";
}

let takeRouteEd = "";
function syncTakeEdition(ed) {
  if (ed === takeRouteEd) return;
  takeRouteEd = ed;
  take.edition = ed;
  take.step = 0;
  take.answers = {};
  take.err = "";
  take.displayName = "";
  take.gender = "";
  take.grade = "";
  take.schoolPerformance = "응답하지 않음";
  take.favSubject1 = "";
  take.favSubject2 = "";
  take.favSubject3 = "";
  take.scoreSubject1 = "";
  take.scoreSubject2 = "";
  take.scoreSubject3 = "";
  take.regionProvince = "";
  take.schoolLevel = "";
  take.schoolYear = "";
  take.highSchoolType = "";
  take.univLevel = "";
  take.univYear = "";
  take.gradLevel = "";
  take.adultRoleType = "일반";
  take.major = "";
  take.region = "";
  take.busy = false;
}

function takeView() {
  const t = take;
  const ed = takeEdition();
  syncTakeEdition(ed);
  if (!ed) {
    return `<main><h1>검사 하기</h1>
      <p class="lede">초등학생·중고등학생·대학생·성인, 지금 해당하는 쪽을 고르면 됩니다.</p>
      ${editionCards(true)}
      ${developerNote()}
    </main>`;
  }
  const who = editionLabel(ed);
  const itemList = itemsFor(ed);
  const LIKERT = likertFor(ed);
  const grades = gradesFor(ed);
  const tracks = tracksFor(ed);
  const majorName = trackLabel(ed);
  const gLabel = gradeLabel(ed);
  const hint = nowHint(ed);
  const when = ed === "adult" ? "시기가 바뀌면" : ed === "elementary" ? "학년이 바뀌면" : "학기가 바뀌면";
  if (t.step === 0) {
    return `<main><h1>${who} 검사 시작</h1>${steps(0)}<div class="card">
      <p>교육학 박사 현용찬이 개발한 <strong>${who} ${TEST_NAME}</strong>입니다. 지금 방식을 확인하고, 더 효율적인 운영에 도움을 드리고자 합니다.</p>
      <p class="progress">이 검사는 대학생용 파일럿 데이터를 바탕으로 문항·축 구조를 정리하고, 표현을 판본별 장면(초등–성인)으로 확장한 버전입니다. 규준(전국 단위)과 일부 심화 검증은 후속 데이터로 계속 보강합니다.</p>
      <p>배움과 탐구에서, 목표했던 것에 닿고(효과성), 힘과 시간을 아끼며(효율성), 다음에 또 몰입하고 싶어지는 것(매력성)이 좋습니다. 무엇을 할지 분명할 때 이 셋이 살아납니다. 결과는 네 축 프로파일로 바로 보여 드리며, ${when} 다시 확인하실 수 있습니다.</p>
      <p>학번·전화·이메일은 받지 않습니다. 문의할 때는 결과번호가 필요합니다. 응답은 연구·상담을 위한 자료로 보관됩니다. 계속하면 이 안내에 동의하는 것입니다.</p>
      <div class="actions"><button class="btn" data-act="consent">동의하고 계속</button></div>
    </div></main>`;
  }
  if (t.step === 1) {
    return `<main><h1>${who} 검사 시작</h1>${steps(1)}<div class="card">
      <p class="lede" style="margin-bottom:12px">아래 칸은 비어 있습니다. <b>이 칸에 입장 코드를 소문자로 입력</b>한 다음 코드 확인을 눌러 주세요.</p>
      <div class="row"><label for="code">입장 코드 입력</label>
      <input id="code" value="${esc(t.code)}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" inputmode="text" /></div>
      <p class="progress">혼자 하실 때는 <b>${PUBLIC_CODE.toLowerCase()}</b> 을 소문자로 입력하세요. 대문자를 누르지 않아도 됩니다. 상담·수업에서는 받은 코드를 소문자로 입력하세요.</p>
      ${t.err ? `<p class="err">${esc(t.err)}</p>` : ""}
      <div class="actions"><button class="btn" data-act="check-code">코드 확인</button></div>
    </div></main>`;
  }
  if (t.step === 2) {
    const nameLabel = t.codeKind === "expert" ? "표시 이름 (실명·이니셜 가능)" : "닉네임";
    return `<main><h1>${who} 검사 시작</h1>${steps(2)}<div class="card">
      <p class="progress">결과 화면과 문의 확인에 씁니다. 공개 검사에서는 닉네임이면 됩니다.</p>
      <div class="row"><label for="name">${nameLabel}</label>
      <input id="name" value="${esc(t.displayName)}" /></div>
      <div class="grid two">
        <div class="row"><label for="gender">성별</label><select id="gender">${options(GENDERS, t.gender)}</select></div>
        ${
          ed === "school"
            ? `<div class="row"><label for="schoolLevel">학교</label><select id="schoolLevel">${options(SCHOOL_LEVELS, t.schoolLevel)}</select></div>
               ${
                 t.schoolLevel
                   ? `<div class="row"><label for="schoolYear">학년</label><select id="schoolYear">${options(SCHOOL_YEARS, t.schoolYear)}</select></div>`
                   : ""
               }
               ${
                 t.schoolLevel === "고등학교"
                   ? `<div class="row"><label for="highSchoolType">구분</label><select id="highSchoolType">${options(HIGH_SCHOOL_TYPES, t.highSchoolType)}</select></div>`
                   : ""
               }`
            : ed === "univ"
              ? `<div class="row"><label for="univLevel">학력</label><select id="univLevel">${options(UNIV_LEVELS, t.univLevel)}</select></div>
                 ${
                   t.univLevel === "학부"
                     ? `<div class="row"><label for="univYear">학년</label><select id="univYear">${options(UNIV_YEARS, t.univYear)}</select></div>`
                     : t.univLevel === "대학원"
                       ? `<div class="row"><label for="gradLevel">과정</label><select id="gradLevel">${options(GRAD_LEVELS, t.gradLevel)}</select></div>`
                       : ""
                 }`
              : `<div class="row"><label for="grade">${esc(gLabel)}</label><select id="grade">${options(grades, t.grade)}</select></div>`
        }
        ${
          ed === "adult"
            ? `<div class="row"><label for="adultRoleType">직업 구분</label><select id="adultRoleType">${options(ADULT_ROLE_TYPES, t.adultRoleType)}</select></div>`
            : ""
        }
        ${
          ed === "school" || ed === "univ"
            ? `<div class="row"><label for="schoolPerformance">학업성적(대략)</label><select id="schoolPerformance">${options(PERFORMANCE_LEVELS, t.schoolPerformance)}</select></div>`
            : ed === "adult"
              ? `<div class="row"><label for="schoolPerformance">업무성과(대략)</label><select id="schoolPerformance">${options(PERFORMANCE_LEVELS, t.schoolPerformance)}</select></div>`
              : ""
        }
        <div class="row"><label for="major">${esc(majorName)}</label><select id="major">${options(tracks, t.major)}</select></div>
        <div class="row"><label for="region">주 생활 지역(시·도)</label><select id="region">${options(REGIONS, t.regionProvince)}</select></div>
      </div>
      ${ed === "adult" ? "" : subjectRankFields(t)}
      <div class="actions"><button class="btn" data-act="to-items">문항으로</button></div>
    </div></main>`;
  }
  const filled = itemList.filter((i) => t.answers[i.id] != null).length;
  const pct = Math.round((filled / itemList.length) * 100);
  const items = itemList.map((item) => `
    <div class="item">
      <div class="q"><span class="num">${item.id}.</span>${esc(item.text)}</div>
      <div class="likert">
        ${LIKERT.map((opt) => `
          <button type="button" data-act="ans" data-id="${item.id}" data-v="${opt.value}" class="${t.answers[item.id] === opt.value ? "on" : ""}">
            <b>${opt.value}</b>${esc(opt.label)}
          </button>`).join("")}
      </div>
    </div>`).join("");
  return `<main><h1>${who} 검사 시작</h1>${steps(3)}
    <p class="progress">${filled} / ${itemList.length} · ${hint}</p>
    <div class="meter" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <p class="legend">${ed === "elementary" ? "1 전혀 아니다 · 6 정말 그렇다" : "1 전혀 그렇지 않다 · 6 매우 그렇다"}</p>
    ${items}
    ${t.err ? `<p class="err">${esc(t.err)}</p>` : ""}
    <div class="actions"><button class="btn" data-act="submit" ${t.busy ? "disabled" : ""}>${t.busy ? "저장 중…" : "제출하고 결과 보기"}</button></div>
  </main>`;
}

function resultHtml(session, opts = {}) {
  const expertOk = Boolean(opts.expertOk);
  const adminOk = Boolean(opts.adminOk);
  let reliability = {
    attentionOk: session.attentionOk,
    lieOk: session.lieOk,
    reliable: session.reliable,
    reliabilityTier: null,
  };
  // 기존 완료 세션도 최신 로직으로 신뢰도를 재계산해 표시(저장값은 유지)
  try {
    if (session?.answers) {
      const rescored = scoreAnswers(session.answers);
      reliability = {
        attentionOk: rescored.attentionOk,
        lieOk: rescored.lieOk,
        reliable: rescored.reliable,
        reliabilityTier: rescored.reliabilityTier,
      };
    }
  } catch {
    // 레거시 데이터/불완전 응답은 저장된 값을 그대로 사용
  }
  const lines = profileLines(session.scores, session.edition);
  const preface = resultPreface(session.edition);
  const summary = summaryInterpret(session.scores, session.edition, { audience: "user" });
  const deepAllowed = expertOk || adminOk;
  const deep = deepAllowed ? deepReport(session, { reliability }) : null;
  const wdOverload = (session.scores?.wd ?? 0) >= 3.5;
  const overloadCard = wdOverload ? (() => {
    const scene = session.edition === "adult"
      ? { work: "일", task: "업무", place: "업무" }
      : session.edition === "school" || session.edition === "elementary"
        ? { work: "공부", task: "숙제·수행평가", place: "학교" }
        : { work: "학업", task: "과제", place: "학기" };
    return `
      <div class="card overload">
        <h2 style="margin-top:0">여유가 줄어드는 장면 도움말</h2>
        <p class="lede">지금은 ${scene.task}·마감·피드백에서 여유가 줄어들면 <b>마음이 얼어붙거나</b> “그냥 맡겨버리고 싶다”는 생각이 올라올 수 있습니다. 이런 반응은 누구에게나 나타날 수 있어요.</p>
        <h2>작게 시작하는 팁</h2>
        <ul class="tips">
          <li>시작을 “크게” 잡기보다, <b>바로 할 수 있을 만큼</b> 작게 잡아보면 도움이 될 때가 많습니다. (예: 목차 3줄, 문제 1개, 파일 열고 제목만)</li>
          <li><b>중간 점검 시점</b>을 미리 한 번 잡아두면, 부담이 줄어드는 경우가 많습니다. (예: “언제까지 무엇을 어디까지”만 공유)</li>
          <li>AI/사람 도움은 <b>초안·정리</b>에 쓰고, 마지막은 <b>내 말</b> 한 줄이라도 붙여 보는 쪽이 안전합니다.</li>
        </ul>
        <p class="progress">핵심은 “크게 결심”이 아니라, 부담이 커지는 순간에도 <b>다시 붙을 수 있는 크기</b>로 줄이는 데 있습니다.</p>
      </div>
    `;
  })() : "";
  const pct = (n) => `${Math.max(0, Math.min(100, ((n - 1) / 5) * 100))}%`;
  const bars = SCALE_ORDER.map((k) => `
    <div class="bar-row">
      <div class="bar-mid">
        <div class="track"><div class="fill" style="width:${pct(session.scores[k])}"></div></div>
        <div class="spectrum">
          <span class="low">${esc(SCALES[k].spectrum?.low || "")}</span>
          <span class="mid">${esc(SCALES[k].spectrum?.mid || "")}</span>
          <span class="high">${esc(SCALES[k].spectrum?.high || "")}</span>
        </div>
      </div>
      <div class="score">${session.scores[k].toFixed(2)}</div>
    </div>`).join("");
  const cards = lines.map((line) => {
    const sp = SCALES[line.key]?.spectrum || {};
    const title = `${sp.low || ""} ↔ ${sp.high || ""}`;
    return `
    <div class="card"><h2 style="margin-top:0">${esc(title)} · ${esc(line.band)} (${line.score.toFixed(2)})</h2>
    <p>${esc(line.text)}</p></div>`;
  }).join("");
  const trust = reliability.reliable
    ? `<div class="banner ok">응답 신뢰도: <b>${esc(reliability.reliabilityTier || "약간 신뢰")}</b></div>`
    : "";
  const warn = reliability.reliable
    ? ""
    : `<div class="banner warn">응답 점검 문항(주의·허위)에서 일부가 기준과 달라, 이번 결과는 참고용으로 안내드립니다. 현재 모습을 이해하실 수 있도록 해석은 그대로 제공해 드리며, 더 또렷한 운영 프로파일을 확인하고 싶으실 때 편안한 마음으로 한 번 더 실시해 보시기를 권합니다.</div>`;
  const summaryBody = summary.paragraphs.map((p) =>
    p.startsWith("- ")
      ? `<p class="tip">${esc(p.slice(2))}</p>`
      : `<p>${esc(p)}</p>`
  ).join("");

  const renderSectionBody = (body) => body.map((p) =>
    String(p).startsWith("- ")
      ? `<p class="tip">${esc(String(p).slice(2))}</p>`
      : `<p>${esc(p)}</p>`
  ).join("");

  const deepCard = deepAllowed ? (() => {
    const secHtml = (deep.sections || []).map((s) => `
      <section style="margin-top:14px">
        <h3 style="margin:0 0 6px;font-size:15px">${esc(s.heading)}</h3>
        ${renderSectionBody(s.body || [])}
      </section>
    `).join("");
    return `
      <details class="card" style="margin-top:12px">
        <summary style="cursor:pointer"><b>전문 심층 리포트</b> <span class="progress">(펼치기)</span></summary>
        ${secHtml}
      </details>
    `;
  })() : `
    <div class="card locked" style="margin-top:12px">
      <h2 style="margin-top:0">전문 심층 리포트</h2>
      <p class="progress">전문 심층 리포트는 <b>상담·지도용</b>입니다. 필요하시면 전문가와 함께 보며 정리할 수 있어요.</p>
      <p class="progress">원하시면 <b>결과번호</b>를 문자로 보내 주세요. 확인 후 PDF로 안내해 드립니다. (이름·학교 등은 생략 가능)</p>
      <p class="progress"><b>문자</b> 010-3105-6999 · <b>메일</b> hyc6999@gmail.com</p>
      <p class="progress">전문가 코드(EXP-)가 있으면 <a href="#/expert">전문가</a> 메뉴에서 코드 확인 후 열 수 있습니다.</p>
    </div>
  `;

  return `
    ${trust}
    ${warn}
    <p>${esc(session.displayName)} · ${esc(editionLabel(session.edition))} · ${esc(session.grade)} · ${esc(session.major)}</p>
    <div class="card">
      <h2 style="margin-top:0">이 결과의 읽기</h2>
      <p>${esc(preface)}</p>
    </div>
    <div class="card"><div class="bars">${bars}</div>
      <p class="progress" style="margin-top:12px">문항평균(1–6점). 막대는 비교용이며, 네 축을 따로 읽습니다.</p>
    </div>
    ${cards}
    <div class="card">
      <h2 style="margin-top:0">종합 해석</h2>
      <p class="progress">${esc(summary.snap)}</p>
      ${summaryBody}
    </div>
    ${deepCard}
    ${overloadCard}
    <div class="card">
      <p>문의·재열람용 결과번호</p>
      <div class="result-no">${esc(session.resultNo)}</div>
      <p class="progress">이 번호를 알려 주시면 기록을 찾을 수 있습니다. 이메일은 보내지 않습니다.</p>
      <div class="actions">
        <button class="btn ghost" data-act="copy-no" data-no="${esc(session.resultNo)}">번호 복사</button>
        <button class="btn ghost" data-act="print">${isIOS() ? "PDF 저장(PC 권장)" : "PDF 저장"}</button>
        ${expertOk ? `<a class="btn ghost" href="#/guide">해석요강 보기</a>` : `<a class="btn ghost" href="#/expert">전문가 자료(신청/로그인)</a>`}
      </div>
      ${isIOS() ? `<p class="progress" style="margin-top:10px">iPhone/iPad(특히 앱 내 브라우저)에서는 PDF 저장이 동작하지 않을 수 있습니다. PC에서 이용해 주세요.</p>` : ""}
      ${!isIOS() ? `<p class="progress" style="margin-top:10px">PC에서 PDF 저장 시, 인쇄 옵션의 “배경 그래픽”을 켜면 막대(그래프)가 더 잘 보입니다.</p>` : ""}
      <p class="progress" style="margin-top:12px">개발: 바이브스타틱스 학습멘탈연구소 현용찬(교육학박사)</p>
    </div>`;
}

function docView(page) {
  return `<main class="doc"><h1>${esc(page.title)}</h1><p class="lede">${esc(page.subtitle)}</p>
    ${page.sections.map((s) => `<section><h2>${esc(s.heading)}</h2>${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}</section>`).join("")}
  </main>`;
}

const admin = {
  authed: false,
  err: "",
  codes: [],
  rows: [],
  q: "",
  label: "",
};

async function render() {
  const root = document.getElementById("root");
  const r = route();
  const adminOk = sessionStorage.getItem("aop.admin") === "1";
  let expertOk = devMode();
  if (!expertOk) {
    const mode = expertGateMode();
    const codeOk = expertCodeUnlocked();
    if (mode === "auth") {
      try {
        expertOk = Boolean(await store.cloudSession());
      } catch {
        expertOk = false;
      }
    } else if (mode === "both") {
      let authOk = false;
      try {
        authOk = Boolean(await store.cloudSession());
      } catch {
        authOk = false;
      }
      expertOk = authOk || codeOk;
    } else {
      expertOk = codeOk;
    }
  }
  if (MAINTENANCE_MODE && !devMode() && !r.startsWith("/admin")) {
    root.innerHTML = layout(maintenanceView(), { expertOk, adminOk });
    return;
  }
  if (r.startsWith("/guide") || r.startsWith("/expert")) {
    if (!expertOk) {
      const mode = expertGateMode();
      expertGate.next = r;
      root.innerHTML = layout(expertGateView(mode), { expertOk });
      return;
    }
  }
  let inner = "";
  if (r === "/" || r === "") inner = home();
  else if (r.startsWith("/take")) inner = takeView();
  else if (r.startsWith("/result/")) {
    const no = decodeURIComponent(r.slice(8));
    inner = `<main><h1>결과</h1><p>불러오는 중…</p></main>`;
    root.innerHTML = layout(inner, { expertOk });
    try {
      const s = await store.getByResultNo(no);
      inner = s
        ? `<main><h1>결과</h1>${resultHtml(s, { expertOk, adminOk })}</main>`
        : `<main><h1>결과</h1><p>결과번호에 해당하는 기록이 없습니다.</p></main>`;
    } catch (e) {
      inner = `<main><h1>결과</h1><p class="err">${esc(e.message || e)}</p></main>`;
    }
    root.innerHTML = layout(inner, { expertOk, adminOk });
    return;
  } else if (r.startsWith("/lookup")) {
    inner = `<main><h1>결과 조회</h1><div class="card">
      <div class="row"><label for="no">결과번호</label><input id="no" placeholder="AOP-XXXX" /></div>
      <button class="btn" data-act="lookup">보기</button>
    </div></main>`;
  } else if (r.startsWith("/admin")) {
    inner = await adminView();
  } else {
    const page = DOCS.find((d) => r === "/" + d.id);
    inner = page ? docView(page) : home();
  }
  root.innerHTML = layout(inner, { expertOk, adminOk });
}

async function adminView() {
  const cloud = usingCloud();
  if (!admin.authed && !cloud && sessionStorage.getItem("aop.admin") === "1") admin.authed = true;
  if (!admin.authed) {
    return `<main><h1>관리자</h1><form class="card" data-act="login">
      ${cloud ? `<div class="row"><label for="em">이메일</label><input id="em" /></div>` : ""}
      <div class="row"><label for="pw">비밀번호</label><input id="pw" type="password" /></div>
      ${admin.err ? `<p class="err">${esc(admin.err)}</p>` : ""}
      <button class="btn" type="submit">들어가기</button>
    </form></main>`;
  }
  try {
    admin.codes = await store.listCodes();
    admin.rows = await store.listSessions();
  } catch (e) {
    admin.err = e.message || String(e);
  }
  const k = admin.q.trim().toUpperCase();
  const filtered = !k
    ? admin.rows
    : admin.rows.filter(
        (row) =>
          row.resultNo.includes(k) ||
          row.displayName.toUpperCase().includes(k) ||
          row.accessCode.toUpperCase().includes(k),
      );
  const codeRows = admin.codes.map((c) => `<tr>
    <td>${esc(c.code)}</td><td>${c.kind === "public" ? "공개" : "전문가"}</td>
    <td>${esc(c.label)}</td><td>${c.active ? "활성" : "정지"}</td>
    <td>${c.kind === "expert" ? `<button class="btn ghost small" data-act="toggle-code" data-id="${c.id}" data-on="${c.active ? "1" : "0"}">${c.active ? "정지" : "재활성"}</button>` : ""}</td>
  </tr>`).join("");
  const sessRows = filtered.map((s) => {
    let rel = Boolean(s.reliable);
    try {
      if (s?.answers) rel = scoreAnswers(s.answers).reliable;
    } catch {}
    return `<tr>
    <td><a href="#/result/${esc(s.resultNo)}">${esc(s.resultNo)}</a></td>
    <td>${esc(s.displayName)}</td><td>${esc(editionLabel(s.edition))}</td><td>${esc(s.accessCode)}</td>
    <td><span class="${rel ? "pill" : "pill bad"}">${rel ? "양호" : "신뢰 불가"}</span></td>
    <td>${esc(String(s.createdAt).replace("T", " ").slice(0, 16))}</td>
  </tr>`;
  }).join("");
  return `<main><h1>관리자</h1>
    ${admin.err ? `<p class="err">${esc(admin.err)}</p>` : ""}
    <div class="card"><h2 style="margin-top:0">입장 코드</h2>
      <div class="actions">
        <input id="elabel" value="${esc(admin.label)}" placeholder="전문가 이름·기관" style="max-width:240px" />
        <button class="btn" data-act="issue">전문가 코드 발급</button>
      </div>
      <table class="table"><thead><tr><th>코드</th><th>종류</th><th>메모</th><th>상태</th><th></th></tr></thead>
      <tbody>${codeRows}</tbody></table>
    </div>
    <div class="card"><h2 style="margin-top:0">세션</h2>
      <div class="actions">
        <input id="q" value="${esc(admin.q)}" placeholder="결과번호·이름·코드" style="max-width:240px" />
        <button class="btn ghost" data-act="csv-r">연구 CSV (이름 제외)</button>
        <button class="btn ghost" data-act="csv-c">상담 CSV (이름 포함)</button>
      </div>
      <table class="table"><thead><tr><th>결과번호</th><th>이름</th><th>판</th><th>코드</th><th>신뢰</th><th>시각</th></tr></thead>
      <tbody>${sessRows}</tbody></table>
    </div>
  </main>`;
}

let bound = false;
function ensureBound() {
  if (bound) return;
  bound = true;
  document.addEventListener("click", onClick);
  document.addEventListener("submit", onSubmit);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
}

function onInput(e) {
  const el = e.target;
  if (el.id === "code") take.code = el.value;
  if (el.id === "name") take.displayName = el.value;
  if (el.id === "favSubject1") take.favSubject1 = el.value;
  if (el.id === "favSubject2") take.favSubject2 = el.value;
  if (el.id === "favSubject3") take.favSubject3 = el.value;
  if (el.id === "scoreSubject1") take.scoreSubject1 = el.value;
  if (el.id === "scoreSubject2") take.scoreSubject2 = el.value;
  if (el.id === "scoreSubject3") take.scoreSubject3 = el.value;
  if (el.id === "expcode") expertGate.code = el.value;
  if (el.id === "expem") expertGate.email = el.value;
  if (el.id === "exppw") expertGate.password = el.value;
  if (el.id === "apname") expertGate.applyName = el.value;
  if (el.id === "aporg") expertGate.applyOrg = el.value;
  if (el.id === "aprole") expertGate.applyRole = el.value;
  if (el.id === "apphone") expertGate.applyPhone = el.value;
  if (el.id === "apemail") expertGate.email = el.value;
  if (el.id === "apedu") expertGate.applyEducation = el.value;
  if (el.id === "apmajor") expertGate.applyMajor = el.value;
  if (el.id === "apexp") expertGate.applyExpertise = el.value;
  if (el.id === "apnote") expertGate.applyNote = el.value;
  if (el.id === "elabel") admin.label = el.value;
  if (el.id === "q") {
    admin.q = el.value;
  }
}

function onChange(e) {
  const el = e.target;
  if (el.id === "gender") take.gender = el.value;
  if (el.id === "grade") take.grade = el.value;
  if (el.id === "schoolPerformance") take.schoolPerformance = el.value;
  if (el.id === "schoolLevel") {
    take.schoolLevel = el.value;
    take.schoolYear = "";
    take.highSchoolType = "";
  }
  if (el.id === "schoolYear") take.schoolYear = el.value;
  if (el.id === "highSchoolType") take.highSchoolType = el.value;
  if (el.id === "univLevel") {
    take.univLevel = el.value;
    take.univYear = "";
    take.gradLevel = "";
  }
  if (el.id === "univYear") take.univYear = el.value;
  if (el.id === "gradLevel") take.gradLevel = el.value;
  if (el.id === "adultRoleType") take.adultRoleType = el.value;
  if (el.id === "major") take.major = el.value;
  if (el.id === "region") {
    take.regionProvince = el.value;
    take.region = bucketRegion(take.regionProvince);
  }
}

async function onClick(e) {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === "expert-apply") {
    const name = (document.getElementById("apname")?.value || expertGate.applyName || "").trim();
    const org = (document.getElementById("aporg")?.value || expertGate.applyOrg || "").trim();
    const role = (document.getElementById("aprole")?.value || expertGate.applyRole || "").trim();
    const phone = (document.getElementById("apphone")?.value || expertGate.applyPhone || "").trim();
    const email = (document.getElementById("apemail")?.value || expertGate.email || "").trim();
    const edu = (document.getElementById("apedu")?.value || expertGate.applyEducation || "").trim();
    const major = (document.getElementById("apmajor")?.value || expertGate.applyMajor || "").trim();
    const exp = (document.getElementById("apexp")?.value || expertGate.applyExpertise || "").trim();
    const note = (document.getElementById("apnote")?.value || expertGate.applyNote || "").trim();

    expertGate.applyName = name;
    expertGate.applyOrg = org;
    expertGate.applyRole = role;
    expertGate.applyPhone = phone;
    expertGate.email = email;
    expertGate.applyEducation = edu;
    expertGate.applyMajor = major;
    expertGate.applyExpertise = exp;
    expertGate.applyNote = note;

    if (!email) {
      expertGate.err = "이메일(아이디)을 입력해 주세요.";
      await render();
      return;
    }
    if (!name) {
      expertGate.err = "성명을 입력해 주세요.";
      await render();
      return;
    }

    expertGate.err = "";
    await render();

    const subject = "[AOP] 연구자/전문가 계정 신청";
    const body = [
      "안녕하세요. AOP v2.0 전문가 자료(해석요강/학습자료/개발 배경) 접근 계정을 신청합니다.",
      "",
      "- 성명: " + (name || ""),
      "- 이메일(아이디): " + (email || ""),
      "- 연락처: " + (phone || ""),
      "- 소속: " + (org || ""),
      "- 역할(연구/상담/수업 등): " + (role || ""),
      "- 학력(최종학력/과정): " + (edu || ""),
      "- 전공: " + (major || ""),
      "- 전문 분야/경험: " + (exp || ""),
      "- 추가 메모: " + (note || ""),
      "",
      "메일을 전송한 뒤 010-3105-6999로 전화드리겠습니다.",
    ].join("\n");

    location.href = mailtoHref("hyc6999@gmail.com", subject, body);
    return;
  }
  if (act === "expert-login") {
    const em = document.getElementById("expem");
    const pw = document.getElementById("exppw");
    if (em) expertGate.email = em.value;
    if (pw) expertGate.password = pw.value;
    expertGate.err = "";
    expertGate.busy = true;
    await render();
    try {
      await store.cloudSignIn(expertGate.email, expertGate.password);
      expertGate.busy = false;
      const next = expertGate.next || "/expert";
      expertGate.next = "";
      location.hash = `#${next}`;
      return;
    } catch (err) {
      expertGate.err = err.message || "로그인에 실패했습니다.";
    }
    expertGate.busy = false;
    await render();
    return;
  }
  if (act === "expert-clear") {
    expertGate.err = "";
    try {
      sessionStorage.removeItem("aop.expert");
      if (usingCloud()) await store.cloudSignOut();
    } catch {}
    await render();
    return;
  }
  if (act === "expert-logout") {
    expertGate.err = "";
    try {
      await store.cloudSignOut();
      sessionStorage.removeItem("aop.expert");
    } catch (err) {
      expertGate.err = err.message || "로그아웃에 실패했습니다.";
    }
    await render();
    return;
  }
  if (act === "expert-unlock") {
    const exp = document.getElementById("expcode");
    if (exp) expertGate.code = exp.value;
    expertGate.err = "";
    expertGate.busy = true;
    await render();
    try {
      const found = await store.findActiveCode(expertGate.code);
      if (!found) expertGate.err = "코드가 없거나 정지되었습니다.";
      else if (found.kind !== "expert") expertGate.err = "EXP- 코드만 사용할 수 있습니다.";
      else {
        sessionStorage.setItem("aop.expert", buildVersion() || "1");
        expertGate.busy = false;
        const next = expertGate.next || "/expert";
        expertGate.next = "";
        location.hash = `#${next}`;
        return;
      }
    } catch (err) {
      expertGate.err = err.message || "코드를 확인하지 못했습니다.";
    }
    expertGate.busy = false;
    await render();
    return;
  }
  if (act === "consent") {
    take.step = 1;
    await render();
  }
  if (act === "check-code") {
    const codeEl = document.getElementById("code");
    if (codeEl) take.code = codeEl.value;
    take.err = "";
    try {
      const found = await store.findActiveCode(take.code);
      if (!found) take.err = "입장 코드가 없거나 정지되었습니다.";
      else {
        take.codeKind = found.kind;
        take.step = 2;
      }
    } catch (err) {
      take.err = err.message || "코드를 확인하지 못했습니다.";
    }
    await render();
  }
  if (act === "to-items") {
    const nameEl = document.getElementById("name");
    if (nameEl) take.displayName = nameEl.value;
    const g = document.getElementById("gender");
    const gr = document.getElementById("grade");
    const perf = document.getElementById("schoolPerformance");
    const m = document.getElementById("major");
    const rg = document.getElementById("region");
    if (g) take.gender = g.value;
    if (gr) take.grade = gr.value;
    if (perf) take.schoolPerformance = perf.value;
    if (m) take.major = m.value;
    if (rg) take.regionProvince = rg.value;
    for (const id of ["favSubject1", "favSubject2", "favSubject3", "scoreSubject1", "scoreSubject2", "scoreSubject3"]) {
      const el = document.getElementById(id);
      if (el) take[id] = el.value;
    }
    take.region = bucketRegion(take.regionProvince);

    const ed = take.edition || takeEdition() || "univ";
    const displayGrade = buildDisplayGrade(ed, take);
    if (displayGrade) take.grade = displayGrade;

    const missing = !take.displayName.trim() || !take.gender || !take.grade || !take.major || !take.region;
    const rankErr = ed === "adult"
      ? ""
      : subjectRankError([take.favSubject1, take.favSubject2, take.favSubject3], "좋아하는 과목")
        || subjectRankError([take.scoreSubject1, take.scoreSubject2, take.scoreSubject3], "점수가 잘 나오는 과목");
    if (missing) {
      take.err = "표시 이름과 인구통계를 모두 입력해 주십시오.";
    } else if (rankErr) {
      take.err = rankErr;
    } else {
      take.err = "";
      take.step = 3;
    }
    await render();
  }
  if (act === "ans") {
    take.answers[Number(btn.dataset.id)] = Number(btn.dataset.v);
    await render();
  }
  if (act === "submit") {
    const ed = take.edition || takeEdition() || "univ";
    const itemList = itemsFor(ed);
    if (itemList.some((i) => take.answers[i.id] == null)) {
      take.err = "모든 문항에 답해 주십시오.";
      await render();
      return;
    }
    take.busy = true;
    await render();
    try {
      const session = await store.submit({
        edition: take.edition || takeEdition() || "univ",
        accessCode: take.code,
        displayName: take.displayName,
        gender: take.gender,
        grade: take.grade,
        major: take.major,
        region: take.region,
        schoolPerformance: take.schoolPerformance,
        favSubject1: take.favSubject1,
        favSubject2: take.favSubject2,
        favSubject3: take.favSubject3,
        scoreSubject1: take.scoreSubject1,
        scoreSubject2: take.scoreSubject2,
        scoreSubject3: take.scoreSubject3,
        regionProvince: take.regionProvince,
        schoolLevel: take.schoolLevel,
        schoolYear: take.schoolYear,
        highSchoolType: take.highSchoolType,
        univLevel: take.univLevel,
        univYear: take.univYear,
        gradLevel: take.gradLevel,
        adultRoleType: take.adultRoleType,
        answers: take.answers,
      });
      take.busy = false;
      location.hash = `#/result/${session.resultNo}`;
    } catch (err) {
      take.busy = false;
      take.err = err.message || "저장에 실패했습니다.";
      await render();
    }
  }
  if (act === "lookup") {
    const no = document.getElementById("no").value.trim().toUpperCase();
    location.hash = `#/result/${no}`;
  }
  if (act === "copy-no") {
    void navigator.clipboard.writeText(btn.dataset.no);
  }
  if (act === "copy-share") {
    const url = btn.dataset.url || "";
    try {
      await navigator.clipboard.writeText(url);
      const prev = btn.textContent;
      btn.textContent = "복사했습니다";
      setTimeout(() => {
        btn.textContent = prev;
      }, 1600);
    } catch {
      window.prompt("이 주소를 복사해 보내 주세요.", url);
    }
  }
  if (act === "print") {
    if (isIOS()) {
      alert("iPhone/iPad에서는 PDF 저장이 동작하지 않을 수 있습니다. PC에서 PDF 저장을 이용해 주세요.");
      return;
    }
    window.print();
  }
  if (act === "issue") {
    await store.createExpertCode(admin.label);
    admin.label = "";
    await render();
  }
  if (act === "toggle-code") {
    await store.setCodeActive(btn.dataset.id, btn.dataset.on !== "1");
    await render();
  }
  if (act === "csv-r" || act === "csv-c") {
    const k = admin.q.trim().toUpperCase();
    const filtered = !k
      ? admin.rows
      : admin.rows.filter(
          (row) =>
            row.resultNo.includes(k) ||
            row.displayName.toUpperCase().includes(k) ||
            row.accessCode.toUpperCase().includes(k),
        );
    const csv = store.sessionsToCsv(filtered, act === "csv-c");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = act === "csv-c" ? "aop-counseling.csv" : "aop-research.csv";
    a.click();
  }
}

async function onSubmit(e) {
  const form = e.target.closest("[data-act=login]");
  if (!form) return;
  e.preventDefault();
  admin.err = "";
  const password = document.getElementById("pw").value;
  try {
    if (usingCloud()) {
      const email = document.getElementById("em").value;
      await store.cloudSignIn(email, password);
    } else if (!store.checkLocalAdmin(password)) {
      admin.err = "비밀번호가 다릅니다.";
      await render();
      return;
    } else {
      sessionStorage.setItem("aop.admin", "1");
    }
    admin.authed = true;
    await render();
  } catch (err) {
    admin.err = err.message || "로그인 실패";
    await render();
  }
}

window.addEventListener("hashchange", () => {
  if (!route().startsWith("/take")) takeRouteEd = "";
  void render();
});
ensureBound();
void render();
