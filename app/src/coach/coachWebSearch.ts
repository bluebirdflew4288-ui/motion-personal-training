/* 电子教练通用联网搜索服务（支持免 Key 内置搜索：DuckDuckGo / 360 / 必应国内多源兜底，以及 Tavily / 博查 Bocha / Brave）。
   在 Android 原生环境下优先走原生 fetch（CoachStream.fetchText），避免 WebView CORS 拦截。 */

import type { CoachWebSearchProvider } from './coachStorage';
import { redactCredential } from './credentialRedaction';

export const MAX_WEB_SEARCH_RESULTS = 4;

export interface CoachWebSearchHit {
  title: string;
  url: string;
  snippet: string;
}

export interface CoachWebSearchResult {
  provider: Exclude<CoachWebSearchProvider, 'none' | 'off'>;
  source?: 'duckduckgo' | 'so360' | 'bing' | 'bing-rss';
  query: string;
  hits: CoachWebSearchHit[];
}

export interface CoachWebSearchRelevanceSpec {
  primaryTopic?: string;
  anchors: string[];
  supportTerms: string[];
}

export interface BuildContextualSearchQueryParams {
  userText: string;
  history?: ReadonlyArray<{
    role: 'user' | 'assistant';
    text: string;
    isDemo?: boolean;
    compressed?: boolean;
  }>;
  activeExerciseNames?: readonly string[];
  inProgressExerciseName?: string;
}

export interface ContextualSearchQueryPlan {
  query: string;
  primaryTopic?: string;
  relevanceSpec: CoachWebSearchRelevanceSpec;
  usedHistoryTopic: boolean;
  usedActiveExerciseTopic: boolean;
  droppedOldTopic: boolean;
}

const BROWSER_SEARCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

const TOPIC_SWITCH_RE =
  /(?:换个话题|换一个话题|换个问题|换话题|不(?:聊|说|谈|讲|问)[^，,。！？!]{0,14}?了?|[^，,。！？!]{0,12}?(?:不谈|不聊|不说|放一边)|别提[^，,。！？!]{0,14}?了?|先不(?:聊|说|谈)|另外问(?:一下)?|顺便问(?:一下)?|顺带问(?:一下)?|改问|再问个别的|撇开[^，,。！？!]{0,12}?不说)/;

const EXPLICIT_SEARCH_TRIGGER_RE =
  /(?:(?:你|您|请)?(?:可以|能不能|帮我|帮忙|麻烦)?(?:再去|去|再)?(?:联网|上网)?(?:查一下|查一查|搜索一下|搜索|搜一下|搜一搜|检索一下|检索|查查|搜搜)(?:看看)?)/;

const FILLER_CLAUSE_RE =
  /(?:^|[，,。！？!\s])(?:请问|我想问(?:一下)?|也正常|很正常|挺正常|挺好的|没关系|顺便|另外|就是|那个|的话|啊|吧|呢)(?=[，,。！？!\s]|$)|(?:也正常|很正常|挺正常|挺好的)(?=[，,。！？!\s]|$)/g;

const EXERCISE_MODIFIER_PREFIX_RE =
  /^(?:自重|负重|宽距|窄距|反手|正手|对握|上斜|下斜|平板|哑铃|杠铃|器械|史密斯|龙门架|绳索|弹力带|壶铃|单臂|单腿|双杠|高位|低位|坐姿|站姿|俯身|仰卧|俯卧)+/;

const AMBIGUOUS_MODIFIERS = new Set([
  '自重', '负重', '宽距', '窄距', '反手', '正手', '对握', '上斜', '下斜', '平板',
  '哑铃', '杠铃', '器械', '史密斯', '龙门架', '绳索', '弹力带', '壶铃', '单臂',
  '单腿', '双杠', '高位', '低位', '坐姿', '站姿', '俯身', '仰卧', '俯卧',
]);

const KNOWN_EXERCISE_RE =
  /(?:(?:自重|负重|宽距|窄距|反手|正手|对握|上斜|下斜|平板|哑铃|杠铃|器械|史密斯|龙门架|绳索|弹力带|壶铃|单臂|单腿|双杠|高位|低位|坐姿|站姿|俯身|仰卧|俯卧){0,2}(?:引体向上|卧推|深蹲|硬拉|推举|肩推|划船|臂屈伸|弯举|飞鸟|夹胸|下拉|侧平举|前平举|面拉|耸肩|卷腹|悬垂举腿|俄罗斯转体|俯卧撑|山羊挺身|腿举|腿屈伸|腿弯举|臀桥|臀推|提踵|箭步蹲|平板支撑|波比跳|21响礼炮|三头下压|跑步机|椭圆机|划船机|动感单车|登山机|跳绳|HIIT))/gi;

const STANDALONE_ENTITY_RE =
  /(?:乳清蛋白|分离乳清|蛋白粉|一水肌酸|肌酸|氮泵|支链氨基酸|BCAA|左旋肉碱|咖啡因|鱼油|维生素D|碳水化合物|碳水|蛋白质|基础代谢|TDEE|体脂率|泡沫轴|筋膜枪|延迟性肌肉酸痛|DOMS|肩峰撞击|网球肘|高尔夫球肘|半月板|腰椎间盘|肩袖|护腕|助力带|深蹲鞋|镁粉|背阔肌|斜方肌|菱形肌|竖脊肌|胸大肌|三角肌|肱二头肌|肱三头肌|股四头肌|腘绳肌|臀大肌|练背|练胸|练腿|练肩|练臂|练臀|练腹)/gi;

const TRAINING_ASPECT_RE =
  /(?:增肌|减脂|减重|热身|拉伸|组间休息|渐进超负荷|训练容量|训练频率|超量恢复|肌肉酸痛|热量|体脂|力竭|休息|恢复)/gi;

const ANAPHORA_RE = /(?:这个动作|那个动作|这种动作|刚才那个|上面那个|前面那个|这个|那个|它|这样|这么练|那样)/;
const ELLIPTICAL_CUE_RE =
  /(?:掉到|降到|跌到|少于|低于|超过|高于|最后两组|前两组|后几组|掉次数|次数下降)/;
const ELLIPTICAL_ASPECT_RE =
  /(?:掉到|降到|跌到|少于|低于|超过|高于|缩短到|延长到|掉次数|次数下降|每组|组间|次数|组数|重量|负荷|刺激|容量|强度|力竭|休息|恢复|酸痛|疼痛|代偿|借力|每天吃|吃多少|喝多少|多久|几次|几组|多少个|够不够|正常吗|有用吗|合理吗|行不行|怎么样|有影响吗)/;
const CLEAR_QUESTION_CLAUSE_RE =
  /(?:怎么做|怎么练|如何练|动作要点|注意事项|标准动作|标准姿势|怎么吃|热量多少|多少钱|副作用|(?:什么|有什么|有啥)区别|原理|是什么|正常吗|够不够|有用吗|合理吗|好不好|行不行|怎么办|怎么改善|怎么纠正|怎么解决|注意什么|[？?])/;
const PERSONAL_RECORD_CLAUSE_RE =
  /(?:kg|公斤|磅|[×*]|做了|用了|推了|拉了|蹲了|备注|记录|私[人密])/i;

const EXERCISE_SYNONYMS: Record<string, string[]> = {
  引体向上: ['引体', 'pull-up', 'pullup', 'pull up'],
  硬拉: ['deadlift'],
  深蹲: ['squat'],
  卧推: ['bench press'],
  划船: ['barbell row', 'seated row', 'cable row'],
  臂屈伸: ['dips'],
  推举: ['overhead press', 'shoulder press'],
  弯举: ['bicep curl', 'curl'],
};

const STOPWORDS = new Set([
  '怎么', '如何', '什么', '是什么', '多少', '正常', '够不够', '正常吗', '有用吗', '合理吗', '行不行', '好不好',
  '可以', '能不能', '要不要', '会不会', '有没有', '一下', '一些', '以上', '以下', '时候', '原因',
  '办法', '怎么办', '的话', '还是', '或者', '请问', '需要', '应该', '一般', '通常', '这个', '那个',
  '这样', '那样', '哪些', '哪个', '自己', '比较', '非常', '明显', '因为', '所以', '如果', '只要',
  '虽然', '但是', '然后', '掉到', '降到', '超过', '低于', '每天', '每次', '一天', '合适', '比较好', '左右',
]);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '));
}

function clampSnippet(raw: unknown, maxLen = 240): string {
  const clean = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1)}…` : clean;
}

function safeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function sanitizeText(raw: string): string {
  return raw
    .replace(/\[(?:外部网页搜索结果|训练增量|段基线快照|新训练开始|切换训练|训练状态变化|计划目录更新|记忆已更新|前台编辑器状态|附件识别摘录)[^\]]*\]/g, ' ')
    .replace(/\[(?:图片|视频)[^\]]*\]/g, ' ')
    .replace(/data:[a-z0-9/+.-]+;base64,[a-z0-9+/=]+/gi, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b(?:sess|plan|ex|set|thread|turn|op|rcpt|mem|seg|bill)-[a-z0-9_-]+\b/gi, ' ')
    .replace(/\{[^{}]{0,400}\}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripSwitchPreamble(text: string): string {
  return text
    .replace(
      /(?:^|[，,。！？!\s])(?:换个话题|换一个话题|换个问题|换话题|不(?:聊|说|谈|讲|问)[^，,。！？!]{0,14}?了?|[^，,。！？!]{0,12}?(?:不谈|不聊|不说|放一边)|别提[^，,。！？!]{0,14}?了?|先不(?:聊|说|谈)|另外问(?:一下)?|顺便问(?:一下)?|顺带问(?:一下)?|改问|再问个别的|撇开[^，,。！？!]{0,12}?不说)(?=[，,。！？!\s：:]|$)/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractClearQuestionClause(userText: string): string | undefined {
  const sanitized = sanitizeText(userText);
  const clauses = sanitized.split(/[，,。；;！!\n]+/).map((c) => c.trim()).filter(Boolean);
  const cleanQuestions = clauses.filter(
    (c) => CLEAR_QUESTION_CLAUSE_RE.test(c) && !PERSONAL_RECORD_CLAUSE_RE.test(c),
  );
  return cleanQuestions.length > 0 ? cleanQuestions[cleanQuestions.length - 1] : undefined;
}

export function hasMixedRecordWithoutClearQuestion(userText: string): boolean {
  const sanitized = sanitizeText(userText);
  if (EXPLICIT_SEARCH_TRIGGER_RE.test(sanitized)) return false;
  if (!PERSONAL_RECORD_CLAUSE_RE.test(sanitized)) return false;
  return !extractClearQuestionClause(sanitized);
}

function extractConcreteTopics(text: string, knownExercises: readonly string[] = []): string[] {
  if (!text.trim()) return [];
  const found: string[] = [];
  const lower = text.toLowerCase();
  const sortedKnown = [...knownExercises]
    .map((n) => n.trim())
    .filter((n) => n.length >= 2 && !AMBIGUOUS_MODIFIERS.has(n))
    .sort((a, b) => b.length - a.length);
  for (const name of sortedKnown) {
    if (lower.includes(name.toLowerCase()) && !found.includes(name)) found.push(name);
  }
  for (const re of [KNOWN_EXERCISE_RE, STANDALONE_ENTITY_RE]) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const tok = m[0].trim();
      if (tok && !AMBIGUOUS_MODIFIERS.has(tok) && !found.some((x) => x.includes(tok))) {
        found.push(tok);
      }
    }
  }
  return found;
}

function extractSubjectBeforeQuestion(text: string): string | undefined {
  const cleaned = text
    .replace(/[？?！!。，,]+/g, ' ')
    .replace(/(?:每天|一天|每次|每组)?(?:怎么做|怎么练|如何练|怎么吃|吃几克|吃多少|喝多少|热量(?:多少)?|多少钱|多久|几次|几组|多少个|副作用|区别|原理|是什么|正常吗|够不够|有用吗|好不好|合适吗?|怎么办|怎么改善|怎么纠正|怎么解决|注意事项|动作要点).*$/g, '')
    .trim();
  if (!cleaned || ANAPHORA_RE.test(cleaned)) return undefined;
  if (/^(?:掉到|降到|跌到|少于|低于|超过|高于|缩短到|延长到|做到|只做了?|最后|前几组|后几组|每天|一天|每次|每组|多久|几[克次组天周个]|多少)/.test(cleaned)) {
    return undefined;
  }
  const words = cleaned.match(/[A-Za-z0-9\u4e00-\u9fff]{2,18}/g) ?? [];
  return words.find(
    (w) =>
      !STOPWORDS.has(w.toLowerCase()) &&
      !/^\d+(?:个|次|组|kg|公斤|秒|分钟)?$/i.test(w) &&
      !/(?:几[克次组天个]|多少)/.test(w),
  );
}

function extractAspectConcept(text: string): string | undefined {
  TRAINING_ASPECT_RE.lastIndex = 0;
  return TRAINING_ASPECT_RE.exec(text)?.[0];
}

function looksEllipticalFollowUp(text: string): boolean {
  if (!text.trim()) return true;
  if (ANAPHORA_RE.test(text)) return true;
  return ELLIPTICAL_ASPECT_RE.test(text) && !extractSubjectBeforeQuestion(text);
}

function compactQuery(raw: string, maxLen = 48): string {
  const normalized = raw
    .replace(/(\d+)\s+(个|次|组|kg|公斤|磅|秒|分钟)/gi, '$1$2')
    .replace(/([^\s\d])\s+(\d+(?:个|次|组|kg|公斤|磅|秒|分钟))/gi, '$1$2')
    .replace(/[，,。！？!、；;：:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (normalized.length <= maxLen) return normalized;
  const kept: string[] = [];
  let len = 0;
  for (const part of normalized.split(' ').filter(Boolean)) {
    const nextLen = len + (kept.length ? 1 : 0) + part.length;
    if (nextLen > maxLen) return kept.length ? kept.join(' ') : part.slice(0, maxLen);
    kept.push(part);
    len = nextLen;
  }
  return kept.join(' ');
}

function deriveAnchors(topic: string): string[] {
  const clean = topic.trim().toLowerCase();
  if (!clean || AMBIGUOUS_MODIFIERS.has(clean)) return [];
  const anchors = new Set<string>([clean]);
  const base = clean.replace(EXERCISE_MODIFIER_PREFIX_RE, '').trim();
  if (base.length >= 2 && !AMBIGUOUS_MODIFIERS.has(base)) {
    anchors.add(base);
    for (const [key, syns] of Object.entries(EXERCISE_SYNONYMS)) {
      if (base.endsWith(key) || base === key) {
        for (const s of syns) anchors.add(s);
      }
    }
  }
  return Array.from(anchors);
}

function extractSupportTerms(text: string, anchors: readonly string[]): string[] {
  const anchorSet = new Set(anchors.map((a) => a.toLowerCase()));
  const terms = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/[a-z0-9]{2,}/g)) {
    if (!/^\d+$/.test(m[0]) && !STOPWORDS.has(m[0]) && !anchorSet.has(m[0])) terms.add(m[0]);
  }
  for (const m of text.matchAll(/[\u4e00-\u9fff]{2,}/g)) {
    const chunk = m[0];
    if (!STOPWORDS.has(chunk) && !anchorSet.has(chunk.toLowerCase())) {
      if (chunk.length <= 6) terms.add(chunk.toLowerCase());
      for (const kw of ['刺激', '疲劳', '力竭', '次数', '下降', '增肌', '减脂', '休息', '组间', '动作', '要点', '热量', '蛋白', '肌酸', '恢复', '肩痛', '腰酸', '膝盖', '内扣']) {
        if (chunk.includes(kw) && !anchorSet.has(kw)) terms.add(kw);
      }
    }
  }
  return Array.from(terms);
}

export function buildSearchRelevanceSpec(query: string, primaryTopic?: string): CoachWebSearchRelevanceSpec {
  const clean = sanitizeText(query);
  const resolvedTopic = primaryTopic?.trim() || extractConcreteTopics(clean)[0];
  const anchors = resolvedTopic ? deriveAnchors(resolvedTopic) : [];
  const supportTerms = extractSupportTerms(clean, anchors);
  return {
    ...(resolvedTopic ? { primaryTopic: resolvedTopic } : {}),
    anchors,
    supportTerms,
  };
}

/**
 * 构造性短语级检索词生成（不依赖个人话语排除式枚举，不多发模型请求）：
 * · 若含明确搜索动词句，优先只取搜索触发片段及紧随问句，绝不带入前置实绩/备注分句（必要时仅借主体词）；
 * · 仅对承接省略从最近可见用户主题（优先于助手）或进行中动作补主题；显式换题丢弃旧动作。
 */
export function buildContextualSearchQuery(params: BuildContextualSearchQueryParams): ContextualSearchQueryPlan {
  const knownExercises = params.activeExerciseNames ?? [];
  const sanitized = sanitizeText(params.userText);
  const hasSwitchSignal = TOPIC_SWITCH_RE.test(sanitized);
  const withoutSwitch = hasSwitchSignal ? stripSwitchPreamble(sanitized) : sanitized;

  // 1. 构造性抽取：定位明确搜索请求分句，避免前置流水/私人备注混入搜索词
  const clauses = withoutSwitch
    .split(/[，,。；;！!\n]+/)
    .map((c) => c.trim())
    .filter(Boolean);
  const searchIdx = clauses.findIndex((c) => EXPLICIT_SEARCH_TRIGGER_RE.test(c));

  let coreText = '';
  let sideClauseTopic: string | undefined;

  if (searchIdx >= 0) {
    const sc = clauses[searchIdx];
    const match = EXPLICIT_SEARCH_TRIGGER_RE.exec(sc);
    const tail = match ? sc.slice(match.index + match[0].length).replace(/^(?:的|一下|看看)+/, '').trim() : '';
    const head = match ? sc.slice(0, match.index).replace(/(?:的|帮我|请|可以|能不能)+$/, '').trim() : '';
    const nextClause = clauses[searchIdx + 1]?.replace(FILLER_CLAUSE_RE, ' ').trim() ?? '';

    if (tail.length >= 2) {
      coreText = tail;
      // 只有非换题且搜索词片段本身无任何显式实体/开放主体时，才允许向前置分句借动作名
      const tailHasOwnSubject =
        extractConcreteTopics(coreText, knownExercises).length > 0 ||
        Boolean(extractSubjectBeforeQuestion(coreText)) ||
        Boolean(extractAspectConcept(coreText));
      if (!hasSwitchSignal && !tailHasOwnSubject) {
        sideClauseTopic = clauses.slice(0, searchIdx).flatMap((c) => extractConcreteTopics(c, knownExercises))[0];
      }
    } else if (nextClause) {
      const prevClause = clauses[searchIdx - 1] ?? '';
      const condMatch = prevClause.match(/(?:掉到|降到|跌到|少于|低于|超过|高于)\s*\d+\s*(?:个|次|组|秒|分钟)?(?:以下|以上)?/);
      const safeCondition = condMatch && !PERSONAL_RECORD_CLAUSE_RE.test(prevClause) ? condMatch[0] : '';
      coreText = `${safeCondition} ${nextClause}`.trim();
      if (!hasSwitchSignal) {
        sideClauseTopic = clauses.slice(0, searchIdx).flatMap((c) => extractConcreteTopics(c, knownExercises))[0];
      }
    } else if (head.length >= 2 && !PERSONAL_RECORD_CLAUSE_RE.test(head)) {
      coreText = head;
    } else {
      if (!hasSwitchSignal) {
        sideClauseTopic = clauses.slice(0, searchIdx).flatMap((c) => extractConcreteTopics(c, knownExercises))[0];
      }
      coreText = head && !PERSONAL_RECORD_CLAUSE_RE.test(head) ? head : '';
    }
  } else {
    // 隐式搜索（无明确搜词）：若混有实绩/备注/私密分句，只构造最后一条干净问句，绝不带入记录与备注
    const hasPersonalRecord = PERSONAL_RECORD_CLAUSE_RE.test(withoutSwitch);
    if (hasPersonalRecord) {
      const cleanQ = extractClearQuestionClause(withoutSwitch);
      if (!cleanQ) {
        return {
          query: '',
          relevanceSpec: buildSearchRelevanceSpec(''),
          usedHistoryTopic: false,
          usedActiveExerciseTopic: false,
          droppedOldTopic: false,
        };
      }
      coreText = cleanQ;
    } else {
      coreText = withoutSwitch;
    }
  }

  coreText = coreText
    .replace(EXPLICIT_SEARCH_TRIGGER_RE, ' ')
    .replace(FILLER_CLAUSE_RE, ' ')
    .replace(/(?:是什么|吗)+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // 2. 在历史可见文本中查找旧主题（用户明确主题优先于助手，停在最近一次换题处）
  const visibleHistory = (params.history ?? []).filter((m) => !m.isDemo && !m.compressed).slice(-6);
  let latestUserHistoryTopic: string | undefined;
  let latestAssistantHistoryTopic: string | undefined;
  for (let i = visibleHistory.length - 1; i >= 0; i -= 1) {
    const msg = visibleHistory[i];
    const cleanHist = sanitizeText(msg.text);
    const switchedHere = msg.role === 'user' && TOPIC_SWITCH_RE.test(cleanHist);
    const body = switchedHere ? stripSwitchPreamble(cleanHist) : cleanHist;
    const topics = extractConcreteTopics(body, knownExercises);
    if (msg.role === 'user' && topics.length > 0 && !latestUserHistoryTopic) {
      latestUserHistoryTopic = topics[0];
      break;
    }
    if (msg.role === 'assistant' && topics.length > 0 && !latestAssistantHistoryTopic) {
      latestAssistantHistoryTopic = topics[0];
    }
    if (switchedHere) break;
  }
  const latestHistoryTopic = latestUserHistoryTopic ?? latestAssistantHistoryTopic;

  // 3. 判定本轮明确主题（优先） vs 换题丢弃 vs 承接省略补全
  const currentTopics = extractConcreteTopics(coreText, knownExercises);
  const directTopic = currentTopics[0] ?? sideClauseTopic;

  if (directTopic) {
    const query = compactQuery(
      coreText.includes(directTopic) ? coreText : `${directTopic} ${coreText}`.trim(),
    );
    return {
      query,
      primaryTopic: directTopic,
      relevanceSpec: buildSearchRelevanceSpec(query, directTopic),
      usedHistoryTopic: false,
      usedActiveExerciseTopic: false,
      droppedOldTopic: Boolean(hasSwitchSignal || (latestHistoryTopic && latestHistoryTopic !== directTopic)),
    };
  }

  if (hasSwitchSignal) {
    const newSubject = extractSubjectBeforeQuestion(coreText) ?? extractAspectConcept(coreText);
    const query = compactQuery(coreText);
    return {
      query,
      ...(newSubject ? { primaryTopic: newSubject } : {}),
      relevanceSpec: buildSearchRelevanceSpec(query, newSubject),
      usedHistoryTopic: false,
      usedActiveExerciseTopic: false,
      droppedOldTopic: true,
    };
  }

  const hasEllipticalSetCue = ELLIPTICAL_CUE_RE.test(withoutSwitch) || ANAPHORA_RE.test(coreText);
  const rawSubject = extractSubjectBeforeQuestion(coreText);
  TRAINING_ASPECT_RE.lastIndex = 0;
  const isAspectOnly = Boolean(
    rawSubject && TRAINING_ASPECT_RE.test(rawSubject) && rawSubject.replace(TRAINING_ASPECT_RE, '').trim().length === 0,
  );
  TRAINING_ASPECT_RE.lastIndex = 0;
  const nonEllipticalSubject =
    rawSubject && !(hasEllipticalSetCue && isAspectOnly)
      ? rawSubject
      : !hasEllipticalSetCue
        ? extractAspectConcept(coreText)
        : undefined;

  if ((!looksEllipticalFollowUp(coreText) && nonEllipticalSubject) || (!hasEllipticalSetCue && nonEllipticalSubject)) {
    const subject = nonEllipticalSubject;
    const query = compactQuery(coreText);
    return {
      query,
      ...(subject ? { primaryTopic: subject } : {}),
      relevanceSpec: buildSearchRelevanceSpec(query, subject),
      usedHistoryTopic: false,
      usedActiveExerciseTopic: false,
      droppedOldTopic: false,
    };
  }

  if (latestHistoryTopic) {
    const query = compactQuery(`${latestHistoryTopic} ${coreText}`);
    return {
      query,
      primaryTopic: latestHistoryTopic,
      relevanceSpec: buildSearchRelevanceSpec(query, latestHistoryTopic),
      usedHistoryTopic: true,
      usedActiveExerciseTopic: false,
      droppedOldTopic: false,
    };
  }

  const activeTopic = params.inProgressExerciseName?.trim();
  if (activeTopic) {
    const query = compactQuery(`${activeTopic} ${coreText}`);
    return {
      query,
      primaryTopic: activeTopic,
      relevanceSpec: buildSearchRelevanceSpec(query, activeTopic),
      usedHistoryTopic: false,
      usedActiveExerciseTopic: true,
      droppedOldTopic: false,
    };
  }

  const fallbackQuery = compactQuery(coreText || sanitized);
  return {
    query: fallbackQuery,
    relevanceSpec: buildSearchRelevanceSpec(fallbackQuery),
    usedHistoryTopic: false,
    usedActiveExerciseTopic: false,
    droppedOldTopic: false,
  };
}

function isNoisePortalOrSerpEcho(hit: CoachWebSearchHit): boolean {
  try {
    const u = new URL(hit.url);
    const host = u.hostname.toLowerCase();
    const path = u.pathname.toLowerCase();
    if (/^(?:wap|global|www)\.baidu\.com$/i.test(host) && (path === '/' || path === '/index.htm')) return true;
    if (host.startsWith('translate.google.')) return true;
    if ((host === 'tv.360kan.com' || host === 'www.so.com') && path.startsWith('/s')) return true;
    if (host === 'cn.bing.com' && path.startsWith('/search')) return true;
    if (host.endsWith('duckduckgo.com') && (path.startsWith('/l/') || path.startsWith('/y.js'))) return true;
    if ((path.startsWith('/search') || path === '/s') && (!hit.snippet || /^\d+\s*(?:分钟|小时|天|个月|年)前$/.test(hit.snippet.trim()))) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

export function scoreSearchHitRelevance(
  hit: CoachWebSearchHit,
  spec: CoachWebSearchRelevanceSpec,
): number {
  if (!hit.url || isNoisePortalOrSerpEcho(hit)) return 0;

  const haystack = `${hit.title} ${hit.snippet}`.toLowerCase();
  const urlLower = hit.url.toLowerCase();

  let anchorMatches = 0;
  for (const anchor of spec.anchors) {
    if (!anchor || AMBIGUOUS_MODIFIERS.has(anchor)) continue;
    const isAscii = /^[a-z0-9 -]+$/i.test(anchor);
    if (haystack.includes(anchor) || (isAscii && urlLower.includes(anchor.replace(/\s+/g, '-')))) {
      anchorMatches += 1;
    }
  }

  let supportMatches = 0;
  for (const term of spec.supportTerms) {
    if (term && haystack.includes(term)) supportMatches += 1;
  }

  // 具体主题存在时，必须命中至少一个主题锚点或其同义词；泛训练词不可替代主题锚点
  if (spec.anchors.length > 0) {
    if (anchorMatches === 0) return 0;
  } else if (supportMatches < (spec.supportTerms.length <= 1 ? 1 : 2)) {
    return 0;
  }

  return anchorMatches * 10 + supportMatches * 3 + (hit.snippet.trim().length >= 20 ? 2 : 0);
}

export function filterRelevantSearchHits(
  hits: readonly CoachWebSearchHit[],
  spec: CoachWebSearchRelevanceSpec,
  limit = MAX_WEB_SEARCH_RESULTS,
): CoachWebSearchHit[] {
  const scored: Array<{ hit: CoachWebSearchHit; score: number; idx: number }> = [];
  const seenUrls = new Set<string>();
  for (let i = 0; i < hits.length; i += 1) {
    const h = hits[i];
    if (!h?.url || seenUrls.has(h.url)) continue;
    const score = scoreSearchHitRelevance(h, spec);
    if (score > 0) {
      seenUrls.add(h.url);
      scored.push({ hit: h, score, idx: i });
    }
  }
  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));
  return scored.slice(0, limit).map((item) => item.hit);
}

function unwrapDuckDuckGoUrl(rawHref: string): string {
  const decoded = decodeHtmlEntities(rawHref.trim());
  const normalized = decoded.startsWith('//') ? `https:${decoded}` : decoded;
  try {
    const parsed = new URL(normalized, 'https://duckduckgo.com');
    const uddg = parsed.searchParams.get('uddg');
    if (uddg && safeHttpUrl(uddg)) return uddg;
    if (parsed.hostname.endsWith('duckduckgo.com') && parsed.pathname.startsWith('/y.js')) return '';
    return safeHttpUrl(parsed.toString());
  } catch {
    return safeHttpUrl(normalized);
  }
}

export function parseDuckDuckGoHtml(html: string): CoachWebSearchHit[] {
  const links = [
    ...html.matchAll(/class=["']result__a["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi),
  ];
  const snippets = [
    ...html.matchAll(/class=["']result__snippet["'][^>]*>([\s\S]*?)<\/(?:a|div|td|span)>/gi),
  ];
  const hits: CoachWebSearchHit[] = [];
  for (let i = 0; i < links.length; i += 1) {
    const url = unwrapDuckDuckGoUrl(links[i][1]);
    if (!url) continue;
    const title = clampSnippet(stripTags(links[i][2]), 80) || url;
    const snippet = clampSnippet(stripTags(snippets[i]?.[1] ?? ''));
    hits.push({ title, url, snippet });
    if (hits.length >= 6) break;
  }
  return hits;
}

export function parseSo360Html(html: string): CoachWebSearchHit[] {
  const blocks = html.split(/<li\b[^>]*class=["'][^"']*\bres-list\b/i).slice(1);
  const hits: CoachWebSearchHit[] = [];
  for (const block of blocks) {
    const titleLinkMatch = block.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    if (!titleLinkMatch) continue;
    const anchorHtml = titleLinkMatch[1];
    const mdurl = anchorHtml.match(/data-mdurl=["']([^"']+)["']/i)?.[1];
    const href = anchorHtml.match(/href=["']([^"']+)["']/i)?.[1];
    const url = safeHttpUrl(decodeHtmlEntities(mdurl ?? '')) || safeHttpUrl(decodeHtmlEntities(href ?? ''));
    if (!url) continue;
    const title = clampSnippet(stripTags(anchorHtml), 80) || url;
    const descMatch =
      block.match(/class=["'][^"']*\bres-desc\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:p|div|span)>/i) ??
      block.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const snippet = clampSnippet(stripTags(descMatch?.[1] ?? ''));
    hits.push({ title, url, snippet });
    if (hits.length >= 6) break;
  }
  return hits;
}

export function parseBingHtml(html: string): CoachWebSearchHit[] {
  const blocks = html.split(/<li\b[^>]*class=["'][^"']*\bb_algo\b/i).slice(1);
  const hits: CoachWebSearchHit[] = [];
  for (const block of blocks) {
    const cleanBlock = block.replace(/<link[^>]*>/gi, '');
    const linkMatch =
      cleanBlock.match(/<h2[^>]*>[\s\S]*?<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i) ??
      cleanBlock.match(/<a\b[^>]*href=["']([^"']+)["'][^>]*>[\s\S]*?<h2[^>]*>([\s\S]*?)<\/h2>/i);
    if (!linkMatch) continue;
    const url = safeHttpUrl(decodeHtmlEntities(linkMatch[1]));
    if (!url) continue;
    const title = clampSnippet(stripTags(linkMatch[2]), 80) || url;
    const pMatch =
      cleanBlock.match(/class=["'][^"']*\bb_caption\b[^"']*["'][^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i) ??
      cleanBlock.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const snippet = clampSnippet(stripTags(pMatch?.[1] ?? ''));
    hits.push({ title, url, snippet });
    if (hits.length >= 6) break;
  }
  return hits;
}

function unwrapCdata(raw: string): string {
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
}

export function parseBingRss(xml: string): CoachWebSearchHit[] {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)];
  const hits: CoachWebSearchHit[] = [];
  for (const item of items) {
    const body = item[1];
    const titleRaw = body.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '';
    const linkRaw = body.match(/<link>([\s\S]*?)<\/link>/i)?.[1] ?? '';
    const descRaw = body.match(/<description>([\s\S]*?)<\/description>/i)?.[1] ?? '';
    const url = safeHttpUrl(decodeHtmlEntities(unwrapCdata(linkRaw).trim()));
    if (!url) continue;
    const title = clampSnippet(stripTags(unwrapCdata(titleRaw)), 80) || url;
    const snippet = clampSnippet(stripTags(unwrapCdata(descRaw)));
    hits.push({ title, url, snippet });
    if (hits.length >= 6) break;
  }
  return hits;
}

async function fetchWithTimeout(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  parentSignal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<Response> {
  if (parentSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(new Error('搜索超时')), timeoutMs);
  const onParentAbort = () => controller.abort(parentSignal?.reason);
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

export async function runCoachWebSearch(params: {
  provider: CoachWebSearchProvider;
  apiKey?: string;
  query: string;
  relevanceSpec?: CoachWebSearchRelevanceSpec;
  fetchFn?: typeof fetch;
  signal?: AbortSignal;
}): Promise<CoachWebSearchResult> {
  const provider = params.provider;
  const apiKey = (params.apiKey ?? '').trim();
  const query = params.query.trim();
  if (provider === 'none' || provider === 'off') {
    throw new Error('尚未启用联网搜索服务');
  }
  if (provider !== 'builtin' && !apiKey) {
    throw new Error('请先在模型设置里填写搜索 API Key');
  }
  if (!query) {
    throw new Error('搜索关键词不能为空');
  }

  const fetchFn = params.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new Error('当前环境缺少网络请求能力');
  }

  const relevanceSpec = params.relevanceSpec ?? buildSearchRelevanceSpec(query);
  return await executeSearchRequest(provider, apiKey, query, relevanceSpec, fetchFn, params.signal);
}

async function executeSearchRequest(
  provider: Exclude<CoachWebSearchProvider, 'none' | 'off'>,
  apiKey: string,
  query: string,
  relevanceSpec: CoachWebSearchRelevanceSpec,
  fetchFn: typeof fetch,
  parentSignal: AbortSignal | undefined,
): Promise<CoachWebSearchResult> {
  if (provider === 'builtin') {
    const q = encodeURIComponent(query);
    const sources: Array<{
      name: 'duckduckgo' | 'so360' | 'bing' | 'bing-rss';
      url: string;
      timeoutMs: number;
      parse: (html: string) => CoachWebSearchHit[];
    }> = [
      { name: 'duckduckgo', url: `https://html.duckduckgo.com/html/?q=${q}`, timeoutMs: 3500, parse: parseDuckDuckGoHtml },
      { name: 'so360', url: `https://www.so.com/s?q=${q}`, timeoutMs: 5500, parse: parseSo360Html },
      { name: 'bing', url: `https://cn.bing.com/search?q=${q}&setlang=zh-Hans`, timeoutMs: 5500, parse: parseBingHtml },
      { name: 'bing-rss', url: `https://cn.bing.com/search?format=rss&q=${q}`, timeoutMs: 5000, parse: parseBingRss },
    ];
    const failures: string[] = [];
    let sawIrrelevant200 = false;

    for (const src of sources) {
      if (parentSignal?.aborted) throw new DOMException('Aborted', 'AbortError');
      try {
        const res = await fetchWithTimeout(
          fetchFn,
          src.url,
          { method: 'GET', headers: BROWSER_SEARCH_HEADERS },
          parentSignal,
          src.timeoutMs,
        );
        if (res.status !== 200) {
          failures.push(`${src.name}:${res.status}`);
          continue;
        }
        const html = await res.text();
        if (parentSignal?.aborted) throw new DOMException('Aborted', 'AbortError');
        const rawHits = src.parse(html);
        if (rawHits.length === 0) {
          failures.push(`${src.name}:empty`);
          continue;
        }
        const relevantHits = filterRelevantSearchHits(rawHits, relevanceSpec, MAX_WEB_SEARCH_RESULTS);
        if (relevantHits.length > 0) {
          return { provider: 'builtin', source: src.name, query, hits: relevantHits };
        }
        sawIrrelevant200 = true;
        failures.push(`${src.name}:irrelevant`);
      } catch (err) {
        if (parentSignal?.aborted) throw err;
        failures.push(`${src.name}:${err instanceof Error ? err.message : 'failed'}`);
      }
    }

    if (sawIrrelevant200) {
      return { provider: 'builtin', query, hits: [] };
    }
    throw new Error(`内置免 Key 搜索暂不可用（${failures.join(', ')}），可在设置里切换 Tavily 或博查 Key。`);
  }

  if (provider === 'tavily') {
    const res = await fetchWithTimeout(
      fetchFn,
      'https://api.tavily.com/search',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          query,
          max_results: MAX_WEB_SEARCH_RESULTS,
          search_depth: 'basic',
          include_answer: false,
        }),
      },
      parentSignal,
      18_000,
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Tavily 搜索失败 (${res.status}): ${redactCredential(txt || res.statusText, apiKey).slice(0, 160)}`);
    }
    const json = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const hits: CoachWebSearchHit[] = [];
    for (const r of json.results ?? []) {
      const url = safeHttpUrl(r.url);
      if (!url) continue;
      hits.push({
        title: clampSnippet(r.title, 80) || url,
        url,
        snippet: clampSnippet(r.content ?? r.snippet),
      });
      if (hits.length >= MAX_WEB_SEARCH_RESULTS) break;
    }
    return { provider, query, hits };
  }

  if (provider === 'bocha') {
    const res = await fetchWithTimeout(
      fetchFn,
      'https://api.bochaai.com/v1/web-search',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          query,
          count: MAX_WEB_SEARCH_RESULTS,
          summary: true,
        }),
      },
      parentSignal,
      18_000,
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`博查搜索失败 (${res.status}): ${redactCredential(txt || res.statusText, apiKey).slice(0, 160)}`);
    }
    const json = (await res.json()) as {
      data?: { webPages?: { value?: Array<Record<string, unknown>> } };
      webPages?: { value?: Array<Record<string, unknown>> };
    };
    const rawList = json.data?.webPages?.value ?? json.webPages?.value ?? [];
    const hits: CoachWebSearchHit[] = [];
    for (const r of rawList) {
      const url = safeHttpUrl(r.url);
      if (!url) continue;
      hits.push({
        title: clampSnippet(r.name ?? r.title, 80) || url,
        url,
        snippet: clampSnippet(r.summary ?? r.snippet),
      });
      if (hits.length >= MAX_WEB_SEARCH_RESULTS) break;
    }
    return { provider, query, hits };
  }

  // brave
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${MAX_WEB_SEARCH_RESULTS}`;
  const res = await fetchWithTimeout(
    fetchFn,
    url,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Subscription-Token': apiKey,
      },
    },
    parentSignal,
    18_000,
  );
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Brave 搜索失败 (${res.status}): ${redactCredential(txt || res.statusText, apiKey).slice(0, 160)}`);
  }
  const json = (await res.json()) as { web?: { results?: Array<Record<string, unknown>> } };
  const hits: CoachWebSearchHit[] = [];
  for (const r of json.web?.results ?? []) {
    const hitUrl = safeHttpUrl(r.url);
    if (!hitUrl) continue;
    hits.push({
      title: clampSnippet(r.title, 80) || hitUrl,
      url: hitUrl,
      snippet: clampSnippet(r.description),
    });
    if (hits.length >= MAX_WEB_SEARCH_RESULTS) break;
  }
  return { provider, query, hits };
}

function normalizeUrlForCitationMatch(raw: string): string {
  const trimmed = raw.trim().replace(/[),.;:!?，。；：！？】」》]+$/g, '');
  try {
    const u = new URL(trimmed);
    const path = u.pathname.replace(/\/+$/, '') || '';
    return `${u.protocol.toLowerCase()}//${u.host.toLowerCase()}${path}${u.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

function cleanTitleForCitationMatch(rawTitle: string): string {
  return rawTitle
    .replace(/\s*[-_|｜]\s*(?:知乎|百度百科|百度健康|今日头条|网易订阅|搜狐|哔哩哔哩|百度经验|百度知道).*$/i, '')
    .trim()
    .toLowerCase();
}

/**
 * 严格判定哪些检索结果在助手答复正文中有可核对的对应关系：
 * · 仅使用精确规范化 URL、清晰编号（[1]/【1】/来源1）或来源列表中唯一标题；不使用主机或 URL 子串匹配。
 */
export function matchCitationsToReply<T extends { title: string; url: string }>(
  replyText: string,
  sources: readonly T[],
): T[] {
  const text = replyText.trim();
  if (!text || sources.length === 0) return [];

  const proseWithoutUrlsLower = text.replace(/https?:\/\/[^\s)\]>」"']+/gi, ' ').toLowerCase();
  const inlineUrls = new Set(
    (text.match(/https?:\/\/[^\s)\]>」"']+/gi) ?? []).map(normalizeUrlForCitationMatch),
  );
  const bracketLists = [...text.matchAll(/(?:\[|【)([\d\s,，、]+)(?:\]|】)/g)].map((m) =>
    m[1]
      .split(/[\s,，、]+/)
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n > 0),
  );

  const titleCounts = new Map<string, number>();
  for (const src of sources) {
    const ct = cleanTitleForCitationMatch(src.title);
    if (ct.length >= 6) titleCounts.set(ct, (titleCounts.get(ct) ?? 0) + 1);
  }

  const cited: T[] = [];
  const seenUrls = new Set<string>();

  for (let i = 0; i < sources.length; i += 1) {
    const src = sources[i];
    if (!src?.url || seenUrls.has(src.url)) continue;
    const normSrcUrl = normalizeUrlForCitationMatch(src.url);
    const idx = i + 1;

    const urlMatched = inlineUrls.has(normSrcUrl);
    const idxMatched =
      bracketLists.some((nums) => nums.includes(idx)) ||
      new RegExp(`(?:来源|参考(?:资料)?|引用)\\s*(?:#|No\\.?)?\\s*${idx}(?!\\d)`, 'i').test(text);
    const cleanTitle = cleanTitleForCitationMatch(src.title);
    const titleMatched =
      cleanTitle.length >= 6 &&
      titleCounts.get(cleanTitle) === 1 &&
      proseWithoutUrlsLower.includes(cleanTitle);

    if (urlMatched || idxMatched || titleMatched) {
      seenUrls.add(src.url);
      cited.push(src);
    }
  }

  return cited;
}
