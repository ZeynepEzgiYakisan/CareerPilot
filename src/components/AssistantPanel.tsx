import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  Wrench,
} from "lucide-react";
import { requestAgentMessage } from "../lib/api";
import type {
  AgentMessage,
  AgentToolExecution,
  AgentToolName,
  CareerAdviceResult,
  CvAnalysisResult,
  InterviewQuestionsResult,
  JobMatchResult,
  NavPage,
} from "../types/career";

interface AssistantPanelProps {
  messages: AgentMessage[];
  cvText: string;
  jobDescription: string;
  onAppendMessages: (...msgs: AgentMessage[]) => void;
  onClearMessages: () => void;
  onToolResult: (tool: AgentToolExecution) => void;
  onNavigate: (page: NavPage) => void;
}

const TOOL_TARGET_PAGE: Record<AgentToolName, { page: NavPage; cta: string }> = {
  analyze_cv: { page: "cv-analyzer", cta: "Open in CV Analyzer" },
  match_job: { page: "job-matcher", cta: "Open in Job Matcher" },
  generate_career_advice: { page: "career-advisor", cta: "Open in Career Advisor" },
  generate_interview_questions: { page: "interview-coach", cta: "Practice in Interview Coach" },
};

const QUICK_PROMPTS = [
  "Analyze my uploaded CV and highlight key improvements",
  "Suggest a 3-month roadmap for a frontend developer internship",
  "Generate 5 interview questions for a Data Analyst Intern role",
  "Compare my CV against my saved job description",
];

function renderToolSummaryDetails(tool: AgentToolExecution) {
  if (!tool.data) return null;

  if (tool.name === "analyze_cv" && "technicalSkills" in tool.data) {
    const d = tool.data as CvAnalysisResult;
    return (
      <div className="mt-2 space-y-1 text-xs text-[#5C5775]">
        <p className="font-medium text-[#1A172B]">{d.headline}</p>
        <p>{d.technicalSkills.slice(0, 6).join(", ")}</p>
      </div>
    );
  }
  if (tool.name === "match_job" && "compatibilityScore" in tool.data) {
    const d = tool.data as JobMatchResult;
    return (
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5C5775]">
        <span className="font-semibold text-[#5B21B6] tabular-nums">
          {d.compatibilityScore}% Match
        </span>
        <span aria-hidden="true">·</span>
        <span>{d.fitLabel}</span>
        <span aria-hidden="true">·</span>
        <span>{d.matchingSkills.length} matching, {d.missingSkills.length} missing</span>
      </div>
    );
  }
  if (
    tool.name === "generate_career_advice" &&
    tool.data &&
    ("roadmapStages" in tool.data || "careerPathways" in tool.data)
  ) {
    const d = tool.data as CareerAdviceResult;
    return (
      <p className="mt-2 text-xs text-[#5C5775]">
        {d.headline}
      </p>
    );
  }
  if (tool.name === "generate_interview_questions" && "questions" in tool.data) {
    const d = tool.data as InterviewQuestionsResult;
    return (
      <p className="mt-2 text-xs text-[#5C5775]">
        Prepared {d.questions.length} tailored questions for {d.position}.
      </p>
    );
  }
  return null;
}

export function AssistantPanel({
  messages,
  cvText,
  jobDescription,
  onAppendMessages,
  onClearMessages,
  onToolResult,
  onNavigate,
}: AssistantPanelProps) {
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (messages.length > 0 || isLoading) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [messages.length, isLoading]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    setError(null);
    setInput("");

    const userMsg: AgentMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: Date.now(),
    };

    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    onAppendMessages(userMsg);
    setIsLoading(true);

    try {
      const response = await requestAgentMessage({
        message: trimmed,
        history: historyPayload,
        cvText: cvText || undefined,
        lastJobDescription: jobDescription || undefined,
      });

      if (response.toolsExecuted.length > 0) {
        for (const tool of response.toolsExecuted) {
          if (tool.data) {
            onToolResult(tool);
          }
        }
      }

      const assistantMsg: AgentMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        text: response.reply,
        timestamp: Date.now(),
        toolsExecuted: response.toolsExecuted,
      };
      onAppendMessages(assistantMsg);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not reach the CareerPilot assistant.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <section
      aria-label="CareerPilot AI Assistant"
      className="overflow-hidden rounded-2xl border border-[#EAE6F5] bg-white shadow-[0_1px_3px_rgba(76,29,149,0.04)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2EFFA] px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-lg font-semibold text-[#1A172B]">
            AI Career Assistant
          </h2>
          <p className="mt-0.5 text-sm text-[#5C5775]">
            Ask in plain English — CareerPilot automatically selects the right tool for your request.
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onClearMessages();
              setError(null);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[#5C5775] transition-colors hover:bg-[#F3EEFF] hover:text-[#5B21B6] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset chat</span>
          </button>
        )}
      </div>

      {/* Tool availability context line */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#F2EFFA] bg-[#FBFAFF] px-5 py-2.5 text-xs text-[#5C5775] sm:px-6">
        <span>Connected tools:</span>
        <span className="font-medium text-[#4C1D95]">CV Analysis</span>
        <span aria-hidden="true">·</span>
        <span className="font-medium text-[#4C1D95]">Job Matching</span>
        <span aria-hidden="true">·</span>
        <span className="font-medium text-[#4C1D95]">Career Advising</span>
        <span aria-hidden="true">·</span>
        <span className="font-medium text-[#4C1D95]">Interview Prep</span>
        {cvText.trim().length >= 40 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#047857] font-medium">CV loaded</span>
          </>
        )}
      </div>

      {/* Messages area */}
      <div className="max-h-[420px] min-h-[220px] space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[#5C5775]">
              Try asking the assistant to review your CV, check your fit for an internship description, build a learning roadmap, or prepare tailored interview questions.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  disabled={isLoading}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-[#EAE6F5] bg-[#F8F7FC] px-4 py-3 text-left text-sm text-[#1A172B] transition-colors duration-150 hover:border-[#DDD6FE] hover:bg-[#F3EEFF] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                >
                  <span className="line-clamp-2">{prompt}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#7E7996] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#6D28D9]" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#6D28D9] text-white"
                    : "bg-[#F8F7FC] text-[#1A172B]"
                }`}
              >
                <p className="whitespace-pre-line">{msg.text}</p>
              </div>

              {msg.toolsExecuted && msg.toolsExecuted.length > 0 && (
                <div className="mt-2.5 w-full max-w-[90%] space-y-2 sm:max-w-[82%]">
                  {msg.toolsExecuted.map((tool, index) => {
                    const target = TOOL_TARGET_PAGE[tool.name];
                    return (
                      <div
                        key={`${tool.name}-${index}`}
                        className="rounded-xl border border-[#EAE6F5] bg-white p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            {tool.error ? (
                              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#BE123C]" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#047857]" />
                            )}
                            <span className="font-semibold text-[#1A172B]">
                              {tool.label}
                            </span>
                            <span className="text-[#7E7996]" aria-hidden="true">
                              ·
                            </span>
                            <span className={tool.error ? "text-[#BE123C]" : "text-[#5C5775]"}>
                              {tool.summary}
                            </span>
                          </div>
                          {!tool.error && target && (
                            <button
                              type="button"
                              onClick={() => onNavigate(target.page)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#6D28D9] hover:text-[#5B21B6] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
                            >
                              <span>{target.cta}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        {tool.error ? (
                          <p className="mt-1.5 text-xs text-[#BE123C]">{tool.error}</p>
                        ) : (
                          renderToolSummaryDetails(tool)
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2.5 rounded-xl bg-[#F8F7FC] px-4 py-3 text-sm text-[#5C5775] w-fit">
            <Loader2 className="h-4 w-4 animate-spin text-[#6D28D9]" />
            <span>Selecting the right tool and preparing your answer...</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-sm text-[#9F1239]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input form */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-[#F2EFFA] bg-[#FBFAFF] p-4 sm:px-6"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="agent-prompt-input" className="sr-only">
            Ask CareerPilot AI Assistant
          </label>
          <input
            id="agent-prompt-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask to analyze your CV, match a role, plan your career, or prep for an interview..."
            disabled={isLoading}
            className="h-11 flex-1 rounded-xl border border-[#DDD6FE] bg-white px-4 text-sm text-[#1A172B] placeholder:text-[#7E7996] transition-colors focus:border-[#6D28D9] focus:outline-none focus:ring-2 focus:ring-[#6D28D9]/20 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(109,40,217,0.2)] transition-colors duration-150 hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]/40"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Thinking</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Send</span>
              </>
            )}
          </button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-[#7E7996]">
          <Wrench className="h-3.5 w-3.5 shrink-0" />
          <span>Results generated by the assistant automatically populate the matching page.</span>
        </p>
      </form>
    </section>
  );
}
