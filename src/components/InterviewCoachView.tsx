import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
} from "lucide-react";
import {
  requestInterviewFeedback,
  requestInterviewQuestions,
  requestInterviewSummary,
} from "../lib/api";
import type {
  InterviewCriterionFeedback,
  InterviewFeedbackResult,
  InterviewMode,
  InterviewQuestion,
  InterviewQuestionsResult,
  InterviewSummaryResult,
} from "../types/career";

interface InterviewCoachViewProps {
  position: string;
  level: string;
  focus: string;
  cvText: string;
  mode: InterviewMode;
  mockIndex: number;
  questionsResult: InterviewQuestionsResult | null;
  answers: Record<string, string>;
  feedbackMap: Record<string, InterviewFeedbackResult>;
  summary: InterviewSummaryResult | null;
  onChangePosition: (val: string) => void;
  onChangeLevel: (val: string) => void;
  onChangeFocus: (val: string) => void;
  onChangeMode: (mode: InterviewMode) => void;
  onChangeMockIndex: (idx: number) => void;
  onQuestionsComplete: (result: InterviewQuestionsResult) => void;
  onChangeAnswer: (questionId: string, text: string) => void;
  onFeedbackComplete: (questionId: string, feedback: InterviewFeedbackResult) => void;
  onSummaryComplete: (summary: InterviewSummaryResult | null) => void;
  onRestartMock: () => void;
}

const PRESET_POSITIONS = [
  "Frontend Developer Intern",
  "Backend Developer Intern",
  "Full-Stack Software Engineer Intern",
  "Data Analyst Intern",
  "Machine Learning Intern",
  "UX / Product Design Intern",
  "Product Management Intern",
  "Marketing & Growth Intern",
  "Business Analyst Intern",
  "Cybersecurity Analyst Intern",
];

const LEVELS = [
  "Internship / Entry-Level",
  "Graduate / Junior Role",
  "Co-op Student",
];

const FOCUS_OPTIONS = [
  "Balanced (Behavioral & Technical)",
  "Mostly Behavioral",
  "Mostly Technical",
];

const RATING_STYLES: Record<InterviewCriterionFeedback["rating"], string> = {
  Strong: "text-[#047857]",
  Adequate: "text-[#6D28D9]",
  "Needs Work": "text-[#B45309]",
};

function formatDisplayScore(score: number): string {
  // Handle legacy cached 0-100 scores gracefully without crashing
  if (score > 10) {
    return `${score}/100`;
  }
  return `${score}/10`;
}

function FeedbackCard({ feedback }: { feedback: InterviewFeedbackResult }) {
  const criteriaRows: Array<{ label: string; data: InterviewCriterionFeedback }> =
    feedback.criteria
      ? [
          { label: "Technical Accuracy", data: feedback.criteria.technicalAccuracy },
          { label: "Structure", data: feedback.criteria.structure },
          { label: "Clarity", data: feedback.criteria.clarity },
          { label: "Relevance", data: feedback.criteria.relevance },
        ]
      : [];

  return (
    <div className="mt-5 space-y-5 border-t border-[#F2EFFA] pt-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-[#1A172B]">
            {feedback.verdict}
          </span>
          <span className="text-[#D1CBE3]" aria-hidden="true">
            ·
          </span>
          <span className="text-base font-semibold text-[#6D28D9] tabular-nums">
            {formatDisplayScore(feedback.score)}
          </span>
        </div>
      </div>

      {feedback.scoreExplanation && (
        <p className="text-sm leading-relaxed text-[#3F3B54]">
          {feedback.scoreExplanation}
        </p>
      )}

      {feedback.overallFeedback && (
        <p className="text-sm leading-relaxed text-[#5C5775]">
          {feedback.overallFeedback}
        </p>
      )}

      {feedback.needsRealExample && feedback.realExamplePrompt && (
        <div className="rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] px-4 py-3 text-sm text-[#4C1D95]">
          <p className="text-xs font-semibold">Real example requested</p>
          <p className="mt-1 leading-relaxed">{feedback.realExamplePrompt}</p>
        </div>
      )}

      {/* 4-Dimension Rubric */}
      {criteriaRows.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {criteriaRows.map((row) => (
            <div
              key={row.label}
              className="rounded-xl bg-[#FBFAFF] px-4 py-3"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1A172B]">{row.label}</span>
                <span className={`font-medium ${RATING_STYLES[row.data.rating]}`}>
                  {row.data.rating}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#5C5775]">
                {row.data.comment}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h4 className="text-xs font-semibold text-[#1A172B]">What went well</h4>
          <ul className="mt-2 space-y-1.5 text-sm text-[#3F3B54]">
            {feedback.strengths.map((s, sIdx) => (
              <li key={sIdx} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-[#1A172B]">
            Specific improvements
          </h4>
          <ul className="mt-2 space-y-1.5 text-sm text-[#3F3B54]">
            {feedback.improvements.map((imp, iIdx) => (
              <li key={iIdx} className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                <span>{imp}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-xl bg-[#FAF9FE] p-4">
        <h4 className="text-xs font-semibold text-[#4C1D95]">
          Example stronger answer (grounded in your input)
        </h4>
        <p className="mt-1.5 text-sm leading-relaxed text-[#3F3B54]">
          {feedback.sampleImprovedAnswer}
        </p>
      </div>
    </div>
  );
}

export function InterviewCoachView({
  position,
  level,
  focus,
  cvText,
  mode,
  mockIndex,
  questionsResult,
  answers,
  feedbackMap,
  summary,
  onChangePosition,
  onChangeLevel,
  onChangeFocus,
  onChangeMode,
  onChangeMockIndex,
  onQuestionsComplete,
  onChangeAnswer,
  onFeedbackComplete,
  onSummaryComplete,
  onRestartMock,
}: InterviewCoachViewProps) {
  const [customMode, setCustomMode] = useState(
    position !== "" && !PRESET_POSITIONS.includes(position)
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [questionErrors, setQuestionErrors] = useState<Record<string, string>>({});

  const hasCv = cvText.trim().length >= 40;
  const questions = questionsResult?.questions ?? [];
  const totalQuestions = questions.length;
  const safeMockIndex = Math.min(Math.max(0, mockIndex), Math.max(0, totalQuestions - 1));
  const currentMockQuestion: InterviewQuestion | undefined = questions[safeMockIndex];
  const currentMockFeedback = currentMockQuestion
    ? feedbackMap[currentMockQuestion.id]
    : undefined;

  const evaluatedCount = questions.filter((q) => Boolean(feedbackMap[q.id])).length;

  const handleGenerate = async () => {
    setError(null);
    setSummaryError(null);
    if (position.trim().length < 2) {
      setError("Please select or type a target job position.");
      return;
    }

    setIsGenerating(true);
    try {
      const data = await requestInterviewQuestions({
        position,
        level,
        focusArea: focus,
        cvText: hasCv ? cvText : undefined,
      });
      onQuestionsComplete(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate interview questions.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleEvaluateAnswer = async (questionId: string, questionText: string) => {
    const answerText = (answers[questionId] ?? "").trim();
    if (answerText.length < 15) {
      setQuestionErrors((prev) => ({
        ...prev,
        [questionId]: "Please write at least a couple of sentences before requesting feedback.",
      }));
      return;
    }

    setQuestionErrors((prev) => {
      const copy = { ...prev };
      delete copy[questionId];
      return copy;
    });
    setEvaluatingId(questionId);

    try {
      const feedback = await requestInterviewFeedback({
        position: questionsResult?.position || position,
        question: questionText,
        answer: answerText,
      });
      onFeedbackComplete(questionId, feedback);
    } catch (err) {
      setQuestionErrors((prev) => ({
        ...prev,
        [questionId]:
          err instanceof Error ? err.message : "Failed to evaluate your answer.",
      }));
    } finally {
      setEvaluatingId(null);
    }
  };

  const handleGenerateSummary = async () => {
    if (!questionsResult) return;
    setSummaryError(null);

    const evaluatedItems = questionsResult.questions
      .filter((q) => Boolean(feedbackMap[q.id]) && (answers[q.id] ?? "").trim().length > 0)
      .map((q) => {
        const fb = feedbackMap[q.id];
        const normalizedScore = fb.score > 10 ? Math.max(1, Math.round(fb.score / 10)) : fb.score;
        return {
          question: q.question,
          category: q.category,
          answer: (answers[q.id] ?? "").trim(),
          score: normalizedScore,
          overallFeedback: fb.overallFeedback || fb.scoreExplanation || "",
        };
      });

    if (evaluatedItems.length === 0) {
      setSummaryError("Evaluate at least one answer before viewing the summary.");
      return;
    }

    setIsSummarizing(true);
    try {
      const result = await requestInterviewSummary({
        position: questionsResult.position,
        totalQuestions: questionsResult.questions.length,
        items: evaluatedItems,
      });
      onSummaryComplete(result);
    } catch (err) {
      setSummaryError(
        err instanceof Error ? err.message : "Failed to generate the interview summary."
      );
    } finally {
      setIsSummarizing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1A172B] sm:text-3xl">
            Interview Coach
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#5C5775]">
            Prepare in Practice Mode with all five questions at once, or step through one question at a time in Mock Interview Mode with scored feedback and a final performance summary.
          </p>
        </div>

        {/* Segmented Mode Switch */}
        <div
          role="tablist"
          aria-label="Interview mode"
          className="flex items-center gap-1 rounded-xl border border-[#EAE6F5] bg-white p-1 shadow-[0_1px_2px_rgba(76,29,149,0.03)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "practice"}
            onClick={() => onChangeMode("practice")}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40 ${
              mode === "practice"
                ? "bg-[#F3EEFF] text-[#5B21B6]"
                : "text-[#5C5775] hover:text-[#1A172B]"
            }`}
          >
            Practice Mode
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "mock"}
            onClick={() => onChangeMode("mock")}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40 ${
              mode === "mock"
                ? "bg-[#F3EEFF] text-[#5B21B6]"
                : "text-[#5C5775] hover:text-[#1A172B]"
            }`}
          >
            Mock Interview Mode
          </button>
        </div>
      </div>

      {/* Controls card */}
      <section className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.04)] sm:p-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="interview-position"
                className="text-sm font-medium text-[#1A172B]"
              >
                Target position
              </label>
              <button
                type="button"
                onClick={() => setCustomMode((prev) => !prev)}
                className="text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6] whitespace-nowrap"
              >
                {customMode ? "Choose preset" : "Custom role"}
              </button>
            </div>
            {customMode ? (
              <input
                id="interview-position"
                type="text"
                value={position}
                onChange={(e) => onChangePosition(e.target.value)}
                placeholder="e.g., Embedded Systems Intern"
                className="mt-2 h-11 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] px-4 text-sm text-[#1A172B] placeholder:text-[#7E7996] focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
              />
            ) : (
              <select
                id="interview-position"
                value={PRESET_POSITIONS.includes(position) ? position : PRESET_POSITIONS[0]}
                onChange={(e) => onChangePosition(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] px-4 text-sm text-[#1A172B] focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
              >
                {PRESET_POSITIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="interview-level"
              className="block text-sm font-medium text-[#1A172B]"
            >
              Experience level
            </label>
            <select
              id="interview-level"
              value={level}
              onChange={(e) => onChangeLevel(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] px-4 text-sm text-[#1A172B] focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
            >
              {LEVELS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="interview-focus"
              className="block text-sm font-medium text-[#1A172B]"
            >
              Question focus
            </label>
            <select
              id="interview-focus"
              value={focus}
              onChange={(e) => onChangeFocus(e.target.value)}
              className="mt-2 h-11 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] px-4 text-sm text-[#1A172B] focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
            >
              {FOCUS_OPTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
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

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#7E7996]">
            {hasCv
              ? "Loaded CV will be used to tailor relevant questions without inventing details."
              : "Tip: Upload a CV first if you want questions tailored to your real projects."}
          </p>
          <button
            type="button"
            disabled={isGenerating || position.trim().length < 2}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating questions...</span>
              </>
            ) : (
              <span>
                {mode === "mock" ? "Start New Mock Interview" : "Generate Questions"}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Loading skeleton */}
      {isGenerating && (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl border border-[#EAE6F5] bg-white p-6" />
        </div>
      )}

      {/* Session header */}
      {!isGenerating && questionsResult && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-semibold text-[#1A172B]">
                {questionsResult.position}
              </h2>
              <p className="mt-0.5 text-sm text-[#5C5775]">
                {questionsResult.overview}
              </p>
            </div>
            <span className="text-xs text-[#7E7996] tabular-nums">
              {questionsResult.level} · {evaluatedCount}/{totalQuestions} evaluated
            </span>
          </div>

          {/* PRACTICE MODE: all 5 questions visible */}
          {mode === "practice" && (
            <div className="space-y-5">
              {questions.map((q, idx) => {
                const answerValue = answers[q.id] ?? "";
                const feedback = feedbackMap[q.id];
                const isEvaluating = evaluatingId === q.id;
                const qError = questionErrors[q.id];

                return (
                  <article
                    key={q.id}
                    className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.04)] sm:p-6"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#7E7996]">
                      <span className="font-semibold text-[#6D28D9] tabular-nums">
                        Question {idx + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{q.category}</span>
                    </div>

                    <h3 className="mt-2 text-base font-semibold leading-snug text-[#1A172B]">
                      {q.question}
                    </h3>

                    <div className="mt-3 grid gap-2 text-xs leading-relaxed text-[#5C5775] sm:grid-cols-2">
                      <p>
                        <span className="font-medium text-[#1A172B]">What they look for:</span>{" "}
                        {q.whatInterviewersLookFor}
                      </p>
                      <p>
                        <span className="font-medium text-[#1A172B]">Coach tip:</span>{" "}
                        {q.tip}
                      </p>
                    </div>

                    <div className="mt-4">
                      <label htmlFor={`answer-${q.id}`} className="sr-only">
                        Your answer for question {idx + 1}
                      </label>
                      <textarea
                        id={`answer-${q.id}`}
                        rows={4}
                        value={answerValue}
                        onChange={(e) => onChangeAnswer(q.id, e.target.value)}
                        placeholder="Type your interview answer using your real experiences and projects..."
                        className="w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] p-3.5 text-sm leading-relaxed text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
                      />

                      {qError && (
                        <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-[#9F123C]">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{qError}</span>
                        </p>
                      )}

                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          disabled={isEvaluating || answerValue.trim().length < 15}
                          onClick={() => void handleEvaluateAnswer(q.id, q.question)}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#F3EEFF] px-4 py-2 text-xs font-medium text-[#5B21B6] transition-colors hover:bg-[#EDE9FE] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                        >
                          {isEvaluating ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Evaluating...</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span>{feedback ? "Re-evaluate Answer" : "Get AI Feedback"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {feedback && <FeedbackCard feedback={feedback} />}
                  </article>
                );
              })}

              {evaluatedCount >= 2 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE6F5] bg-white px-5 py-4">
                  <p className="text-sm text-[#5C5775]">
                    {evaluatedCount} of {totalQuestions} questions evaluated. Ready for an overall summary?
                  </p>
                  <button
                    type="button"
                    disabled={isSummarizing}
                    onClick={() => void handleGenerateSummary()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-50 whitespace-nowrap"
                  >
                    {isSummarizing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Summarizing...</span>
                      </>
                    ) : (
                      <span>{summary ? "Refresh Summary" : "View Performance Summary"}</span>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MOCK INTERVIEW MODE: one question at a time */}
          {mode === "mock" && currentMockQuestion && !summary && (
            <div className="space-y-4">
              {/* Progress strip */}
              <div className="rounded-2xl border border-[#EAE6F5] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(76,29,149,0.03)]">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-[#1A172B] tabular-nums">
                    Question {safeMockIndex + 1} of {totalQuestions}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-[#7E7996] tabular-nums">
                      {evaluatedCount} evaluated
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSummaryError(null);
                        onRestartMock();
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[#5C5775] hover:text-[#5B21B6] whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restart</span>
                    </button>
                  </div>
                </div>
                <div
                  className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#F2EFFA]"
                  role="progressbar"
                  aria-label="Mock interview progress"
                  aria-valuenow={Math.round(((safeMockIndex + (currentMockFeedback ? 1 : 0)) / totalQuestions) * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-[#6D28D9]"
                    style={{
                      width: `${Math.round(((safeMockIndex + (currentMockFeedback ? 1 : 0)) / totalQuestions) * 100)}%`,
                      transition: "width 350ms cubic-bezier(0.16, 1, 0.3, 1)",
                    }}
                  />
                </div>
              </div>

              {/* Active single question */}
              <article className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#7E7996]">
                  <span className="font-semibold text-[#6D28D9]">
                    Interviewer asks
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{currentMockQuestion.category}</span>
                </div>

                <h3 className="mt-2.5 text-lg font-semibold leading-snug text-[#1A172B]">
                  {currentMockQuestion.question}
                </h3>

                <p className="mt-2 text-xs leading-relaxed text-[#7E7996]">
                  Coach tip: {currentMockQuestion.tip}
                </p>

                <div className="mt-5">
                  <label htmlFor="mock-answer-input" className="block text-sm font-medium text-[#1A172B]">
                    Your answer
                  </label>
                  <textarea
                    id="mock-answer-input"
                    rows={5}
                    value={answers[currentMockQuestion.id] ?? ""}
                    onChange={(e) => onChangeAnswer(currentMockQuestion.id, e.target.value)}
                    placeholder="Respond in your own words using real coursework, projects, or experiences..."
                    className="mt-2 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] p-4 text-sm leading-relaxed text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
                  />

                  {questionErrors[currentMockQuestion.id] && (
                    <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-[#9F123C]">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{questionErrors[currentMockQuestion.id]}</span>
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#7E7996]">
                      {currentMockFeedback
                        ? "You can revise your answer and re-evaluate, or proceed."
                        : "Submit your answer to receive feedback before moving on."}
                    </span>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={
                          evaluatingId === currentMockQuestion.id ||
                          (answers[currentMockQuestion.id] ?? "").trim().length < 15
                        }
                        onClick={() =>
                          void handleEvaluateAnswer(
                            currentMockQuestion.id,
                            currentMockQuestion.question
                          )
                        }
                        className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40 ${
                          currentMockFeedback
                            ? "border border-[#DDD6FE] bg-[#F3EEFF] text-[#5B21B6] hover:bg-[#EDE9FE]"
                            : "bg-[#6D28D9] text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] hover:bg-[#5B21B6]"
                        }`}
                      >
                        {evaluatingId === currentMockQuestion.id ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Evaluating...</span>
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4" />
                            <span>
                              {currentMockFeedback ? "Re-evaluate Answer" : "Submit Answer"}
                            </span>
                          </>
                        )}
                      </button>

                      {/* Only reveal Next / Summary button AFTER feedback is displayed */}
                      {currentMockFeedback && safeMockIndex < totalQuestions - 1 && (
                        <button
                          type="button"
                          onClick={() => onChangeMockIndex(safeMockIndex + 1)}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors hover:bg-[#5B21B6] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                        >
                          <span>Next Question</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}

                      {currentMockFeedback && safeMockIndex === totalQuestions - 1 && (
                        <button
                          type="button"
                          disabled={isSummarizing}
                          onClick={() => void handleGenerateSummary()}
                          className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors hover:bg-[#5B21B6] disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                        >
                          {isSummarizing ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Creating summary...</span>
                            </>
                          ) : (
                            <>
                              <span>View Final Summary</span>
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {currentMockFeedback && <FeedbackCard feedback={currentMockFeedback} />}
              </article>

              {summaryError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{summaryError}</span>
                </div>
              )}
            </div>
          )}

          {/* Overall Interview Performance Summary */}
          {summary && (
            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)] space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#6D28D9]">
                    Overall Interview Performance Summary
                  </p>
                  <h3 className="mt-1 text-2xl font-semibold text-[#1A172B]">
                    {summary.performanceLabel}
                  </h3>
                  <p className="mt-1 text-xs text-[#7E7996] tabular-nums">
                    {summary.answeredCount} of {summary.totalQuestions} questions evaluated
                  </p>
                </div>

                <div className="rounded-xl bg-[#FAF8FF] px-5 py-3 text-center">
                  <p className="text-[11px] font-medium text-[#7E7996]">Average Score</p>
                  <p className="mt-0.5 text-3xl font-semibold text-[#5B21B6] tabular-nums">
                    {summary.averageScore}
                    <span className="text-base font-medium text-[#7E7996]">/10</span>
                  </p>
                </div>
              </div>

              <p className="max-w-3xl text-sm leading-relaxed text-[#3F3B54]">
                {summary.summary}
              </p>

              {/* Key Strengths */}
              {summary.keyStrengths.length > 0 && (
                <div className="border-t border-[#F2EFFA] pt-5">
                  <h4 className="text-sm font-semibold text-[#1A172B]">
                    Key Strengths Shown
                  </h4>
                  <ul className="mt-3 space-y-2 text-sm text-[#3F3B54]">
                    {summary.keyStrengths.map((strength, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
                        <span>{strength}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Exactly 3 Improvement Priorities */}
              <div className="border-t border-[#F2EFFA] pt-5">
                <h4 className="text-sm font-semibold text-[#1A172B]">
                  Three Improvement Priorities
                </h4>
                <div className="mt-3 grid gap-4 md:grid-cols-3">
                  {summary.improvementPriorities.slice(0, 3).map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#FBFAFF] p-4"
                    >
                      <span className="text-xs font-semibold text-[#6D28D9] tabular-nums">
                        Priority {idx + 1}
                      </span>
                      <h5 className="mt-1 text-sm font-semibold text-[#1A172B]">
                        {item.title}
                      </h5>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C5775]">
                        {item.action}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 border-t border-[#F2EFFA] pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setSummaryError(null);
                    onRestartMock();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#5B21B6] whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restart Mock Interview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSummaryComplete(null);
                    onChangeMode("practice");
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#F8F7FC] px-4 py-2.5 text-sm font-medium text-[#5B21B6] transition-colors hover:bg-[#F3EEFF] whitespace-nowrap"
                >
                  <span>Review All Answers</span>
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
