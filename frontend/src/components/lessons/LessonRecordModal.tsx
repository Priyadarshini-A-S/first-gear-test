import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import Modal from '../common/Modal';
import { Button, HelpTip, Notice, TextAreaField, TextField } from '../common/ui';
import { api, errorMessage } from '../../lib/api';
import { SKILLS, formatDateTime } from '../../lib/format';
import type { Lesson, SkillScores } from '../../types/api';

interface Props {
  lesson: Lesson | null;
  /** 'complete' marks the lesson completed (with optional record); 'record' edits notes of a completed lesson. */
  mode: 'complete' | 'record';
  onClose: () => void;
  onSaved: (lesson: Lesson) => void;
}

export default function LessonRecordModal({ lesson, mode, onClose, onSaved }: Props) {
  const [topics, setTopics] = useState('');
  const [remarks, setRemarks] = useState('');
  const [progressNotes, setProgressNotes] = useState('');
  const [scores, setScores] = useState<SkillScores>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setTopics(lesson?.record?.topics || '');
    setRemarks(lesson?.record?.remarks || '');
    setProgressNotes(lesson?.record?.progressNotes || '');
    setScores(lesson?.record?.skillScores || {});
    setError('');
  }, [lesson]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!lesson) return;
    setSaving(true);
    setError('');
    const body = {
      topics: topics || undefined,
      remarks: remarks || undefined,
      progressNotes: progressNotes || undefined,
      skillScores: Object.keys(scores).length ? scores : undefined,
    };
    try {
      const res =
        mode === 'complete'
          ? await api.post<Lesson>(`/lessons/${lesson.id}/complete`, body)
          : await api.put<Lesson>(`/lessons/${lesson.id}/record`, body);
      onSaved(res.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(lesson)}
      title={mode === 'complete' ? 'Complete lesson' : 'Lesson notes & assessment'}
      subtitle={lesson ? `${lesson.learnerName} · ${formatDateTime(lesson.startAt)}` : undefined}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={submit} className="space-y-4" data-tour="lesson-record-form">
        {error && <Notice tone="error">{error}</Notice>}
        {mode === 'complete' && (
          <Notice tone="info">Marking the lesson completed adds it to the learner's course progress. Notes can be added now or later.</Notice>
        )}
        <TextField label="Topics covered" value={topics} onChange={(e) => setTopics(e.target.value)} maxLength={500} placeholder="e.g. Clutch control, hill start" />
        <fieldset>
          <legend className="flex items-center gap-1 text-sm font-medium text-[#2D3A47]">
            Skill assessment
            <HelpTip text="Rate each skill 1 (needs a lot of work) to 5 (test-ready). Ratings across lessons show the learner's improvement." />
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SKILLS.map((s) => {
              const value = scores[s.key as keyof SkillScores];
              return (
                <div key={s.key} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  <span className="text-sm">{s.label}</span>
                  <div role="radiogroup" aria-label={`${s.label} score`} className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={value === n}
                        aria-label={`${n} of 5`}
                        onClick={() =>
                          setScores((prev) => {
                            const next = { ...prev };
                            if (next[s.key as keyof SkillScores] === n) delete next[s.key as keyof SkillScores];
                            else next[s.key as keyof SkillScores] = n;
                            return next;
                          })
                        }
                        className={`h-7 w-7 rounded-md text-xs font-semibold cursor-pointer ${value === n ? 'bg-[#B46A72] text-white' : 'bg-[#FFF7E6] text-[#2D3A47] hover:bg-[#F7C8D3]/60'}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </fieldset>
        <TextAreaField label="Feedback for the learner" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={2000} hint="The learner sees this on their lessons page." />
        <TextAreaField label="Progress notes" value={progressNotes} onChange={(e) => setProgressNotes(e.target.value)} maxLength={2000} hint="What to focus on next time." />
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={saving}>{mode === 'complete' ? 'Mark completed' : 'Save record'}</Button>
        </div>
      </form>
    </Modal>
  );
}
