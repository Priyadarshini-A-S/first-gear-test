import { useMemo } from 'react';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import {
  getEnrollmentsForLearner,
  getLearnerByUserId,
  getLessonRecordsForLearner,
  readStoredLessonRecords,
} from '../../data/csvQueries';

export default function LearnerProgress() {
  const { user } = useAuth();
  const learner = user ? getLearnerByUserId(user.id) : null;

  const enrollments = useMemo(
    () => (learner ? getEnrollmentsForLearner(learner.id) : []),
    [learner]
  );
  const lessonRecords = useMemo(() => {
    if (!learner) return [];
    return getLessonRecordsForLearner(learner.id, readStoredLessonRecords());
  }, [learner]);

  if (!learner) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6">
        <EmptyState title="Learner profile not found" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="My Progress"
        description="Your enrollment lesson counts and instructor lesson evaluations."
      />

      {/* Enrollment Progress Summary */}
      {enrollments.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          <EmptyState title="No enrollment progress available" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {enrollments.map(({ enrollment, course, remainingLessons }) => {
            const pct = Math.round(
              (enrollment.completed_lessons /
                Math.max(enrollment.total_lessons, 1)) *
                100
            );
            return (
              <div
                key={enrollment.id}
                className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-[#2D3A47]">
                    {course?.name || 'Course'}
                  </h3>
                  <StatusBadge label={enrollment.status} tone="teal" />
                </div>

                <div className="grid grid-cols-3 gap-3 text-center rounded-lg bg-[#FFF7E6] p-3">
                  <div>
                    <p className="text-xs text-[#374151]">Completed</p>
                    <p className="text-base font-semibold text-emerald-700">
                      {enrollment.completed_lessons}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#374151]">Total</p>
                    <p className="text-base font-semibold text-[#2D3A47]">
                      {enrollment.total_lessons}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#374151]">Remaining</p>
                    <p className="text-base font-semibold text-[#B46A72]">
                      {remainingLessons}
                    </p>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#B46A72]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Linked Lesson Records */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[#374151]">
          Lesson Evaluations ({lessonRecords.length})
        </h3>

        {lessonRecords.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white">
            <EmptyState
              title="No lesson evaluations yet"
              description="Lesson records added by your instructor will appear here."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {lessonRecords.map(({ record, instructorUser, date }) => (
              <div
                key={record.id}
                className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                  <div>
                    <p className="font-semibold text-[#2D3A47]">{date}</p>
                    <p className="text-xs text-[#374151]">
                      Instructor: {instructorUser?.name || 'Assigned'}
                    </p>
                  </div>
                  <StatusBadge
                    label={`Rating: ${record.rating}/5`}
                    tone="teal"
                  />
                </div>

                <div>
                  <p className="text-xs font-medium text-[#374151]">
                    Topics Covered
                  </p>
                  <p className="mt-0.5 text-sm text-[#2D3A47]">
                    {record.topics}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#FFF7E6] p-3 text-xs">
                  <div>
                    <span className="text-[#374151]">vehicle_control:</span>{' '}
                    <span className="font-semibold text-[#2D3A47]">
                      {record.skill_scores.vehicle_control}/5
                    </span>
                  </div>
                  <div>
                    <span className="text-[#374151]">steering:</span>{' '}
                    <span className="font-semibold text-[#2D3A47]">
                      {record.skill_scores.steering}/5
                    </span>
                  </div>
                  <div>
                    <span className="text-[#374151]">road_awareness:</span>{' '}
                    <span className="font-semibold text-[#2D3A47]">
                      {record.skill_scores.road_awareness}/5
                    </span>
                  </div>
                  <div>
                    <span className="text-[#374151]">parking:</span>{' '}
                    <span className="font-semibold text-[#2D3A47]">
                      {record.skill_scores.parking}/5
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#374151]">
                    Instructor Remarks
                  </p>
                  <p className="mt-0.5 text-xs text-[#2D3A47]">
                    {record.remarks || '—'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
