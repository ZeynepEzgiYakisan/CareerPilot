import type { FormEvent } from "react";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Lightbulb,
  Loader2,
  Target,
} from "lucide-react";
import { requestCareerAdvice } from "../lib/api";
import type { CareerAdviceResult, SkillToImprove } from "../types/career";

interface CareerAdvisorViewProps {
  goals: string;
  currentMajor: string;
  experienceLevel: string;
  cvText: string;
  advice: CareerAdviceResult | null;
  completedTaskIds: string[];
  onToggleTask: (taskId: string) => void;
  onChangeGoals: (value: string) => void;
  onChangeMajor: (value: string) => void;
  onChangeExperienceLevel: (value: string) => void;
  onAdviceComplete: (result: CareerAdviceResult) => void;
}

const EXPERIENCE_STAGES = [
  "First-Year Student",
  "Undergraduate Student",
  "Final-Year Student",
  "Master's Student",
  "Recent Graduate",
];

const EXAMPLE_GOALS = [
  "I enjoy building web interfaces and want a frontend developer internship next summer.",
  "I study economics and statistics and want to move into data analytics.",
  "I am interested in UX design and want to prepare a starter portfolio for internships.",
];

const PRIORITY_STYLES: Record<"High" | "Medium" | "Low", string> = {
  High: "text-[#9F1239] bg-[#FFF1F2]",
  Medium: "text-[#92400E] bg-[#FFFBEB]",
  Low: "text-[#5B21B6] bg-[#F3EEFF]",
};

function makeTaskId(month: number, week: number, taskIdx: number) {
  return `m${month}-w${week}-t${taskIdx}`;
}

export function CareerAdvisorView({
  goals,
  currentMajor,
  experienceLevel,
  cvText,
  advice,
  completedTaskIds,
  onToggleTask,
  onChangeGoals,
  onChangeMajor,
  onChangeExperienceLevel,
  onAdviceComplete,
}: CareerAdvisorViewProps) {
  const [includeCv, setIncludeCv] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [monthFilter, setMonthFilter] = useState<number | "all">("all");
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({
    "m1-w1": true,
    "m1-w2": true,
  });
  const [priorityFilter, setPriorityFilter] = useState<"All" | "High" | "Medium" | "Low">("All");

  const hasCv = cvText.trim().length >= 40;
  const completedSet = useMemo(() => new Set(completedTaskIds), [completedTaskIds]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (goals.trim().length < 15) {
      setError("Please share a sentence or two about your interests or target career direction.");
      return;
    }

    setIsLoading(true);
    try {
      const result = await requestCareerAdvice({
        goals,
        currentMajor: currentMajor.trim() || undefined,
        experienceLevel,
        cvText: hasCv && includeCv ? cvText : undefined,
      });
      setMonthFilter("all");
      setExpandedWeeks({ "m1-w1": true, "m1-w2": true });
      setPriorityFilter("All");
      onAdviceComplete(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate career roadmap.");
    } finally {
      setIsLoading(false);
    }
  };

  const stages = Array.isArray(advice?.roadmapStages) ? advice.roadmapStages : [];
  const documentedCvSkills = Array.isArray(advice?.documentedCvSkills)
    ? advice.documentedCvSkills
    : [];

  const skillsList: SkillToImprove[] = useMemo(() => {
    if (!advice) return [];
    if (Array.isArray(advice.skillsToImprove) && advice.skillsToImprove.length > 0) {
      return advice.skillsToImprove;
    }
    if (Array.isArray(advice.prioritySkills)) {
      return advice.prioritySkills.map((item) => ({
        skill: item.skill,
        priority: "Medium" as const,
        reason: item.reason,
        timeframe: item.timeframe,
      }));
    }
    return [];
  }, [advice]);

  const filteredSkills =
    priorityFilter === "All"
      ? skillsList
      : skillsList.filter((item) => item.priority === priorityFilter);

  const visibleStages =
    monthFilter === "all"
      ? stages
      : stages.filter((s) => s.month === monthFilter);

  const progressStats = useMemo(() => {
    let totalTasks = 0;
    let doneTasks = 0;
    const byMonth: Record<number, { total: number; done: number; pct: number }> = {};

    for (const stage of stages) {
      let stageTotal = 0;
      let stageDone = 0;
      for (const week of stage.weeks ?? []) {
        (week.tasks ?? []).forEach((_, idx) => {
          stageTotal += 1;
          if (completedSet.has(makeTaskId(stage.month, week.week, idx))) {
            stageDone += 1;
          }
        });
      }
      totalTasks += stageTotal;
      doneTasks += stageDone;
      byMonth[stage.month] = {
        total: stageTotal,
        done: stageDone,
        pct: stageTotal > 0 ? Math.round((stageDone / stageTotal) * 100) : 0,
      };
    }

    return {
      totalTasks,
      doneTasks,
      overallPct: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
      byMonth,
    };
  }, [stages, completedSet]);

  const toggleWeekExpanded = (weekKey: string) => {
    setExpandedWeeks((prev) => ({
      ...prev,
      [weekKey]: !prev[weekKey],
    }));
  };

  const setAllVisibleExpanded = (expanded: boolean) => {
    setExpandedWeeks((prev) => {
      const next = { ...prev };
      for (const stage of visibleStages) {
        for (const week of stage.weeks ?? []) {
          next[`m${stage.month}-w${week.week}`] = expanded;
        }
      }
      return next;
    });
  };

  const allVisibleExpanded =
    visibleStages.length > 0 &&
    visibleStages.every((stage) =>
      (stage.weeks ?? []).every((week) => Boolean(expandedWeeks[`m${stage.month}-w${week.week}`]))
    );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1A172B] sm:text-3xl">
          Career Advisor
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#5C5775]">
          Turn your career goals into a complete 12-week roadmap across three monthly stages. Expand any week to view its goal, check off practical tasks saved in your browser, and review measurable deliverables.
        </p>
      </div>

      {/* Input form */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.04)] sm:p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="advisor-major"
              className="block text-sm font-medium text-[#1A172B]"
            >
              Major or field of study
            </label>
            <input
              id="advisor-major"
              type="text"
              value={currentMajor}
              onChange={(e) => onChangeMajor(e.target.value)}
              placeholder="e.g., Computer Science, Economics, Design"
              className="mt-2 h-11 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] px-4 text-sm text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
            />
          </div>

          <div>
            <label
              htmlFor="advisor-stage"
              className="block text-sm font-medium text-[#1A172B]"
            >
              Current academic stage
            </label>
            <select
              id="advisor-stage"
              value={experienceLevel}
              onChange={(e) => onChangeExperienceLevel(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] px-4 text-sm text-[#1A172B] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
            >
              {EXPERIENCE_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5">
          <label
            htmlFor="advisor-goals"
            className="block text-sm font-medium text-[#1A172B]"
          >
            Describe your career goals
          </label>
          <textarea
            id="advisor-goals"
            rows={3}
            value={goals}
            onChange={(e) => onChangeGoals(e.target.value)}
            placeholder="Share the internship or entry-level role you are aiming for and the skills you enjoy using."
            className="mt-2 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] p-4 text-sm leading-relaxed text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
          />

          <div className="mt-2.5 flex flex-wrap gap-2">
            {EXAMPLE_GOALS.map((example, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onChangeGoals(example)}
                className="rounded-lg bg-[#F8F7FC] px-3 py-1.5 text-left text-xs text-[#5C5775] transition-colors hover:bg-[#F3EEFF] hover:text-[#4C1D95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
              >
                Use example {idx + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {hasCv ? (
            <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-[#5C5775]">
              <input
                type="checkbox"
                checked={includeCv}
                onChange={(e) => setIncludeCv(e.target.checked)}
                className="h-4 w-4 rounded border-[#C4B5FD] accent-[#6D28D9] focus:ring-[#6D28D9]"
              />
              <span>Use my uploaded CV context (no details will be assumed)</span>
            </label>
          ) : (
            <span className="text-xs text-[#7E7996]">
              No CV loaded · Plan will rely strictly on your stated goals
            </span>
          )}

          <button
            type="submit"
            disabled={isLoading || goals.trim().length < 15}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Building complete 12-week plan...</span>
              </>
            ) : (
              <span>Generate 12-Week Roadmap</span>
            )}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Loading skeleton */}
      {isLoading && (
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-2xl border border-[#EAE6F5] bg-white p-6" />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="h-36 animate-pulse rounded-2xl border border-[#EAE6F5] bg-white" />
            <div className="h-36 animate-pulse rounded-2xl border border-[#EAE6F5] bg-white" />
            <div className="h-36 animate-pulse rounded-2xl border border-[#EAE6F5] bg-white" />
          </div>
          <div className="h-48 animate-pulse rounded-2xl border border-[#EAE6F5] bg-white" />
        </div>
      )}

      {/* Interactive Career Planning Dashboard */}
      {!isLoading && advice && (
        <div className="space-y-6">
          {/* Short Career Recommendation + Overall Progress */}
          <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <div className="flex items-center gap-2 text-xs font-medium text-[#6D28D9]">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Career Recommendation</span>
                </div>
                <h2 className="mt-1.5 text-xl font-semibold text-[#1A172B]">
                  {advice.headline}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#3F3B54]">
                  {advice.recommendation || advice.summary}
                </p>
                {advice.cvGroundedNote && (
                  <p className="mt-2.5 text-xs text-[#7E7996]">
                    {advice.cvGroundedNote}
                  </p>
                )}
              </div>

              {progressStats.totalTasks > 0 && (
                <div className="w-full shrink-0 rounded-xl bg-[#FAF9FE] p-4 lg:w-64">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#5C5775]">Overall Progress</span>
                    <span className="font-semibold text-[#5B21B6] tabular-nums">
                      {progressStats.overallPct}%
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ECE7F8]"
                    role="progressbar"
                    aria-label="12-week roadmap progress"
                    aria-valuenow={progressStats.overallPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full bg-[#6D28D9]"
                      style={{
                        width: `${progressStats.overallPct}%`,
                        transition: "width 350ms cubic-bezier(0.16, 1, 0.3, 1)",
                      }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[#7E7996] tabular-nums">
                    {progressStats.doneTasks} of {progressStats.totalTasks} tasks completed · Saved in browser
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Clearly Distinguish Documented CV Skills vs. Skills to Learn */}
          <section className="grid gap-4 md:grid-cols-12">
            <div className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.03)] md:col-span-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1A172B]">
                <CheckCircle2 className="h-4 w-4 text-[#047857]" />
                <span>Documented CV Skills</span>
              </div>
              <p className="mt-1 text-xs text-[#7E7996]">
                Only skills explicitly evidenced in your uploaded CV.
              </p>

              {documentedCvSkills.length > 0 ? (
                <p className="mt-4 text-sm leading-relaxed text-[#3F3B54]">
                  {documentedCvSkills.join(" · ")}
                </p>
              ) : (
                <p className="mt-4 rounded-xl bg-[#FAF9FE] px-3.5 py-3 text-xs leading-relaxed text-[#5C5775]">
                  {hasCv
                    ? "No explicit skills were extracted into this list. Add or clarify skills in your CV Analyzer so they appear here."
                    : "No CV uploaded yet. CareerPilot does not assume skills, English proficiency, achievements, or experience without explicit CV evidence."}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.03)] md:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#1A172B]">
                  <BookOpen className="h-4 w-4 text-[#6D28D9]" />
                  <span>Skills Still to Learn</span>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter skills by priority"
                  className="flex items-center gap-1 rounded-lg bg-[#F5F3FA] p-1"
                >
                  {(["All", "High", "Medium", "Low"] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      role="tab"
                      aria-selected={priorityFilter === level}
                      onClick={() => setPriorityFilter(level)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40 ${
                        priorityFilter === level
                          ? "bg-white text-[#1A172B] shadow-sm"
                          : "text-[#5C5775] hover:text-[#1A172B]"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 divide-y divide-[#F2EFFA]">
                {filteredSkills.length > 0 ? (
                  filteredSkills.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-1.5 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-semibold text-[#1A172B]">
                            {item.skill}
                          </span>
                          <span className="text-xs text-[#7E7996] tabular-nums">
                            {item.timeframe}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#5C5775]">
                          {item.reason}
                        </p>
                      </div>
                      <span
                        className={`w-fit shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                          PRIORITY_STYLES[item.priority] ?? PRIORITY_STYLES.Medium
                        }`}
                      >
                        {item.priority} priority
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-xs text-[#7E7996]">
                    No skills match the selected priority filter.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* 3 Monthly Stage Cards + Expandable All 12 Weeks Layout */}
          {stages.length > 0 && (
            <section aria-label="12-week roadmap" className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#6D28D9]" />
                  <h3 className="text-base font-semibold text-[#1A172B]">
                    12-Week Roadmap · All 12 Weeks
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAllVisibleExpanded(!allVisibleExpanded)}
                    className="rounded-lg border border-[#EAE6F5] bg-white px-3 py-1.5 text-xs font-medium text-[#5B21B6] transition-colors hover:bg-[#F3EEFF] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                  >
                    {allVisibleExpanded ? "Collapse All" : "Expand All"}
                  </button>
                </div>
              </div>

              {/* Monthly Stage Summary Cards (click to filter or show all) */}
              <div className="grid gap-4 md:grid-cols-3">
                {stages.map((stage) => {
                  const stats = progressStats.byMonth[stage.month] ?? {
                    total: 0,
                    done: 0,
                    pct: 0,
                  };
                  const isFiltered = monthFilter === stage.month;

                  return (
                    <button
                      key={stage.month}
                      type="button"
                      onClick={() =>
                        setMonthFilter((prev) =>
                          prev === stage.month ? "all" : stage.month
                        )
                      }
                      className={`flex h-full flex-col rounded-2xl border p-5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40 ${
                        isFiltered
                          ? "border-[#8B5CF6] bg-[#FAF8FF] shadow-[0_4px_14px_rgba(109,40,217,0.08)]"
                          : "border-[#EAE6F5] bg-white shadow-[0_1px_3px_rgba(76,29,149,0.03)] hover:border-[#C4B5FD]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#6D28D9]">
                          Month {stage.month}
                        </span>
                        <span className="text-[#7E7996] tabular-nums">
                          {stage.weeksLabel}
                        </span>
                      </div>

                      <h4 className="mt-2 text-base font-semibold text-[#1A172B]">
                        {stage.title}
                      </h4>
                      <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[#5C5775]">
                        {stage.focus}
                      </p>

                      <div className="mt-4 w-full border-t border-[#EFEBF8] pt-3">
                        <p className="text-xs text-[#3F3B54]">
                          <span className="font-medium text-[#1A172B]">Milestone:</span>{" "}
                          {stage.milestone}
                        </p>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-[#7E7996] tabular-nums">
                          <span>
                            {stats.done}/{stats.total} tasks
                          </span>
                          <span className="font-medium text-[#5B21B6]">
                            {stats.pct}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EEEAF7]">
                          <div
                            className={`h-full rounded-full ${
                              stats.pct === 100 ? "bg-[#047857]" : "bg-[#8B5CF6]"
                            }`}
                            style={{
                              width: `${stats.pct}%`,
                              transition: "width 300ms cubic-bezier(0.16, 1, 0.3, 1)",
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {monthFilter !== "all" && (
                <div className="flex items-center justify-between px-1 text-xs text-[#5C5775]">
                  <span>Showing Month {monthFilter} weeks only.</span>
                  <button
                    type="button"
                    onClick={() => setMonthFilter("all")}
                    className="font-medium text-[#6D28D9] hover:text-[#5B21B6]"
                  >
                    Show all 12 weeks
                  </button>
                </div>
              )}

              {/* Organized Expandable Accordion for All 12 Weeks */}
              <div className="space-y-6">
                {visibleStages.map((stage) => (
                  <div
                    key={stage.month}
                    className="overflow-hidden rounded-2xl border border-[#EAE6F5] bg-white shadow-[0_1px_3px_rgba(76,29,149,0.03)]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F2EFFA] bg-[#FBFAFF] px-5 py-3.5">
                      <h4 className="text-sm font-semibold text-[#1A172B]">
                        Month {stage.month}: {stage.title}
                      </h4>
                      <span className="text-xs text-[#7E7996] tabular-nums">
                        {stage.weeksLabel} · {(progressStats.byMonth[stage.month]?.done ?? 0)}/
                        {(progressStats.byMonth[stage.month]?.total ?? 0)} tasks done
                      </span>
                    </div>

                    <div className="divide-y divide-[#F2EFFA]">
                      {(stage.weeks ?? []).map((week) => {
                        const weekKey = `m${stage.month}-w${week.week}`;
                        const isExpanded = Boolean(expandedWeeks[weekKey]);
                        const weekTasks = week.tasks ?? [];
                        const weekDoneCount = weekTasks.filter((_, tIdx) =>
                          completedSet.has(makeTaskId(stage.month, week.week, tIdx))
                        ).length;
                        const allDone =
                          weekTasks.length > 0 && weekDoneCount === weekTasks.length;

                        return (
                          <div key={weekKey}>
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => toggleWeekExpanded(weekKey)}
                              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FAF8FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6D28D9]/40"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                  <span
                                    className={`text-xs font-semibold tabular-nums ${
                                      allDone ? "text-[#047857]" : "text-[#6D28D9]"
                                    }`}
                                  >
                                    Week {week.week}
                                  </span>
                                  <span className="text-sm font-semibold text-[#1A172B]">
                                    {week.title}
                                  </span>
                                </div>
                                {!isExpanded && (
                                  <p className="mt-0.5 truncate text-xs text-[#7E7996]">
                                    {week.goal}
                                  </p>
                                )}
                              </div>

                              <div className="flex shrink-0 items-center gap-3">
                                <span
                                  className={`text-xs tabular-nums ${
                                    allDone
                                      ? "font-medium text-[#047857]"
                                      : "text-[#7E7996]"
                                  }`}
                                >
                                  {weekDoneCount}/{weekTasks.length}
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="h-4 w-4 text-[#7E7996]" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 text-[#7E7996]" />
                                )}
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="space-y-4 border-t border-[#F6F4FB] bg-white px-5 pb-5 pt-4">
                                <div>
                                  <p className="text-xs font-semibold text-[#1A172B]">
                                    Weekly Goal
                                  </p>
                                  <p className="mt-1 text-sm leading-relaxed text-[#3F3B54]">
                                    {week.goal}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs font-semibold text-[#1A172B]">
                                    Practical Tasks
                                  </p>
                                  <ul className="mt-2 space-y-2.5">
                                    {weekTasks.map((task, tIdx) => {
                                      const taskId = makeTaskId(
                                        stage.month,
                                        week.week,
                                        tIdx
                                      );
                                      const isDone = completedSet.has(taskId);
                                      return (
                                        <li key={taskId}>
                                          <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
                                            <input
                                              type="checkbox"
                                              checked={isDone}
                                              onChange={() => onToggleTask(taskId)}
                                              className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-[#C4B5FD] accent-[#6D28D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                                            />
                                            <span
                                              className={
                                                isDone
                                                  ? "text-[#7E7996] line-through"
                                                  : "text-[#3F3B54]"
                                              }
                                            >
                                              {task}
                                            </span>
                                          </label>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                </div>

                                {week.deliverable && (
                                  <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF8FF] px-4 py-3 text-xs leading-relaxed text-[#4C1D95]">
                                    <Target className="mt-0.5 h-4 w-4 shrink-0 text-[#6D28D9]" />
                                    <div>
                                      <span className="font-semibold">
                                        Measurable Deliverable:
                                      </span>{" "}
                                      <span>{week.deliverable}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Student Portfolio Project Ideas */}
          {advice.projectIdeas && advice.projectIdeas.length > 0 && (
            <section>
              <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-[#1A172B]">
                <Lightbulb className="h-4 w-4 text-[#6D28D9]" />
                <span>Recommended Portfolio Projects</span>
              </h3>
              <div className="grid gap-4 md:grid-cols-3">
                {advice.projectIdeas.map((project, idx) => (
                  <article
                    key={idx}
                    className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.03)]"
                  >
                    <h4 className="text-sm font-semibold text-[#1A172B]">
                      {project.title}
                    </h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C5775]">
                      {project.description}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
