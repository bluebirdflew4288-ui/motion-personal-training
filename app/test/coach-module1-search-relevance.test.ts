/* 模块 1（联网搜索相关性）确定性回归测试：
   覆盖固定多轮承接省略、当前动作兜底、隐私裁剪、显式换题丢弃旧动作、地球关/明确禁搜/纯本地记组 0 检索、
   16 个主请求业务工具逐字不变、内置多源过滤后相关才结束与首家全不相关回退、全不相关空来源提示、
   模型与 UI 同上限及「检索来源 vs 正文实际引用」区分、取消中止。 */

import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetDbHandle, idbClear } from '../src/db/idb';
import { getSession, savePlan } from '../src/db/repo';
import { atomicCreateSession } from '../src/db/tx';
import { createV32Plan } from '../src/domain/presets/v32';
import { createSession } from '../src/domain/session';
import type { Plan, Session } from '../src/domain/types';
import {
  buildContextualSearchQuery,
  isExplicitNoSearchCommand,
  matchCitationsToReply,
  MAX_WEB_SEARCH_RESULTS,
  runCoachTurn,
  shouldRunIndependentSearch,
} from '../src/coach/coachAgent';
import { sortToolDefinitionsStably } from '../src/coach/coachPrompt';
import { COACH_TOOL_DEFINITIONS } from '../src/coach/coachTools';
import {
  DEFAULT_COACH_THREAD_ID,
  listBillingRecords,
  resetCoachVaultForTest,
  type CoachStoredMessage,
  type CoachStoredProviderConfig,
} from '../src/coach/coachStorage';
import { runCoachWebSearch } from '../src/coach/coachWebSearch';
import { __resetFocusGuardForTest } from '../src/coach/focusGuard';
import { registerSessionRuntime } from '../src/coach/sessionRuntimeBridge';
import { acquireSessionLock } from '../src/lib/lock';

const NOW = 1_770_100_000_000;

async function resetAll(): Promise<void> {
  registerSessionRuntime(null);
  __resetFocusGuardForTest();
  await resetCoachVaultForTest();
  __resetDbHandle();
  await idbClear('plans');
  await idbClear('sessions');
  await idbClear('settings');
  await idbClear('meta');
}

async function seedSessionWithExercise(
  sessionId: string,
  exerciseName: string,
  markFirstSetDone = true,
): Promise<{ plan: Plan; session: Session }> {
  const base = createV32Plan(NOW);
  const firstDay = {
    ...base.days[0],
    exercises: [
      {
        ...base.days[0].exercises[0],
        id: 'ex-custom-1',
        exerciseId: 'ex-custom-1',
        name: exerciseName,
      },
    ],
  };
  const plan: Plan = {
    ...base,
    id: `plan-${sessionId}`,
    name: '模块1合成计划',
    days: [firstDay],
    cursor: 0,
  };
  await savePlan(plan);
  const raw = createSession(plan, firstDay, NOW);
  const session: Session = {
    ...raw,
    id: sessionId,
    exercises: raw.exercises.map((ex, idx) =>
      idx === 0 && markFirstSetDone
        ? {
            ...ex,
            sets: ex.sets.map((s, sIdx) =>
              sIdx === 0 ? { ...s, reps: 10, weightKg: 60, status: 'done' as const } : s,
            ),
          }
        : ex,
    ),
  };
  await atomicCreateSession({ session });
  const fresh = (await getSession(session.id))!;
  await acquireSessionLock(fresh.id, 'editor-m1');
  registerSessionRuntime({
    sessionId: fresh.id,
    editorId: 'editor-m1',
    awaitPendingWrites: async () => undefined,
    applyCommittedSession: () => undefined,
    hasBlockingDrafts: () => false,
    startRestTimer: () => undefined,
    stopRestTimer: () => undefined,
  });
  return { plan, session: fresh };
}

function sseOpenAiMeasured(text: string): Response {
  const enc = new TextEncoder();
  const chunks = [
    `data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: 'stop' }] })}\n\n`,
    `data: ${JSON.stringify({
      choices: [{ delta: {}, finish_reason: 'stop' }],
      usage: {
        prompt_tokens: 800,
        prompt_cache_hit_tokens: 600,
        prompt_cache_miss_tokens: 200,
        completion_tokens: 30,
        total_tokens: 830,
      },
    })}\n\n`,
    'data: [DONE]\n\n',
  ];
  return new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        for (const ch of chunks) c.enqueue(enc.encode(ch));
        c.close();
      },
    }),
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  );
}

const dsCfg: CoachStoredProviderConfig = {
  key: 'provider',
  kind: 'openai-compatible',
  presetId: 'deepseek-official',
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-flash',
  thinkingDepth: 'off',
  webSearchProvider: 'builtin',
  apiKey: 'sk-synth-m1',
  updatedAt: NOW,
};

const fixedHistory: CoachStoredMessage[] = [
  {
    id: 'm-u1',
    threadId: DEFAULT_COACH_THREAD_ID,
    role: 'user',
    createdAt: NOW - 2000,
    text: '我现在练的是自重引体向上，前两组做了 10 和 9 个，后几组因为疲劳掉次数',
  },
  {
    id: 'm-a1',
    threadId: DEFAULT_COACH_THREAD_ID,
    role: 'assistant',
    createdAt: NOW - 1000,
    text: '同一动作组间有疲劳，后续次数下滑很常见',
  },
];

describe('模块 1：联网搜索相关性与来源/引用分离', () => {
  beforeEach(async () => {
    await resetAll();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('1. 固定多轮：首轮记组开地球 0 检索；次轮承接省略自动补「自重引体向上」，HTTP q 简短无隐私，16 工具逐字不变', async () => {
    const { session } = await seedSessionWithExercise('sess-m1-pullup', '平板卧推');
    const expectedTools = sortToolDefinitionsStably(COACH_TOOL_DEFINITIONS);

    // 首轮纯描述训练情况：即使 webSearch=true 也必须 0 外部检索
    const turn1SearchCalls: string[] = [];
    vi.stubGlobal('fetch', async (url: unknown) => {
      const u = String(url);
      if (!u.includes('api.deepseek.com')) turn1SearchCalls.push(u);
      return sseOpenAiMeasured('同一动作组间有疲劳，后续次数下滑很常见');
    });
    await runCoachTurn({
      threadId: DEFAULT_COACH_THREAD_ID,
      userText: fixedHistory[0].text,
      history: [],
      webSearch: true,
      providerConfig: dsCfg,
      toolContext: { activeSession: session, activeThreadId: DEFAULT_COACH_THREAD_ID },
      streamChunkDelayMs: 0,
    });
    expect(turn1SearchCalls).toHaveLength(0);

    // 次轮承接省略追问
    await resetAll();
    const { session: sess2 } = await seedSessionWithExercise('sess-m1-pullup-2', '平板卧推');
    const capturedQueries: string[] = [];
    const capturedModelBodies: Array<{ tools?: unknown[]; messages?: Array<{ role: string; content: string }> }> = [];

    const ddgRelevantHtml = [
      `<a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent('https://fit.example.org/pullup-fatigue')}">为什么组越往后次数掉得越多？自重引体向上疲劳与刺激</a><span class="result__snippet">肌肉局部疲劳导致后几组次数掉到8个以下，只要接近力竭依然具备有效增肌刺激。</span>`,
      `<a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent('https://fit.example.org/pullup-reps')}">引体向上每组6-8次刺激够不够</a><span class="result__snippet">自重引体向上每组6到8次配合充分组间恢复同样刺激背阔肌。</span>`,
      `<a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent('https://wap.baidu.com/')}">百度一下</a><span class="result__snippet">全球最大的中文搜索引擎。</span>`,
    ].join('\n');

    vi.stubGlobal('fetch', async (url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('duckduckgo.com')) {
        capturedQueries.push(new URL(u).searchParams.get('q') ?? '');
        return new Response(ddgRelevantHtml, { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      if (u.includes('api.deepseek.com')) {
        capturedModelBodies.push(JSON.parse(String(init?.body ?? '{}')));
        return sseOpenAiMeasured('只要接近力竭，自重引体向上掉到 8 个以下依然有效 [1]。');
      }
      return new Response('', { status: 404 });
    });

    const turn2 = await runCoachTurn({
      threadId: DEFAULT_COACH_THREAD_ID,
      userText: '掉到 8 个以下也正常，你可以搜一下，刺激够不够',
      history: fixedHistory,
      webSearch: true,
      providerConfig: dsCfg,
      toolContext: { activeSession: sess2, activeThreadId: DEFAULT_COACH_THREAD_ID },
      streamChunkDelayMs: 0,
    });

    expect(capturedQueries).toHaveLength(1);
    const q = capturedQueries[0];
    expect(q).toContain('自重引体向上');
    expect(q).toContain('刺激够不够');
    expect(q.length).toBeLessThanOrEqual(48);
    expect(q).not.toContain('10');
    expect(q).not.toContain('9');
    expect(q).not.toContain('sess-');
    expect(q).not.toContain('平板卧推');

    // 验证主请求收到的是筛选后的 URL（不含百度一下），且 16 工具逐字不变
    expect(capturedModelBodies).toHaveLength(1);
    const modelTools = (capturedModelBodies[0].tools ?? []) as Array<{ function: unknown }>;
    expect(modelTools.map((t) => t.function)).toEqual(expectedTools);
    const lastUserWire = capturedModelBodies[0].messages?.[capturedModelBodies[0].messages.length - 1]?.content ?? '';
    expect(lastUserWire).toContain('https://fit.example.org/pullup-fatigue');
    expect(lastUserWire).toContain('https://fit.example.org/pullup-reps');
    expect(lastUserWire).not.toContain('wap.baidu.com');

    // UI 结果：searchSources 含 2 条筛选后来源，citations 仅含正文实际引用的 [1]
    expect(turn2.searchSources?.map((s) => s.url)).toEqual([
      'https://fit.example.org/pullup-fatigue',
      'https://fit.example.org/pullup-reps',
    ]);
    expect(turn2.citations?.map((c) => c.url)).toEqual([
      'https://fit.example.org/pullup-fatigue',
    ]);

    // 账单分离：1 次 external_search + 1 次 model
    const bills = await listBillingRecords(DEFAULT_COACH_THREAD_ID);
    expect(bills.filter((b) => b.requestSource === 'external_search')).toHaveLength(1);
    expect(bills.filter((b) => b.requestSource === 'model')).toHaveLength(1);
  });

  it('2. 通用多轮与当前训练动作兜底 + 隐私裁剪 + 明确换新主题丢弃旧动作（避免单句过拟合）', async () => {
    // 非引体向上的多轮补全（肌酸）
    const creatinePlan = buildContextualSearchQuery({
      userText: '每天吃几克合适，搜一下',
      history: [
        { role: 'user', text: '我最近想开始吃一水肌酸' },
        { role: 'assistant', text: '常规每天固定补充即可。' },
      ],
    });
    expect(creatinePlan.usedHistoryTopic).toBe(true);
    expect(creatinePlan.query).toContain('肌酸');

    // 新会话无历史，但当前正在进行「平板杠铃卧推」
    const activeFallbackPlan = buildContextualSearchQuery({
      userText: '最后两组掉到 5 个了，搜一下组间休息多久合适',
      history: [],
      activeExerciseNames: ['平板杠铃卧推'],
      inProgressExerciseName: '平板杠铃卧推',
    });
    expect(activeFallbackPlan.usedActiveExerciseTopic).toBe(true);
    expect(activeFallbackPlan.query).toContain('平板杠铃卧推');

    // 隐私剥离：明确搜词同句带实绩与私人备注时，只取显式搜索片段，绝不包含重量/次数/私人备注/本地 ID/附件
    const privacyPlan = buildContextualSearchQuery({
      userText: '帮我查一下 sess-123 plan-abc ex-9 set-1 [图片 计划.png] 哑铃飞鸟动作要点，我今天做了 3 组 12 次',
      history: fixedHistory,
    });
    expect(privacyPlan.query).toContain('哑铃飞鸟');
    expect(privacyPlan.query).toContain('动作要点');
    expect(privacyPlan.query).not.toMatch(/sess-|plan-|ex-|set-|图片|计划\.png|3组12次/);

    const squatPrivatePlan = buildContextualSearchQuery({
      userText: '我今天深蹲用了 82.5kg × 7，私人备注不要发，帮我搜一下深蹲动作要点',
      history: fixedHistory,
    });
    expect(squatPrivatePlan.query).toBe('深蹲动作要点');
    expect(squatPrivatePlan.query).not.toMatch(/82\.5|kg|×|7|私人|备注/);

    // 助手回复含泛训练词「组间休息」「增肌」时，动作和用户主题仍优先于助手泛词
    const assistantGenericHistory: CoachStoredMessage[] = [
      fixedHistory[0],
      {
        id: 'm-a-generic',
        threadId: DEFAULT_COACH_THREAD_ID,
        role: 'assistant',
        createdAt: NOW - 1000,
        text: '组间休息很重要，增肌需要有效训练',
      },
    ];
    const followUpAfterGeneric = buildContextualSearchQuery({
      userText: '掉到 8 个以下也正常，你可以搜一下，刺激够不够',
      history: assistantGenericHistory,
    });
    expect(followUpAfterGeneric.usedHistoryTopic).toBe(true);
    expect(followUpAfterGeneric.query).toContain('自重引体向上');
    expect(followUpAfterGeneric.query).not.toContain('组间休息');

    // 显式换新主题：带换题词 + 新动作 -> 丢弃「自重引体向上」
    const switchExplicit = buildContextualSearchQuery({
      userText: '不聊引体了，帮我搜一下深蹲膝盖内扣怎么纠正',
      history: fixedHistory,
    });
    expect(switchExplicit.droppedOldTopic).toBe(true);
    expect(switchExplicit.query).toContain('深蹲');
    expect(switchExplicit.query).not.toContain('引体');

    // 直接提新主题（无换题前缀）-> 丢弃「自重引体向上」
    const switchDirect = buildContextualSearchQuery({
      userText: '顺便查一下卧推肩痛怎么办',
      history: fixedHistory,
    });
    expect(switchDirect.droppedOldTopic).toBe(true);
    expect(switchDirect.query).toContain('卧推');
    expect(switchDirect.query).not.toContain('引体');

    // 换到非词表开放主题 -> 也丢弃旧动作
    const switchOpenDomain = buildContextualSearchQuery({
      userText: '换个话题，搜一下熬夜对睡眠恢复的影响',
      history: fixedHistory,
    });
    expect(switchOpenDomain.droppedOldTopic).toBe(true);
    expect(switchOpenDomain.query).not.toContain('引体');

    // 明说换题且前置分句点名不谈旧动作（含开放主题词）：禁止回填前序「深蹲」
    const switchWithOldNameInPreamble = buildContextualSearchQuery({
      userText: '换个话题，刚练的深蹲不谈，搜一下山竹热量',
      history: [{ role: 'user', text: '我刚练了深蹲' }],
    });
    expect(switchWithOldNameInPreamble.droppedOldTopic).toBe(true);
    expect(switchWithOldNameInPreamble.query).toBe('山竹热量');
    expect(switchWithOldNameInPreamble.query).not.toContain('深蹲');
    expect(switchWithOldNameInPreamble.relevanceSpec.anchors).toContain('山竹');

    // 隐式搜索混入个人记录与备注：只构造最后相关的干净问句；无清楚可提取问句时跳过搜索
    const implicitMixedClean = buildContextualSearchQuery({
      userText: '我今天用了82.5kg×7，备注私人脚伤，深蹲动作要点是什么',
      history: [],
    });
    expect(shouldRunIndependentSearch('我今天用了82.5kg×7，备注私人脚伤，深蹲动作要点是什么')).toBe(true);
    expect(implicitMixedClean.query).toBe('深蹲动作要点');
    expect(implicitMixedClean.query).not.toMatch(/82\.5|kg|×|7|备注|脚伤/);

    expect(shouldRunIndependentSearch('我今天用了82.5kg×7，备注私人脚伤，注意姿势')).toBe(false);
    expect(shouldRunIndependentSearch('深蹲标准姿势怎么保持')).toBe(true);

    // 常见训练概念显式搜索「搜一下增肌」：保留主题锚点匹配「专业增肌训练基础」，且不把同类词当作历史优先动作
    const hypertrophyPlan = buildContextualSearchQuery({
      userText: '搜一下增肌',
      history: [],
    });
    expect(hypertrophyPlan.query).toBe('增肌');
    expect(hypertrophyPlan.relevanceSpec.anchors).toContain('增肌');
    const hypertrophyFetch: typeof fetch = vi.fn(async (url) => {
      if (String(url).includes('duckduckgo.com')) {
        return new Response(
          '<a class="result__a" href="https://fit.example.org/hyp">专业增肌训练基础</a><span class="result__snippet">渐进超负荷原则</span>',
          { status: 200 },
        );
      }
      return new Response('', { status: 500 });
    });
    const hypertrophyRes = await runCoachWebSearch({
      provider: 'builtin',
      query: hypertrophyPlan.query,
      relevanceSpec: hypertrophyPlan.relevanceSpec,
      fetchFn: hypertrophyFetch,
    });
    expect(hypertrophyRes.hits.map((h) => h.url)).toEqual(['https://fit.example.org/hyp']);
  });

  it('3. 地球关 / 明确禁搜 / 开地球纯本地记组均 0 外部检索，且主请求 16 工具保持逐字一致', async () => {
    const { session } = await seedSessionWithExercise('sess-m1-zero', '平板卧推');
    const expectedTools = sortToolDefinitionsStably(COACH_TOOL_DEFINITIONS);

    expect(isExplicitNoSearchCommand('引体向上掉到 8 个以下刺激够不够，不用联网')).toBe(true);
    expect(shouldRunIndependentSearch('我现在练的是自重引体向上，前两组做了 10 和 9 个，后几组因为疲劳掉次数')).toBe(false);
    expect(shouldRunIndependentSearch('卧推第 2 组 60kg 做了 11 次')).toBe(false);
    expect(shouldRunIndependentSearch('把双杠臂屈伸换成21响礼炮')).toBe(false);
    expect(shouldRunIndependentSearch('写个备注：注意下放姿势')).toBe(false);
    expect(shouldRunIndependentSearch('写个备注：参考文献里说要控制下放')).toBe(false);
    expect(shouldRunIndependentSearch('备注：研究一下明天加重量')).toBe(false);
    expect(shouldRunIndependentSearch('记录今天卧推 60kg，和上次有区别')).toBe(false);
    expect(shouldRunIndependentSearch('把下一组目标改为 12 次')).toBe(false);

    const runWithCheck = async (userText: string, webSearch: boolean) => {
      const searchUrls: string[] = [];
      let capturedTools: unknown[] = [];
      vi.stubGlobal('fetch', async (url: unknown, init?: RequestInit) => {
        const u = String(url);
        if (!u.includes('api.deepseek.com')) {
          searchUrls.push(u);
          return new Response('', { status: 200 });
        }
        const body = JSON.parse(String(init?.body ?? '{}')) as { tools?: Array<{ function: unknown }> };
        capturedTools = (body.tools ?? []).map((t) => t.function);
        return sseOpenAiMeasured('收到。');
      });
      await runCoachTurn({
        threadId: DEFAULT_COACH_THREAD_ID,
        userText,
        history: fixedHistory,
        webSearch,
        providerConfig: dsCfg,
        toolContext: { activeSession: session, activeThreadId: DEFAULT_COACH_THREAD_ID },
        streamChunkDelayMs: 0,
      });
      expect(searchUrls).toHaveLength(0);
      expect(capturedTools).toEqual(expectedTools);
    };

    // 地球关
    await runWithCheck('掉到 8 个以下也正常，你可以搜一下，刺激够不够', false);
    // 明确禁搜（开地球）
    await runWithCheck('掉到 8 个以下也正常，你可以搜一下，刺激够不够，不用联网', true);
    // 纯本地记组（开地球）
    await runWithCheck('卧推第 2 组 60kg 做了 11 次', true);
    await runWithCheck('把器械二头换成21响礼炮', true);
  });

  it('4. 内置首家全不相关自动回退下家（DDG 200 全不相关 -> 360 命中；Bing「怀德自重」过滤拦截）', async () => {
    const ddgJunk = [
      `<a class="result__a" href="https://wap.baidu.com/">百度一下</a><span class="result__snippet">全球最大的中文搜索引擎</span>`,
      `<a class="result__a" href="https://translate.google.com.tw/">Google 翻譯</a><span class="result__snippet">即时翻译超过100种语言</span>`,
      `<a class="result__a" href="https://example.org/sleep">睡够8小时等于没睡？</a><span class="result__snippet">作息睡眠健康科普</span>`,
    ].join('\n');

    const so360Mixed = [
      `<li class="res-list"><h3><a href="https://tv.360kan.com/s?q=自重引体向上">自重引体向上 掉到8个以下 - 短视频大全</a></h3><p class="res-desc">4年前</p></li>`,
      `<li class="res-list"><h3><a href="https://jingyan.baidu.com/article/battery">苹果手机电池健康掉到95正常吗</a></h3><p class="res-desc">手机电池保养</p></li>`,
      `<li class="res-list"><h3><a href="https://zhuanlan.zhihu.com/p/pullup-1" data-mdurl="https://zhuanlan.zhihu.com/p/pullup-1">引体向上后几组掉到8个以下刺激够不够</a></h3><p class="res-desc">肌肉局部疲劳下保持近力竭仍可提供增肌刺激。</p></li>`,
    ].join('\n');

    const attempted: string[] = [];
    const fallbackFetch: typeof fetch = vi.fn(async (url) => {
      const u = String(url);
      attempted.push(new URL(u).hostname);
      if (u.includes('duckduckgo.com')) return new Response(ddgJunk, { status: 200 });
      if (u.includes('so.com')) return new Response(so360Mixed, { status: 200 });
      return new Response('', { status: 500 });
    });

    const plan = buildContextualSearchQuery({
      userText: '掉到 8 个以下也正常，你可以搜一下，刺激够不够',
      history: fixedHistory,
    });
    const res = await runCoachWebSearch({
      provider: 'builtin',
      query: plan.query,
      relevanceSpec: plan.relevanceSpec,
      fetchFn: fallbackFetch,
    });

    expect(attempted).toEqual(['html.duckduckgo.com', 'www.so.com']);
    expect(res.source).toBe('so360');
    expect(res.hits).toHaveLength(1);
    expect(res.hits[0].url).toBe('https://zhuanlan.zhihu.com/p/pullup-1');

    // 验证 Bing「怀德自重」伪相关词条会被过滤并在下家 Bing-RSS 找到真引体向上条目
    const bingSelfRespectJunk = `
      <li class="b_algo"><h2><a href="https://baike.baidu.com/item/self">自重_百度百科</a></h2><div class="b_caption"><p>领导干部在人际交往中要怀德自重。</p></div></li>
    `;
    const bingRssRelevant = `<?xml version="1.0"?><rss><channel><item><title><![CDATA[引体向上疲劳掉次数怎么办]]></title><link>https://fit.example.com/pullup-rss</link><description>引体向上组间疲劳导致次数下滑到6-8个仍可保证有效训练刺激。</description></item></channel></rss>`;
    const attemptedBing: string[] = [];
    const bingFallbackFetch: typeof fetch = vi.fn(async (url) => {
      const u = String(url);
      attemptedBing.push(u);
      if (u.includes('duckduckgo.com') || u.includes('so.com')) return new Response('blocked', { status: 403 });
      if (u.includes('format=rss')) return new Response(bingRssRelevant, { status: 200 });
      return new Response(bingSelfRespectJunk, { status: 200 });
    });
    const res2 = await runCoachWebSearch({
      provider: 'builtin',
      query: plan.query,
      relevanceSpec: plan.relevanceSpec,
      fetchFn: bingFallbackFetch,
    });
    expect(res2.source).toBe('bing-rss');
    expect(res2.hits.map((h) => h.url)).toEqual(['https://fit.example.com/pullup-rss']);

    // 具体主题「硬拉」存在时，泛训练词「跑步的动作要点 / 有氧训练的姿势、力量训练」不可替代主题锚点
    const deadliftPlan = buildContextualSearchQuery({
      userText: '搜一下硬拉的动作要点',
      history: [],
    });
    const deadliftFallbackFetch: typeof fetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.includes('duckduckgo.com')) {
        return new Response(
          '<a class="result__a" href="https://example.com/run">跑步的动作要点</a><span class="result__snippet">有氧训练的姿势、力量训练基础说明。</span>',
          { status: 200 },
        );
      }
      if (u.includes('so.com')) {
        return new Response(
          '<li class="res-list"><h3><a href="https://example.com/deadlift">硬拉动作要点解析</a></h3><p class="res-desc">杠铃紧贴胫骨，保持脊柱中立。</p></li>',
          { status: 200 },
        );
      }
      return new Response('', { status: 500 });
    });
    const deadliftRes = await runCoachWebSearch({
      provider: 'builtin',
      query: deadliftPlan.query,
      relevanceSpec: deadliftPlan.relevanceSpec,
      fetchFn: deadliftFallbackFetch,
    });
    expect(deadliftRes.source).toBe('so360');
    expect(deadliftRes.hits.map((h) => h.url)).toEqual(['https://example.com/deadlift']);
  });

  it('5. 全部源均不相关 -> 返回空来源 + 简短提示，绝不向模型或 UI 注入垃圾链接', async () => {
    const { session } = await seedSessionWithExercise('sess-m1-none', '自重引体向上');
    const allIrrelevantFetch: typeof fetch = vi.fn(async (url, init) => {
      const u = String(url);
      if (u.includes('duckduckgo.com')) {
        return new Response('<a class="result__a" href="https://wap.baidu.com/">百度一下</a><span class="result__snippet">中文搜索</span>', { status: 200 });
      }
      if (u.includes('so.com')) {
        return new Response('<li class="res-list"><h3><a href="https://example.com/phone">苹果手机电池掉到95正常吗</a></h3><p class="res-desc">手机设置</p></li>', { status: 200 });
      }
      if (u.includes('cn.bing.com') && !u.includes('format=rss')) {
        return new Response('<li class="b_algo"><h2><a href="https://baike.baidu.com/item/zizhong">自重_百度百科</a></h2><div class="b_caption"><p>怀德自重修身</p></div></li>', { status: 200 });
      }
      if (u.includes('format=rss')) {
        return new Response('<rss><channel><item><title>掉（汉语文字）</title><link>https://zdic.net/diao</link><description>汉语字典</description></item></channel></rss>', { status: 200 });
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as { messages: Array<{ content: string }> };
      const lastMsg = body.messages[body.messages.length - 1].content;
      expect(lastMsg).not.toContain('wap.baidu.com');
      expect(lastMsg).not.toContain('zdic.net');
      expect(lastMsg).toContain('未找到与当前问题直接相关的可靠结果');
      return sseOpenAiMeasured('本次未检索到直接相关的网页来源；从训练原理看，组间疲劳掉次数只要接近力竭通常仍有效。');
    });
    vi.stubGlobal('fetch', allIrrelevantFetch);

    const turn = await runCoachTurn({
      threadId: DEFAULT_COACH_THREAD_ID,
      userText: '掉到 8 个以下也正常，你可以搜一下，刺激够不够',
      history: fixedHistory,
      webSearch: true,
      providerConfig: dsCfg,
      toolContext: { activeSession: session, activeThreadId: DEFAULT_COACH_THREAD_ID },
      streamChunkDelayMs: 0,
    });

    expect(turn.searchSources).toBeUndefined();
    expect(turn.citations).toBeUndefined();
    expect(turn.searchNotice).toContain('未检索到直接相关');
  });

  it('6. 模型与 UI 同上限（4 条）+ 正文无对应不标引用（防「10个」数字误匹配 [1]）', async () => {
    const { session } = await seedSessionWithExercise('sess-m1-cap', '自重引体向上');
    const sixHitsHtml = Array.from({ length: 6 }, (_, i) => {
      const target = `https://fit.example.org/pullup-${i + 1}`;
      return `<a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent(target)}">引体向上刺激分析 第${i + 1}篇</a><span class="result__snippet">自重引体向上组间疲劳与次数下降分析 ${i + 1}</span>`;
    }).join('\n');

    let outboundWire = '';
    vi.stubGlobal('fetch', async (url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('duckduckgo.com')) {
        return new Response(sixHitsHtml, { status: 200 });
      }
      const body = JSON.parse(String(init?.body ?? '{}')) as { messages: Array<{ content: string }> };
      outboundWire = body.messages[body.messages.length - 1].content;
      // 答复包含数字 "10个" 和 "8个"，但未引用任何 [1]/[2] 或链接
      return sseOpenAiMeasured('你前两组拉了10个和9个，后几组掉到8个以下很正常，接近力竭就够。');
    });

    const turnUncited = await runCoachTurn({
      threadId: DEFAULT_COACH_THREAD_ID,
      userText: '掉到 8 个以下也正常，你可以搜一下，刺激够不够',
      history: fixedHistory,
      webSearch: true,
      providerConfig: dsCfg,
      toolContext: { activeSession: session, activeThreadId: DEFAULT_COACH_THREAD_ID },
      streamChunkDelayMs: 0,
    });

    // 模型与 UI 使用同一组 4 条 URL
    expect(turnUncited.searchSources).toHaveLength(MAX_WEB_SEARCH_RESULTS);
    for (let i = 1; i <= 4; i += 1) {
      expect(outboundWire).toContain(`https://fit.example.org/pullup-${i}`);
    }
    expect(outboundWire).not.toContain('https://fit.example.org/pullup-5');
    expect(outboundWire).not.toContain('https://fit.example.org/pullup-6');
    // 正文中的 "10个" 不应误判为引用 [1]
    expect(turnUncited.citations).toBeUndefined();

    // 正文显式引用 [2] 与第 3 条 URL 时，仅标出这两条为实际引用
    const cited = matchCitationsToReply(
      '根据研究 [2] 以及 [延伸分析](https://fit.example.org/pullup-3)，组间掉次数不影响有效刺激。',
      turnUncited.searchSources!,
    );
    expect(cited.map((c) => c.url)).toEqual([
      'https://fit.example.org/pullup-2',
      'https://fit.example.org/pullup-3',
    ]);

    // 同域两篇（含前缀路径关系）只链接第一篇/第二篇时，绝不因同域主机或 URL 前缀子串误标另一篇
    const sameDomainSources = [
      { title: '同域文章一（训练指南）', url: 'https://fit.example.org/post' },
      { title: '同域文章二（营养指南）', url: 'https://fit.example.org/post/2' },
    ];
    const citedFirstOnly = matchCitationsToReply(
      '详见 [训练指南](https://fit.example.org/post) 的说明。',
      sameDomainSources,
    );
    expect(citedFirstOnly.map((c) => c.url)).toEqual(['https://fit.example.org/post']);
    const citedSecondOnly = matchCitationsToReply(
      '详见 [营养指南](https://fit.example.org/post/2) 的说明。',
      sameDomainSources,
    );
    expect(citedSecondOnly.map((c) => c.url)).toEqual(['https://fit.example.org/post/2']);
  });

  it('7. 搜索中途取消（AbortSignal）立即中止并跳过下家与主模型请求', async () => {
    const { session } = await seedSessionWithExercise('sess-m1-abort', '自重引体向上');
    const ac = new AbortController();
    const calls: string[] = [];

    vi.stubGlobal('fetch', async (url: unknown, init?: RequestInit) => {
      const u = String(url);
      calls.push(u);
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          'abort',
          () => reject(new DOMException('Aborted', 'AbortError')),
          { once: true },
        );
        // 发起首次 DDG 请求后立即取消
        setTimeout(() => ac.abort(), 15);
      });
    });

    const res = await runCoachTurn({
      threadId: DEFAULT_COACH_THREAD_ID,
      userText: '掉到 8 个以下也正常，你可以搜一下，刺激够不够',
      history: fixedHistory,
      webSearch: true,
      providerConfig: dsCfg,
      toolContext: { activeSession: session, activeThreadId: DEFAULT_COACH_THREAD_ID },
      signal: ac.signal,
      streamChunkDelayMs: 0,
    });

    expect(res.aborted).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('duckduckgo.com');
  });
});
