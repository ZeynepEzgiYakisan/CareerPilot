import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  MinusCircle,
  XCircle,
} from "lucide-react";
import { requestJobMatch } from "../lib/api";
import type { JobMatchResult, NavPage } from "../types/career";

interface JobMatcherViewProps {
  cvFileName: string;
  cvText: string;
  jobDescription: string;
  result: JobMatchResult | null;
  onChangeJobDescription: (text: string) => void;
  onMatchComplete: (result: JobMatchResult) => void;
  onNavigate: (page: NavPage) => void;
}

function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 75 ? "#047857" : clamped >= 50 ? "#6D28D9" : "#B45309";

  return (
    <div className="relative flex h-32 w-32 shrink-0 items-center justify-center">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="#F0ECFA"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-3xl font-semibold text-[#1A172B] tabular-nums">
          {clamped}%
        </span>
        <span className="text-[11px] font-medium text-[#7E7996]">Match</span>
      </div>
    </div>
  );
}

export function JobMatcherView({
  cvFileName,
  cvText,
  jobDescription,
  result,
  onChangeJobDescription,
  onMatchComplete,
  onNavigate,
}: JobMatcherViewProps) {
  const [isMatching, setIsMatching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasCv = cvText.trim().length >= 40;

  const handleMatch = async () => {
    setError(null);
    if (!hasCv) {
      setError("Please upload or paste your CV in CV Analyzer before comparing with a job description.");
      return;
    }
    if (jobDescription.trim().length < 30) {
      setError("Please paste a full job or internship description to run the comparison.");
      return;
    }

    setIsMatching(true);
    try {
      const data = await requestJobMatch(cvText, jobDescription);
      onMatchComplete(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to compare CV and job description.");
    } finally {
      setIsMatching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1A172B] sm:text-3xl">
          Job Matcher
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#5C5775]">
          Paste any real job or internship description to compare its requirements against your CV. You will receive a compatibility score, matching skills, missing skills, and tailoring guidance.
        </p>
      </div>

      {/* Active CV reference strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE6F5] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(76,29,149,0.03)]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EEFF] text-[#6D28D9]">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-[#7E7996]">CV used for comparison</p>
            <p className="text-sm font-medium text-[#1A172B]">
              {hasCv
                ? cvFileName || "Pasted CV text ready"
                : "No CV uploaded or pasted yet"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("cv-analyzer")}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-[#F8F7FC] px-3.5 py-2 text-xs font-medium text-[#5B21B6] transition-colors hover:bg-[#F3EEFF] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
        >
          <span>{hasCv ? "Update CV" : "Go to CV Analyzer"}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </section>

      {/* Job Description input */}
      <section className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.04)] sm:p-6">
        <label
          htmlFor="job-description-input"
          className="block text-sm font-medium text-[#1A172B]"
        >
          Job or internship description
        </label>
        <p className="mt-1 text-xs text-[#7E7996]">
          Paste the responsibilities, required skills, and qualifications from the posting you are applying to.
        </p>
        <textarea
          id="job-description-input"
          rows={9}
          value={jobDescription}
          onChange={(e) => onChangeJobDescription(e.target.value)}
          placeholder="Example: We are looking for a Frontend Developer Intern familiar with React, TypeScript, Tailwind CSS, Git, and REST APIs. Strong communication skills and a portfolio of academic or personal projects are preferred..."
          className="mt-3 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] p-4 text-sm leading-relaxed text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
        />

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
          <span className="text-xs text-[#7E7996] tabular-nums">
            {jobDescription.trim().length > 0
              ? `${jobDescription.trim().split(/\s+/).length} words`
              : "Paste a description to begin"}
          </span>
          <button
            type="button"
            disabled={isMatching || !hasCv || jobDescription.trim().length < 30}
            onClick={() => void handleMatch()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            {isMatching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Comparing CV...</span>
              </>
            ) : (
              <span>Calculate Compatibility</span>
            )}
          </button>
        </div>
      </section>

      {/* Loading skeleton */}
      {isMatching && (
        <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="h-32 w-32 animate-pulse rounded-full bg-[#F3EEFF]" />
            <div className="flex-1 space-y-3">
              <div className="h-5 w-48 animate-pulse rounded bg-[#F3EEFF]" />
              <div className="h-4 w-full animate-pulse rounded bg-[#F8F7FC]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#F8F7FC]" />
            </div>
          </div>
        </section>
      )}

      {/* Results */}
      {!isMatching && result && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <ScoreRing score={result.compatibilityScore} />
              <div className="flex-1">
                <p className="text-xs font-medium text-[#6D28D9]">
                  {result.fitLabel}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[#1A172B]">
                  {result.roleTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5775]">
                  {result.scoreSummary}
                </p>
                <p className="mt-3 border-t border-[#F2EFFA] pt-3 text-sm leading-relaxed text-[#3F3B54]">
                  {result.explanation}
                </p>
              </div>
            </div>
          </section>

          {/* Transparent Weighted Score Breakdown */}
          {Array.isArray(result.scoreBreakdown) && result.scoreBreakdown.length > 0 && (
            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-[#1A172B]">
                  Score Breakdown
                </h3>
                <span className="text-xs font-semibold text-[#5B21B6] tabular-nums">
                  Total: {result.compatibilityScore} / 100 pts
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#7E7996]">
                {result.scoreFormula}
              </p>

              <div className="mt-5 space-y-5">
                {result.scoreBreakdown.map((cat) => {
                  const barColor = !cat.applicable
                    ? "bg-[#E5E2EE]"
                    : cat.score >= 75
                      ? "bg-[#047857]"
                      : cat.score >= 50
                        ? "bg-[#6D28D9]"
                        : "bg-[#B45309]";

                  return (
                    <div
                      key={cat.key}
                      className="border-b border-[#F4F1FA] pb-5 last:border-0 last:pb-0"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-semibold text-[#1A172B]">
                            {cat.label}
                          </span>
                          <span className="text-xs text-[#7E7996] tabular-nums">
                            {cat.applicable
                              ? cat.appliedWeight !== cat.baseWeight
                                ? `${cat.appliedWeight}% weight (base ${cat.baseWeight}%)`
                                : `${cat.baseWeight}% weight`
                              : `Base ${cat.baseWeight}% · Not listed in job description`}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-[#1A172B] tabular-nums">
                          {cat.applicable
                            ? `${cat.score}% · ${cat.weightedPoints.toFixed(1)} / ${cat.appliedWeight.toFixed(1)} pts`
                            : "—"}
                        </span>
                      </div>

                      <div
                        className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F2EFFA]"
                        role="progressbar"
                        aria-label={`${cat.label} score`}
                        aria-valuenow={cat.applicable ? cat.score : 0}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{
                            width: `${cat.applicable ? Math.max(0, Math.min(100, cat.score)) : 0}%`,
                            transition: "width 450ms cubic-bezier(0.16, 1, 0.3, 1)",
                          }}
                        />
                      </div>

                      {cat.applicable && cat.items.length > 0 && (
                        <>
                          <p className="mt-2 text-xs text-[#7E7996] tabular-nums">
                            {cat.matchCount} match · {cat.partialCount} partial ·{" "}
                            {cat.missingCount} missing · {cat.notSpecifiedCount} not specified in CV
                          </p>
                          <ul className="mt-3 space-y-2">
                            {cat.items.map((entry, idx) => {
                              const statusLabel =
                                entry.status === "match"
                                  ? "Match"
                                  : entry.status === "partial"
                                    ? "Partial"
                                    : entry.status === "missing"
                                      ? "Missing"
                                      : "Not specified in CV";

                              const statusStyle =
                                entry.status === "match"
                                  ? "text-[#047857]"
                                  : entry.status === "partial"
                                    ? "text-[#B45309]"
                                    : "text-[#BE123C]";

                              return (
                                <li
                                  key={idx}
                                  className="flex flex-col gap-0.5 text-xs leading-relaxed sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                                >
                                  <div className="min-w-0">
                                    <span className="font-medium text-[#1A172B]">
                                      {entry.item}
                                    </span>
                                    <span className="mx-1.5 text-[#D1CBE3]" aria-hidden="true">
                                      —
                                    </span>
                                    <span className="text-[#5C5775]">
                                      {entry.status === "not_specified"
                                        ? "Not specified in CV"
                                        : entry.evidence}
                                    </span>
                                  </div>
                                  <span className={`shrink-0 font-medium whitespace-nowrap ${statusStyle}`}>
                                    {statusLabel}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Skill breakdown grid */}
          <div className="grid gap-6 md:grid-cols-3">
            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.03)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1A172B]">
                <CheckCircle2 className="h-4 w-4 text-[#047857]" />
                <span>Matching Skills ({result.matchingSkills.length})</span>
              </div>
              <ul className="mt-3 space-y-2 text-sm text-[#3F3B54]">
                {result.matchingSkills.length > 0 ? (
                  result.matchingSkills.map((skill, idx) => (
                    <li key={idx} className="border-b border-[#F6F4FB] pb-2 last:border-0 last:pb-0">
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="text-[#7E7996]">No direct matches explicitly found in CV.</li>
                )}
              </ul>
            </section>

            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.03)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1A172B]">
                <MinusCircle className="h-4 w-4 text-[#B45309]" />
                <span>Partial Matches ({result.partialMatches.length})</span>
              </div>
              <ul className="mt-3 space-y-2 text-sm text-[#3F3B54]">
                {result.partialMatches.length > 0 ? (
                  result.partialMatches.map((skill, idx) => (
                    <li key={idx} className="border-b border-[#F6F4FB] pb-2 last:border-0 last:pb-0">
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="text-[#7E7996]">No partial matches identified.</li>
                )}
              </ul>
            </section>

            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.03)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1A172B]">
                <XCircle className="h-4 w-4 text-[#BE123C]" />
                <span>Missing Skills ({result.missingSkills.length})</span>
              </div>
              <ul className="mt-3 space-y-2 text-sm text-[#3F3B54]">
                {result.missingSkills.length > 0 ? (
                  result.missingSkills.map((skill, idx) => (
                    <li key={idx} className="border-b border-[#F6F4FB] pb-2 last:border-0 last:pb-0">
                      {skill}
                    </li>
                  ))
                ) : (
                  <li className="text-[#047857]">All listed requirements are explicitly covered in your CV.</li>
                )}
              </ul>
            </section>
          </div>

          {/* Recommendations */}
          <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
            <h3 className="text-base font-semibold text-[#1A172B]">
              How to Tailor Your Application
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#5C5775]">
              {result.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-0.5 text-xs font-semibold text-[#6D28D9] tabular-nums">
                    {idx + 1}.
                  </span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
