/* 首次/空白计划引导创建弹层（Module 3）：
   · 清楚引导「计划名称 → 训练日 → 动作」三步；
   · 复用 Sheet、ExerciseNamePicker 与实体工厂（newId）；
   · 全程仅维护本地草稿，点击保存前零数据库写入，取消不留半成品。 */

import { useEffect, useState } from 'react';
import { Sheet } from './Sheet';
import { ExerciseNamePicker, type ExerciseNameSelection } from './ExerciseNamePicker';
import { MAX_DAYS, MAX_EXERCISES, MAX_PLAN_NAME } from '../domain/limits';
import { validateExerciseNameBoundary } from '../domain/identity';
import { newId } from '../domain/session';
import type { ExerciseTemplate, Plan, PlanDay, PlanExercise } from '../domain/types';

interface DraftDay {
  localId: string;
  name: string;
  exercises: PlanExercise[];
}

export interface BlankPlanSheetProps {
  open: boolean;
  initialName?: string;
  isFirstPlan?: boolean;
  templates?: ExerciseTemplate[];
  onClose: () => void;
  onSave: (plan: Plan) => Promise<boolean>;
}

function makeInitialDay(index = 0): DraftDay {
  return {
    localId: `draft-day-${index}-${Math.random().toString(36).slice(2, 7)}`,
    name: `训练日 ${index + 1}`,
    exercises: [],
  };
}

function createStraightExercise(selection: ExerciseNameSelection): PlanExercise {
  return {
    id: newId('ex'),
    exerciseId: selection.exerciseId,
    name: selection.name,
    ...(selection.en ? { en: selection.en } : {}),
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
  };
}

export function BlankPlanSheet({
  open,
  initialName = '',
  isFirstPlan = false,
  templates,
  onClose,
  onSave,
}: BlankPlanSheetProps) {
  const [planName, setPlanName] = useState(initialName);
  const [draftPlanId, setDraftPlanId] = useState(() => newId('plan'));
  const [days, setDays] = useState<DraftDay[]>(() => [makeInitialDay(0)]);
  const [pickingDayIndex, setPickingDayIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPlanName(initialName);
    setDraftPlanId(newId('plan'));
    setDays([makeInitialDay(0)]);
    setPickingDayIndex(null);
    setSaving(false);
    setErrorMsg(null);
  }, [open, initialName]);

  const totalExercises = days.reduce((sum, d) => sum + d.exercises.length, 0);
  const hasValidDays = days.length > 0 && days.every((d) => d.name.trim().length > 0);
  const needsExercise = isFirstPlan && totalExercises === 0;
  const trimmedName = planName.trim();
  const effectiveName = trimmedName || '空白计划';
  const nameTooLong = effectiveName.length > MAX_PLAN_NAME;

  const handlePickedExercise = (selection: ExerciseNameSelection) => {
    const idx = pickingDayIndex;
    if (idx === null) return;
    const boundaryErr = validateExerciseNameBoundary(selection.name, selection.exerciseId);
    if (boundaryErr) {
      setErrorMsg(boundaryErr);
      setPickingDayIndex(null);
      return;
    }
    setErrorMsg(null);
    setDays((prev) =>
      prev.map((d, i) => {
        if (i !== idx || d.exercises.length >= MAX_EXERCISES) return d;
        return { ...d, exercises: [...d.exercises, createStraightExercise(selection)] };
      }),
    );
    setPickingDayIndex(null);
  };

  const handleConfirmSave = async () => {
    if (saving || !hasValidDays || needsExercise) return;
    if (nameTooLong) {
      setErrorMsg(`计划名称最多 ${MAX_PLAN_NAME} 个字符（当前 ${effectiveName.length}）。`);
      return;
    }
    for (const day of days) {
      for (const ex of day.exercises) {
        const boundaryErr = validateExerciseNameBoundary(ex.name, ex.exerciseId);
        if (boundaryErr) {
          setErrorMsg(boundaryErr);
          return;
        }
      }
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      const now = Date.now();
      const planDays: PlanDay[] = days.map((d, i) => ({
        id: newId('day'),
        name: d.name.trim() || `训练日 ${i + 1}`,
        kind: 'train',
        warmups: [],
        exercises: d.exercises.map((ex) => ({ ...ex, id: newId('ex') })),
      }));
      const firstExerciseDayIdx = planDays.findIndex((d) => d.exercises.length > 0);
      const plan: Plan = {
        id: draftPlanId,
        name: effectiveName,
        cursor: firstExerciseDayIdx >= 0 ? firstExerciseDayIdx : 0,
        createdAt: now,
        updatedAt: now,
        days: planDays,
      };
      await onSave(plan);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '保存失败，请重试。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        title={isFirstPlan ? '创建第一个计划' : '新建空白计划'}
        onClose={() => {
          if (!saving) onClose();
        }}
        autoFocusPanel={false}
        footer={
          <div data-testid="first-plan-sheet-footer" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {needsExercise ? (
              <p data-testid="first-plan-hint" style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-3)', lineHeight: 1.5 }}>
                请至少为训练日添加 1 个动作，保存后即可开始训练（取消不会写入任何数据）。
              </p>
            ) : null}
            {errorMsg ? (
              <p role="alert" style={{ margin: 0, fontSize: 12.5, color: 'var(--brick)' }}>
                {errorMsg}
              </p>
            ) : null}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost"
                data-testid="first-plan-cancel-btn"
                style={{ flex: 1 }}
                disabled={saving}
                onClick={onClose}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary"
                data-testid="first-plan-save-btn"
                style={{ flex: 2 }}
                disabled={saving || !hasValidDays || needsExercise || nameTooLong}
                onClick={() => void handleConfirmSave()}
              >
                {saving ? '保存中…' : isFirstPlan ? '保存并开始准备' : '保存计划'}
              </button>
            </div>
          </div>
        }
      >
        <div data-testid="blank-plan-sheet" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label htmlFor="first-plan-name-input">1. 计划名称</label>
            <input
              id="first-plan-name-input"
              data-testid="first-plan-name-input"
              className="input"
              value={planName}
              placeholder="例如：上肢/下肢分化 或 推拉腿（留空则命名为空白计划）"
              maxLength={MAX_PLAN_NAME}
              onChange={(e) => setPlanName(e.target.value)}
            />
          </div>

          <div data-testid="first-plan-days">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-2)' }}>
                2. 训练日与动作
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                data-testid="first-plan-add-day-btn"
                disabled={days.length >= MAX_DAYS}
                onClick={() => setDays((prev) => (prev.length >= MAX_DAYS ? prev : [...prev, makeInitialDay(prev.length)]))}
              >
                + 添加训练日
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {days.map((day, dayIdx) => (
                <div
                  key={day.localId}
                  data-testid={`first-plan-day-card-${dayIdx}`}
                  className="slip"
                  style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      data-testid={`first-plan-day-name-${dayIdx}`}
                      aria-label={`第 ${dayIdx + 1} 个训练日名称`}
                      className="input"
                      style={{ flex: 1, minHeight: 40 }}
                      value={day.name}
                      maxLength={60}
                      placeholder={`训练日 ${dayIdx + 1}`}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDays((prev) => prev.map((d, i) => (i === dayIdx ? { ...d, name: val } : d)));
                      }}
                    />
                    {days.length > 1 ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        data-testid={`first-plan-remove-day-${dayIdx}`}
                        aria-label={`删除第 ${dayIdx + 1} 个训练日`}
                        style={{ color: 'var(--brick)', minWidth: 40, minHeight: 40 }}
                        onClick={() => setDays((prev) => prev.filter((_, i) => i !== dayIdx))}
                      >
                        ×
                      </button>
                    ) : null}
                  </div>

                  {day.exercises.length > 0 ? (
                    <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {day.exercises.map((ex, exIdx) => (
                        <li
                          key={ex.id}
                          data-testid={`first-plan-day-${dayIdx}-ex-${exIdx}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '6px 8px',
                            background: 'var(--paper-2)',
                            border: '1px solid var(--rule)',
                            fontSize: 13.5,
                          }}
                        >
                          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                            <strong>{ex.name}</strong>
                            <span style={{ color: 'var(--ink-3)', marginLeft: 6, fontSize: 12 }}>
                              {ex.target.kind === 'straight'
                                ? `${ex.target.sets} 组 × ${ex.target.repsMin}–${ex.target.repsMax} 次`
                                : '自定义组'}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            data-testid={`first-plan-remove-ex-${dayIdx}-${exIdx}`}
                            aria-label={`移除动作 ${ex.name}`}
                            style={{ color: 'var(--brick)', minWidth: 36, minHeight: 36, padding: 0 }}
                            onClick={() =>
                              setDays((prev) =>
                                prev.map((d, i) =>
                                  i === dayIdx
                                    ? { ...d, exercises: d.exercises.filter((_, j) => j !== exIdx) }
                                    : d,
                                ),
                              )
                            }
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-3)' }}>
                      还没有动作，点下方按钮选择或输入动作。
                    </p>
                  )}

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    data-testid={`first-plan-add-ex-${dayIdx}`}
                    disabled={day.exercises.length >= MAX_EXERCISES}
                    style={{ alignSelf: 'flex-start', minHeight: 40 }}
                    onClick={() => setPickingDayIndex(dayIdx)}
                  >
                    + 添加动作
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Sheet>

      <ExerciseNamePicker
        open={pickingDayIndex !== null}
        templates={templates}
        onSelect={handlePickedExercise}
        onClose={() => setPickingDayIndex(null)}
      />
    </>
  );
}
