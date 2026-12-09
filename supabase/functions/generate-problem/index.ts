// Supabase Edge Function: generate-problem
// POST {mode:"daily"|"similar", area, level, recent?, original?, prev?}
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const AREAS = [
 {id:'elem',name:'초등 수학',desc:'초등 5~6학년 교육과정(분수·소수의 사칙연산, 약수와 배수, 비와 비율·비례식, 평면도형의 넓이, 직육면체의 부피·겉넓이, 규칙과 대응, 평균과 가능성)'},
 {id:'mid',name:'중등 수학',desc:'중학교 1~3학년 교육과정(방정식, 일차·이차함수, 도형의 성질, 피타고라스, 확률, 통계)'},
 {id:'h1',name:'고1 공통수학',desc:'고1 공통수학1·2(다항식, 복소수, 이차방정식·부등식, 경우의 수, 행렬, 도형의 방정식, 집합과 명제, 함수)'},
 {id:'m1',name:'수학Ⅰ',desc:'수능 수학Ⅰ(지수·로그, 삼각함수, 수열)'},
 {id:'m2',name:'수학Ⅱ',desc:'수능 수학Ⅱ(함수의 극한과 연속, 다항함수의 미분·적분)'},
 {id:'calc',name:'미적분',desc:'수능 선택 미적분(수열의 극한, 급수, 여러 가지 미분법·적분법)'},
 {id:'prob',name:'확률과 통계',desc:'수능 선택 확률과 통계(순열·조합, 확률, 통계적 추정)'},
 {id:'geo',name:'기하',desc:'수능 선택 기하(이차곡선, 평면벡터, 공간도형과 공간좌표)'},
 {id:'ucalc',name:'대학 미적분학',desc:'대학 1학년 미적분학(일변수): 극한·연속, 미분과 응용(로피탈, 최적화, 관련변화율), 역함수·역삼각·쌍곡선함수, 적분 기법(치환·부분적분·부분분수·삼각치환), 이상적분, 적분의 응용(넓이·부피·호의 길이·회전체 겉넓이), 매개변수·극좌표, 수열과 급수(수렴판정, 멱급수, 수렴반경, 테일러·매클로린 급수)'},
 {id:'umulti',name:'다변수미적분학',desc:'대학 다변수미적분학: 벡터와 공간기하, 벡터함수·곡률, 편미분·연쇄법칙, 방향도함수·그래디언트, 접평면, 극값·안장점, 라그랑주 승수, 이중·삼중적분, 극·원통·구면좌표 변환과 야코비안, 벡터장, 선적분, 보존장, 그린 정리, 면적분, 발산 정리, 스토크스 정리'},
 {id:'ulin',name:'선형대수학',desc:'대학 선형대수학: 연립일차방정식과 가우스-조던 소거, 행렬 연산, 역행렬, 행렬식, 벡터공간·부분공간, 일차독립, 기저와 차원, 랭크·영공간, 선형변환과 행렬표현, 고유값·고유벡터, 대각화, 내적공간, 직교성, 그램-슈미트, 최소제곱, 대칭행렬의 직교대각화'},
 {id:'ueng',name:'공학수학1',desc:'대학 공학수학1: 1계 상미분방정식(변수분리, 완전, 적분인자, 선형, 베르누이), 2계·고계 선형 상미분방정식(동차, 미정계수법, 매개변수 변환법, 코시-오일러), 연립 미분방정식, 급수해 기초, 라플라스 변환과 역변환(이동정리, 합성곱, 계단·델타 함수)으로 초기값 문제 풀기'},
 {id:'puz',name:'퍼즐·교양 수학',desc:'누구나 접근 가능한 논리 퍼즐, 수 퍼즐, 재미있는 확률·기하 퍼즐(올림피아드 전문 지식 불필요)'}
];
const LEVELS: Record<string,string> = {"1":"쉬움(3점)","2":"보통(4점)","3":"어려움(킬러)"};
const FMT = `JSON만 출력:
{"topic":"짧은 단원명","difficulty":1~3,"type":"choice"|"short","question":"문제","choices":["보기1","보기2","보기3","보기4","보기5"],"answer":"choice면 1~5 번호, short면 정답","hint":"한두 문장 힌트","solution":"풀이"}
(short면 choices는 빈 배열)`;
const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
const DAILY_LIMIT = Number(Deno.env.get("DAILY_LIMIT") ?? "30");
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), {status, headers:{...cors,"Content-Type":"application/json"}});

function badMath(p){const parts=[p.question,p.hint,p.solution,...(p.choices||[])].map(x=>String(x||''));
  for(const t of parts){let depth=0;const outside=t.replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g,' ');
    if((t.match(/(^|[^\\])\$/g)||[]).length%2)return true;
    if(/[\^_]|\\[a-zA-Z]+|sqrt|\*\*|[a-zA-Z]\s*[=+\-]\s*\d/.test(outside))return true}
  return false}

function dailyPrompt(area: any, lv: string, recent: string[]) {
  return `너는 한국 수학 문제 출제위원이야. 아래 조건으로 "오늘의 한 문제" 1개를 새로 만들어.
영역: ${area.name} — ${area.desc}
난이도: ${lv} (쉬움=수능 3점 후반·학교 시험 중상 수준, 보통=수능 4점(준킬러, 객관식 15번·단답 28번급)·대학 중간고사 응용문제 수준, 어려움=수능 킬러(객관식 21·22번, 단답 29·30번급)·대학 기말고사 고난도 응용 수준). 공식 하나 대입하면 끝나는 한 단계짜리 문제·교과서 예제 수준은 금지. 최소 3단계 이상 사고가 필요하고, 개념 두 개 이상을 엮거나 조건을 해석해야 풀리게 만들어. 5지선다면 흔한 실수로 나오는 값을 오답 보기에 넣어. 단 어떤 난이도든 해당 영역을 배운 학습자가 풀 수 있어야 하고, 수학 전공자만 접근 가능한 내용은 금지
${area.id.startsWith('u')?'대학 과목 문제: 그 과목 교재(예: Stewart 미적분학, Kreyszig 공업수학, 선형대수 교재)의 연습문제·시험문제 스타일로, 해당 과목 범위 안에서만 출제. 계산·응용 위주, 엄밀한 증명 문제와 수학과 전공 전용 내용(해석학·추상대수·위상수학 등)은 금지.\n':''}최근에 낸 주제(겹치지 않게): ${recent.join(', ')||'없음'}
규칙:
- 한국어. 숫자·변수·식은 하나도 빠짐없이 전부 LaTeX로 $...$ 안에 써(예: $x^{2}+3x$, $\\frac{1}{2}$, $\\sqrt{3}$, $\\int_{0}^{1} x e^{x}\\,dx$). $ 밖에 ^, _, *, /, sqrt, 맨 변수 x 같은 일반 텍스트 수식 표기는 절대 금지. 보기·힌트·풀이도 동일. 별도 줄로 크게 보일 식은 $$...$$. JSON 문자열이므로 백슬래시는 \\\\ 로 이스케이프.
- 그림이 꼭 필요한 문제는 피하고, 글과 수식만으로 완결되게.
- 형식은 "choice"(5지선다) 또는 "short"(단답형) 중 문제에 맞는 것. 단답형 정답은 정수 또는 기약분수 "a/b" 하나로만.
- 출력 전에 직접 끝까지 풀어서 검산하고, 정답이 유일하며 보기 중 정확히 하나만 맞는지 확인해.
- 풀이는 단계별로 간결하게.
JSON만 출력:
{"topic":"짧은 단원명","difficulty":1~3,"type":"choice"|"short","question":"문제","choices":["보기1","보기2","보기3","보기4","보기5"],"answer":"choice면 1~5 번호, short면 정답","hint":"한두 문장 힌트","solution":"풀이"}
(short면 choices는 빈 배열)`;
}
function similarPrompt(area: any, o: any, prev: string[]) {
  return `너는 한국 수학 문제 출제위원이야. 학생이 아래 문제를 틀렸다가 다시 풀어서 고쳤어. 같은 개념·같은 유형을 제대로 이해했는지 확인할 "유사 문제" 1개를 새로 만들어.
영역: ${area.name}
원래 문제(단원: ${o.topic}): ${o.question}
${o.type==='choice'?'보기: '+o.choices.join(' / '):''}
원래 정답: ${o.answer}
원래 풀이 요약: ${o.solution.slice(0,600)}
${prev.length?'이미 낸 유사 문제(겹치지 않게): '+prev.join(' | '):''}
규칙:
- 핵심 개념과 풀이 흐름은 같게, 숫자·조건·상황은 바꿔서 그대로 베끼면 못 풀게. 난이도는 원래 문제와 같거나 한 단계 높게(한 단계 공식 대입 문제 금지).
- 한국어. 숫자·변수·식은 하나도 빠짐없이 전부 LaTeX로 $...$ 안에 써. $ 밖에 ^, _, *, /, sqrt 같은 일반 텍스트 수식 표기는 절대 금지. 보기·힌트·풀이도 동일. 별도 줄로 크게 보일 식은 $$...$$. JSON 문자열이므로 백슬래시는 \\\\ 로 이스케이프. 그림 없이 글과 수식만으로 완결.
- 형식은 "choice"(5지선다) 또는 "short"(단답형). 단답형 정답은 정수 또는 기약분수 "a/b" 하나로만.
- 출력 전에 직접 끝까지 풀어서 검산하고, 정답이 유일하며 보기 중 정확히 하나만 맞는지 확인해.
${FMT}`;
}

async function callClaude(prompt: string) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {"x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01", "content-type": "application/json"},
    body: JSON.stringify({model: MODEL, max_tokens: 8000, messages: [{role: "user", content: prompt}]}),
  });
  if (!r.ok) throw new Error("anthropic " + r.status + " " + (await r.text()).slice(0, 300));
  const d = await r.json();
  const text = (d.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("");
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("no json");
  return JSON.parse(text.slice(a, b + 1));
}

// 실력 진단용 사다리: 쉬운 단계 → 어려운 단계
const RUNGS: [string, string][] = [["elem","2"],["mid","1"],["mid","2"],["h1","1"],["h1","2"],["m2","2"],["calc","2"],["calc","3"],["ucalc","2"],["umulti","2"],["ulin","3"]];
async function makeOne(prompt: string, topic: string, level: string) {
  let p = await callClaude(prompt);
  if (p && badMath(p)) p = await callClaude(prompt + "\n\n주의: 직전 출력에서 $ 밖에 수식 표기가 있었어. 모든 수식·숫자·변수를 빠짐없이 $...$ LaTeX로 감싸서 다시 출력해.");
  return normalize(p, topic, level);
}

function normalize(p: any, fallbackTopic: string, level: string) {
  if (!p || !p.question || !p.answer) throw new Error("bad");
  if (p.type === "choice" && (!Array.isArray(p.choices) || p.choices.length < 2)) p.type = "short";
  return {topic: String(p.topic || fallbackTopic), difficulty: Number(p.difficulty) || Number(level), type: p.type === "choice" ? "choice" : "short",
    question: String(p.question), choices: (p.choices || []).map(String), answer: String(p.answer).trim(), hint: String(p.hint || ""), solution: String(p.solution || "")};
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", {headers: cors});
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") || "").replace("Bearer ", "");
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return json({error: "unauthorized"}, 401);

    // 무료/구독 구분: 무료는 하루(한국 시간) 오늘의 문제 1개 + 실력 진단, 구독은 추가 문제·유사 문제까지
    const { data: ent } = await admin.from("entitlements").select("plan, pro_until, note").eq("user_id", user.id).maybeSingle();
    const isPro = !!ent && ent.plan === "pro" && (!ent.pro_until || new Date(ent.pro_until) > new Date());
    const isDev = isPro && ent?.note === "dev"; // 개발자 계정: 하루 생성 한도 없음

    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    if (!isDev) {
      const { count } = await admin.from("gen_log").select("id", {count: "exact", head: true}).eq("user_id", user.id).not("mode", "in", "(placement,assess)").gte("created_at", since);
      if ((count ?? 0) >= DAILY_LIMIT) return json({error: "rate_limited"}, 429);
    }

    const body = await req.json();
    if (!isPro && (body.mode === "similar" || body.mode === "daily")) {
      if (body.mode === "similar" || body.kind === "extra") return json({error: "upgrade_required"}, 402);
      const kst = new Date(Date.now() + 9 * 3600 * 1000); kst.setUTCHours(0, 0, 0, 0);
      const dayStart = new Date(kst.getTime() - 9 * 3600 * 1000).toISOString();
      const { count: dc } = await admin.from("gen_log").select("id", {count: "exact", head: true}).eq("user_id", user.id).eq("mode", "daily").gte("created_at", dayStart);
      if ((dc ?? 0) >= 2) return json({error: "upgrade_required"}, 402); // 실패 재시도 1번 여유
    }
    if (body.mode === "plan") return json({plan: isPro ? "pro" : "free", pro_until: ent?.pro_until ?? null});
    if (body.mode === "assess") {
      const { count: ac } = await admin.from("gen_log").select("id", {count: "exact", head: true}).eq("user_id", user.id).eq("mode", "assess").gte("created_at", since);
      if (!isDev && (ac ?? 0) >= 6) return json({error: "rate_limited"}, 429);
      await admin.from("gen_log").insert({user_id: user.id, mode: "assess"});
      const pf = body.profile || {};
      const who = pf.type === "adult" ? `성인, ${Number(pf.age) || "나이 미상"}세` : `학생, ${String(pf.stage || "").slice(0, 10)}`;
      const ladder = (Array.isArray(body.ladder) ? body.ladder : []).slice(0, 12).map((x: any, i: number) => `${i + 1}. ${String(x).slice(0, 30)}`).join("\n");
      const log = (Array.isArray(body.log) ? body.log : []).slice(0, 10).map((x: any, i: number) =>
        `${i + 1}) 단계 ${Number(x.rung) + 1}(${String(x.label || "").slice(0, 30)}) · 단원 ${String(x.topic || "").slice(0, 40)} · ${x.ok ? "정답" : x.gaveUp ? "모름(풀이 봄)" : "오답"}`).join("\n");
      const ids = AREAS.map((a: any) => `${a.id}=${a.name}`).join(", ");
      const prompt = `너는 한국의 경험 많은 수학 선생님이야. 아래 학습자의 적응형 실력 테스트 결과를 보고 실력을 직접 판단해서 알려줘.
학습자: ${who}
실력 사다리(쉬움→어려움):
${ladder}
문항별 결과(맞히면 위 단계, 틀리면 아래 단계가 출제됨):
${log}
판단 규칙:
- level은 0~${RUNGS.length} 정수: "통과했다고 볼 수 있는 가장 높은 단계 번호"(하나도 통과 못 했으면 0).
- 나이·학년에 비해 앞서 있는지, 맞는지, 보충이 필요한지 솔직하지만 다정하게 평가해. 반말로.
- 추천 출제 영역은 이 id들 중에서만 2~5개 고르기: ${ids}
- 추천 난이도: "1"(쉬움·3점), "2"(보통·4점), "3"(어려움·킬러) 중 하나.
JSON만 출력:
{"level":정수,"title":"한 줄 실력 진단(예: 고1 심화까지 탄탄, 수능 4점은 아직)","summary":"2~3문장 총평","strengths":["강점 1~3개"],"weaknesses":["보완점 1~3개"],"recommend":{"areas":["id"],"level":"2"},"plan":"앞으로 2~4주 공부 방향 2~3문장"}`;
      const a = await callClaude(prompt);
      const valid = new Set(AREAS.map((x: any) => x.id));
      const out = {
        level: Math.max(0, Math.min(RUNGS.length, Math.round(Number(a.level) || 0))),
        title: String(a.title || "").slice(0, 80), summary: String(a.summary || "").slice(0, 600),
        strengths: (Array.isArray(a.strengths) ? a.strengths : []).slice(0, 3).map((x: any) => String(x).slice(0, 120)),
        weaknesses: (Array.isArray(a.weaknesses) ? a.weaknesses : []).slice(0, 3).map((x: any) => String(x).slice(0, 120)),
        recommend: {areas: ((a.recommend && Array.isArray(a.recommend.areas)) ? a.recommend.areas : []).map(String).filter((x: string) => valid.has(x)).slice(0, 5),
          level: ["1", "2", "3"].includes(String(a.recommend && a.recommend.level)) ? String(a.recommend.level) : "2"},
        plan: String(a.plan || "").slice(0, 600),
      };
      return json({assessment: out});
    }
    if (body.mode === "placement") {
      const { count: pc } = await admin.from("gen_log").select("id", {count: "exact", head: true}).eq("user_id", user.id).eq("mode", "placement").gte("created_at", since);
      if (!isDev && (pc ?? 0) >= 3) return json({error: "rate_limited"}, 429);
      await admin.from("gen_log").insert({user_id: user.id, mode: "placement"});
      const note = "\n\n[실력 진단평가용 문항] 이 단계 학습자의 실력을 가늠할 대표 문항으로, 5지선다(choice)로 만들고 3~5분 안에 풀 수 있는 분량으로 해.";
      const res = await Promise.allSettled(RUNGS.map(([aid, lv]) => {
        const a = AREAS.find((x: any) => x.id === aid)!;
        return makeOne(dailyPrompt(a, LEVELS[lv], []) + note, a.name, lv).then((p) => ({...p, area: a.id, areaName: a.name}));
      }));
      const problems = res.map((r) => r.status === "fulfilled" ? r.value : null);
      if (problems.filter(Boolean).length < 5) return json({error: "failed"}, 500);
      return json({problems});
    }
    const area = AREAS.find((a: any) => a.id === body.area) || AREAS[0];
    const level = LEVELS[body.level] ? String(body.level) : "2";
    let prompt: string, topic: string;
    if (body.mode === "similar") {
      const o = body.original || {};
      const safe = {topic: String(o.topic || "").slice(0, 60), question: String(o.question || "").slice(0, 2000), type: o.type === "choice" ? "choice" : "short",
        choices: (Array.isArray(o.choices) ? o.choices : []).slice(0, 5).map((x: any) => String(x).slice(0, 300)), answer: String(o.answer || "").slice(0, 100), solution: String(o.solution || "")};
      prompt = similarPrompt(area, safe, (Array.isArray(body.prev) ? body.prev : []).slice(0, 8).map((x: any) => String(x).slice(0, 80)));
      topic = safe.topic || area.name;
    } else {
      prompt = dailyPrompt(area, LEVELS[level], (Array.isArray(body.recent) ? body.recent : []).slice(0, 12).map((x: any) => String(x).slice(0, 40)));
      topic = area.name;
    }
    await admin.from("gen_log").insert({user_id: user.id, mode: body.mode === "similar" ? "similar" : "daily"});
    return json({problem: await makeOne(prompt, topic, level)});
  } catch (e) {
    console.error(e);
    return json({error: "failed"}, 500);
  }
});
