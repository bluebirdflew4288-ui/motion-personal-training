/* item 5 回归：ensureSeed 只在**首次初始化**播种，之后尊重用户的空状态。

   历史缺陷（审计 data-review）：
   · 删除最后一个计划后，下次启动又注入三分化 V3.2；
   · 恢复合法空备份后，下次启动同样被重新播种。
   现在用 seeded 标记严格区分「从未初始化」与「用户主动清空」。 */

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  DEFAULT_SETTINGS,
  deletePlan,
  ensureSeed,
  getMeta,
  listPlans,
  restoreBackup,
  savePlan,
  validateBackup,
} from '../src/db/repo';
import { __resetDbHandle, idbClear } from '../src/db/idb';
import { validateExerciseNameBoundary } from '../src/domain/identity';
import { createV32Plan } from '../src/domain/presets/v32';
import type { BackupPayload } from '../src/db/repo';

const NOW = 1_760_000_000_000;

async function wipe() {
  __resetDbHandle();
  for (const s of ['plans', 'sessions', 'settings', 'meta']) await idbClear(s);
}

function emptyBackup(): BackupPayload {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: NOW,
    appVersion: '0.1.7',
    counts: { plans: 0, sessions: 0, activeSessions: 0, exerciseTemplates: 0 },
    data: { plans: [], sessions: [], settings: [DEFAULT_SETTINGS], exerciseTemplates: [] },
  };
}

beforeEach(async () => {
  await wipe();
});

describe('item 5 · ensureSeed 仅打初始化标记（新装空白，兼容老库与清空）', () => {
  it('新装空库：首次初始化写入 seeded=true 且 plans=0，重复启动不写入', async () => {
    expect(await ensureSeed()).toBe(true);
    expect(await getMeta('seeded')).toBe(true);
    expect(await listPlans()).toHaveLength(0);
    expect(await ensureSeed()).toBe(false);
    expect(await listPlans()).toHaveLength(0);
  });

  it('创建计划并删除最后一个计划后重启：保持 0 条（不再注入预设）', async () => {
    expect(await ensureSeed()).toBe(true);
    const custom = createV32Plan(NOW);
    await savePlan(custom);
    expect(await listPlans()).toHaveLength(1);
    await deletePlan(custom.id);
    expect(await listPlans()).toHaveLength(0);

    // 模拟下一次启动
    expect(await ensureSeed()).toBe(false);
    expect(await listPlans()).toHaveLength(0);
    expect(await ensureSeed()).toBe(false);
    expect(await listPlans()).toHaveLength(0);
  });

  it('恢复合法空备份后重启：保持 0 条', async () => {
    expect(await ensureSeed()).toBe(true);
    await savePlan(createV32Plan(NOW));
    const payload = emptyBackup();
    expect(validateBackup(payload).ok).toBe(true);
    await restoreBackup(payload);
    expect(await listPlans()).toHaveLength(0);

    expect(await ensureSeed()).toBe(false);
    expect(await listPlans()).toHaveLength(0);
  });

  it('老库有旧计划但缺 seeded 标记：只补标记，原有 V3.2 完整保留且不重复写入', async () => {
    const plan = createV32Plan(NOW);
    await savePlan(plan);
    expect(await getMeta('seeded')).toBeUndefined();

    expect(await ensureSeed()).toBe(true);
    const plans = await listPlans();
    expect(plans).toHaveLength(1);
    expect(plans[0].id).toBe(plan.id);
    expect(plans[0].days).toHaveLength(plan.days.length);
    expect(await getMeta('seeded')).toBe(true);
    expect(await ensureSeed()).toBe(false);
    expect(await listPlans()).toHaveLength(1);
  });

  it('自定义动作超长名称受 MAX_EXERCISE_ID/MAX_PLAN_NAME 拦截，合法动作可写入并被备份校验通过', async () => {
    const tooLongForId = 'a'.repeat(154); // 'custom:' (7) + 154 = 161 > 160
    const err = validateExerciseNameBoundary(tooLongForId);
    expect(err).toContain('160');

    const okName = 'a'.repeat(153); // 'custom:' (7) + 153 = 160 === MAX_EXERCISE_ID
    expect(validateExerciseNameBoundary(okName)).toBeNull();

    const plan = createV32Plan(NOW);
    plan.id = 'custom-long-ok';
    plan.days = [
      {
        id: 'd1',
        name: '训练日 1',
        kind: 'train',
        warmups: [],
        exercises: [
          {
            id: 'e1',
            name: okName,
            exerciseId: `custom:${okName}`,
            restSec: 120,
            target: {
              kind: 'straight',
              sets: 3,
              setsMax: 3,
              repsMin: 8,
              repsMax: 12,
              weightMode: 'external',
              suggestedWeightKg: null,
            },
          },
        ],
      },
    ];
    await savePlan(plan);
    const payload = {
      ...emptyBackup(),
      counts: { plans: 1, sessions: 0, activeSessions: 0, exerciseTemplates: 0 },
      data: { plans: [plan], sessions: [], settings: [DEFAULT_SETTINGS], exerciseTemplates: [] },
    };
    expect(validateBackup(payload).ok).toBe(true);
  });
});
