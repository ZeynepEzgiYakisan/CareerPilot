import type { ChangeEvent, DragEvent } from "react";
import { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { extractCvPdf, requestCvAnalysis } from "../lib/api";
import type { CvAnalysisResult, NavPage } from "../types/career";

interface CvAnalyzerViewProps {
  cvFileName: string;
  cvText: string;
  analysis: CvAnalysisResult | null;
  onChangeFileName: (name: string) => void;
  onChangeText: (text: string) => void;
  onAnalysisComplete: (result: CvAnalysisResult) => void;
  onResetCv: () => void;
  onNavigate: (page: NavPage) => void;
}

const PRIORITY_STYLES: Record<"High" | "Medium" | "Low", string> = {
  High: "text-[#9F1239] bg-[#FFF1F2]",
  Medium: "text-[#92400E] bg-[#FFFBEB]",
  Low: "text-[#5B21B6] bg-[#F3EEFF]",
};

export function CvAnalyzerView({
  cvFileName,
  cvText,
  analysis,
  onChangeFileName,
  onChangeText,
  onAnalysisComplete,
  onResetCv,
  onNavigate,
}: CvAnalyzerViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    setStatusNote(null);
    setIsExtracting(true);
    try {
      const extracted = await extractCvPdf(file);
      onChangeFileName(extracted.fileName);
      onChangeText(extracted.text);
      setStatusNote(`Extracted text from ${extracted.fileName}. You can review or edit it below before analyzing.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract PDF text.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleAnalyze = async () => {
    setError(null);
    setStatusNote(null);
    if (cvText.trim().length < 40) {
      setError("Please upload a PDF CV or paste at least a short section of your CV text before analyzing.");
      return;
    }
    setIsAnalyzing(true);
    try {
      const result = await requestCvAnalysis(cvText);
      onAnalysisComplete(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze your CV.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page intro */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1A172B] sm:text-3xl">
            CV Analyzer
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#5C5775]">
            Upload your resume in PDF format to extract its text, or paste it directly. CareerPilot identifies technical and soft skills, evaluates strengths and weaknesses, and suggests prioritized edits.
          </p>
        </div>
        {(cvText || analysis) && (
          <button
            type="button"
            onClick={() => {
              onResetCv();
              setError(null);
              setStatusNote(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAE6F5] bg-white px-3.5 py-2 text-xs font-medium text-[#5C5775] transition-colors hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#9F1239] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear CV</span>
          </button>
        )}
      </div>

      {/* Input workspace */}
      <section className="rounded-2xl border border-[#EAE6F5] bg-white p-5 shadow-[0_1px_3px_rgba(76,29,149,0.04)] sm:p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-8 text-center transition-colors duration-150 ${
            isDragging
              ? "border-[#6D28D9] bg-[#F3EEFF]/60"
              : "border-[#C4B5FD] bg-[#FAF9FE] hover:bg-[#F3EEFF]/40"
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3EEFF] text-[#6D28D9]">
            {isExtracting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <Upload className="h-6 w-6" />
            )}
          </div>
          <p className="mt-3 text-sm font-medium text-[#1A172B]">
            {isExtracting
              ? "Extracting text from your PDF..."
              : cvFileName
                ? `Uploaded: ${cvFileName}`
                : "Drop your PDF CV here, or browse from your device"}
          </p>
          <p className="mt-1 text-xs text-[#7E7996]">
            PDF files up to 7 MB · Processed securely without saving to any database
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileInput}
            className="hidden"
          />
          <button
            type="button"
            disabled={isExtracting}
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-white px-4 py-2 text-xs font-medium text-[#5B21B6] transition-colors hover:bg-[#F3EEFF] disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{cvFileName ? "Replace PDF" : "Choose PDF file"}</span>
          </button>
        </div>

        {statusNote && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#ECFDF5] px-4 py-3 text-xs text-[#065F46]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusNote}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="cv-text-area" className="text-sm font-medium text-[#1A172B]">
              Extracted or pasted CV text
            </label>
            <span className="text-xs text-[#7E7996] tabular-nums">
              {cvText.trim().length > 0 ? `${cvText.trim().split(/\s+/).length} words` : "Empty"}
            </span>
          </div>
          <textarea
            id="cv-text-area"
            rows={8}
            value={cvText}
            onChange={(e) => onChangeText(e.target.value)}
            placeholder="Your extracted PDF text will appear here. You can also paste your CV text directly to analyze it."
            className="mt-2 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAFF] p-4 text-sm leading-relaxed text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20"
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#7E7996]">
            Tip: Your loaded CV stays ready for the Job Matcher, Career Advisor, and AI Assistant.
          </p>
          <button
            type="button"
            disabled={isExtracting || isAnalyzing || cvText.trim().length < 40}
            onClick={() => void handleAnalyze()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analyzing CV...</span>
              </>
            ) : (
              <span>Analyze CV</span>
            )}
          </button>
        </div>
      </section>

      {/* Loading skeleton */}
      {isAnalyzing && (
        <section className="space-y-4 rounded-2xl border border-[#EAE6F5] bg-white p-6">
          <div className="h-5 w-48 animate-pulse rounded bg-[#F3EEFF]" />
          <div className="h-4 w-full animate-pulse rounded bg-[#F8F7FC]" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-[#F8F7FC]" />
          <div className="grid gap-4 pt-2 sm:grid-cols-2">
            <div className="h-28 animate-pulse rounded-xl bg-[#F8F7FC]" />
            <div className="h-28 animate-pulse rounded-xl bg-[#F8F7FC]" />
          </div>
        </section>
      )}

      {/* Analysis Results */}
      {!isAnalyzing && analysis && (
        <div className="space-y-6">
          {/* Summary */}
          <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#6D28D9]">
                  {analysis.candidateName}
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[#1A172B]">
                  {analysis.headline}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("job-matcher")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD6FE] bg-[#F8F7FC] px-4 py-2 text-xs font-medium text-[#5B21B6] transition-colors hover:bg-[#F3EEFF] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
              >
                <span>Match against a job</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#5C5775]">
              {analysis.summary}
            </p>

            {/* Skills split */}
            <div className="mt-6 grid gap-6 border-t border-[#F2EFFA] pt-6 md:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold text-[#1A172B]">
                  Technical Skills
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5775]">
                  {analysis.technicalSkills.length > 0
                    ? analysis.technicalSkills.join(" · ")
                    : "No explicit technical skills detected yet."}
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#1A172B]">
                  Soft Skills
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C5775]">
                  {analysis.softSkills.length > 0
                    ? analysis.softSkills.join(" · ")
                    : "Consider highlighting teamwork, communication, or problem-solving examples."}
                </p>
              </div>
            </div>
          </section>

          {/* Strengths & Weaknesses */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
              <h3 className="text-base font-semibold text-[#1A172B]">Strengths</h3>
              <ul className="mt-4 space-y-3">
                {analysis.strengths.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-[#3F3B54]"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
              <h3 className="text-base font-semibold text-[#1A172B]">
                Weaknesses to Address
              </h3>
              <ul className="mt-4 space-y-3">
                {analysis.weaknesses.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm leading-relaxed text-[#3F3B54]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Actionable suggestions */}
          <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
            <h3 className="text-base font-semibold text-[#1A172B]">
              Actionable Improvement Suggestions
            </h3>
            <div className="mt-4 divide-y divide-[#F2EFFA]">
              {analysis.suggestions.map((suggestion, idx) => (
                <div key={idx} className="flex flex-col gap-2 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-start sm:justify-between">
                  <div className="max-w-3xl">
                    <h4 className="text-sm font-semibold text-[#1A172B]">
                      {idx + 1}. {suggestion.title}
                    </h4>
                    <p className="mt-1 text-sm leading-relaxed text-[#5C5775]">
                      {suggestion.detail}
                    </p>
                  </div>
                  <span
                    className={`w-fit shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${
                      PRIORITY_STYLES[suggestion.priority] ?? PRIORITY_STYLES.Medium
                    }`}
                  >
                    {suggestion.priority} priority
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Experience highlights */}
          {analysis.experienceHighlights.length > 0 && (
            <section className="rounded-2xl border border-[#EAE6F5] bg-white p-6 shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
              <h3 className="text-base font-semibold text-[#1A172B]">
                Standout Highlights Found
              </h3>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#5C5775]">
                {analysis.experienceHighlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8B5CF6]" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
