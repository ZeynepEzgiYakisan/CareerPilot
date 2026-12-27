import { useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Compass,
  FileText,
  MessageSquareText,
} from "lucide-react";
import { AssistantPanel } from "./AssistantPanel";
import type {
  AgentMessage,
  AgentToolExecution,
  CvAnalysisResult,
  JobMatchResult,
  NavPage,
} from "../types/career";

const HERO_IMAGE_PATH = "/src/assets/images/careerpilot_hero_visual_1798404449516.jpg";

interface DashboardViewProps {
  cvText: string;
  cvAnalysis: CvAnalysisResult | null;
  jobDescription: string;
  jobMatch: JobMatchResult | null;
  hasAdvice: boolean;
  hasQuestions: boolean;
  agentMessages: AgentMessage[];
  onNavigate: (page: NavPage) => void;
  onAppendMessages: (...msgs: AgentMessage[]) => void;
  onClearMessages: () => void;
  onToolResult: (tool: AgentToolExecution) => void;
}

export function DashboardView({
  cvText,
  cvAnalysis,
  jobDescription,
  jobMatch,
  hasAdvice,
  hasQuestions,
  agentMessages,
  onNavigate,
  onAppendMessages,
  onClearMessages,
  onToolResult,
}: DashboardViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const hasCv = cvText.trim().length >= 40;

  const featureCards: Array<{
    id: NavPage;
    title: string;
    description: string;
    meta: string;
    actionLabel: string;
    icon: typeof FileText;
  }> = [
    {
      id: "cv-analyzer",
      title: "CV Analyzer",
      description:
        "Upload your PDF resume to extract text, uncover key skills, and get prioritized improvement advice.",
      meta: cvAnalysis
        ? `${cvAnalysis.technicalSkills.length} skills analyzed`
        : hasCv
          ? "CV loaded · Ready to analyze"
          : "PDF upload or text paste",
      actionLabel: "Analyze CV",
      icon: FileText,
    },
    {
      id: "job-matcher",
      title: "Job Matcher",
      description:
        "Paste an internship or job description to compare it against your CV and review missing skills.",
      meta: jobMatch
        ? `${jobMatch.compatibilityScore}% compatibility`
        : "Skill gap breakdown",
      actionLabel: "Compare role",
      icon: BriefcaseBusiness,
    },
    {
      id: "career-advisor",
      title: "Career Advisor",
      description:
        "Share your career goals to receive tailored pathways, priority skills, and practical project ideas.",
      meta: hasAdvice ? "Roadmap generated" : "Personalized guidance",
      actionLabel: "Explore paths",
      icon: Compass,
    },
    {
      id: "interview-coach",
      title: "Interview Coach",
      description:
        "Generate role-specific interview questions, write practice answers, and receive structured feedback.",
      meta: hasQuestions ? "Questions ready" : "Practice with feedback",
      actionLabel: "Start practice",
      icon: MessageSquareText,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="overflow-hidden rounded-2xl border border-[#EAE6F5] bg-white shadow-[0_1px_3px_rgba(76,29,149,0.04)]">
        <div className="grid items-stretch gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-center px-6 py-8 sm:px-8 lg:col-span-7 lg:py-10">
            <h1 className="text-3xl font-semibold tracking-tight text-[#1A172B] sm:text-4xl">
              Welcome to CareerPilot
            </h1>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#5C5775]">
              Your AI-powered career and internship preparation workspace. Review your CV, measure how closely you match target roles, plan your next skills, and rehearse interviews in one clean dashboard.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("cv-analyzer")}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.22)] transition-colors duration-150 hover:bg-[#5B21B6] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
              >
                <span>{hasCv ? "Open CV Analyzer" : "Upload Your CV"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("interview-coach")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#F8F7FC] px-5 py-2.5 text-sm font-medium text-[#4C1D95] transition-colors duration-150 hover:bg-[#F3EEFF] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
              >
                <span>Practice Interview</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[200px] overflow-hidden bg-gradient-to-br from-[#FAF9FE] via-[#F3EEFF]/50 to-white lg:col-span-5 lg:min-h-[260px]">
            {!imgFailed ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Translucent lavender layered planes rising along a calm trajectory"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-8">
                <div className="h-32 w-32 rounded-3xl bg-gradient-to-tr from-[#DDD6FE] to-[#F3EEFF] rotate-12 opacity-80" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Four Feature Cards */}
      <section aria-label="Career tools">
        <div className="mb-4 flex items-end justify-between gap-4">
          <h2 className="text-lg font-semibold text-[#1A172B]">
            Career Preparation Tools
          </h2>
          <p className="hidden text-xs text-[#7E7996] sm:block">
            Select a tool to get started
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group flex h-full flex-col rounded-2xl border border-[#EAE6F5] bg-white p-5 text-left shadow-[0_1px_3px_rgba(76,29,149,0.03)] transition-all duration-150 hover:border-[#C4B5FD] hover:shadow-[0_6px_20px_rgba(109,40,217,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EEFF] text-[#6D28D9]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-[#1A172B]">
                  {card.title}
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#5C5775]">
                  {card.description}
                </p>
                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#F2EFFA] pt-3.5 text-xs">
                  <span className="truncate text-[#7E7996] tabular-nums">
                    {card.meta}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#6D28D9]">
                    <span>{card.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Prominent Central AI Career Assistant */}
      <AssistantPanel
        messages={agentMessages}
        cvText={cvText}
        jobDescription={jobDescription}
        onAppendMessages={onAppendMessages}
        onClearMessages={onClearMessages}
        onToolResult={onToolResult}
        onNavigate={onNavigate}
      />
    </div>
  );
}
