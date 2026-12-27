import { useEffect, useState } from "react";
import type {
  AgentMessage,
  CareerAdviceResult,
  CvAnalysisResult,
  InterviewFeedbackResult,
  InterviewMode,
  InterviewQuestionsResult,
  InterviewSummaryResult,
  JobMatchResult,
} from "../types/career";

const STORAGE_KEY = "careerpilot_session_v1";

interface CareerSessionState {
  cvFileName: string;
  cvText: string;
  cvAnalysis: CvAnalysisResult | null;
  jobDescription: string;
  jobMatch: JobMatchResult | null;
  careerGoals: string;
  currentMajor: string;
  experienceLevel: string;
  careerAdvice: CareerAdviceResult | null;
  completedRoadmapTasks: string[];
  interviewPosition: string;
  interviewLevel: string;
  interviewFocus: string;
  interviewMode: InterviewMode;
  mockCurrentIndex: number;
  interviewQuestions: InterviewQuestionsResult | null;
  interviewAnswers: Record<string, string>;
  interviewFeedback: Record<string, InterviewFeedbackResult>;
  interviewSummary: InterviewSummaryResult | null;
  agentMessages: AgentMessage[];
}

const DEFAULT_STATE: CareerSessionState = {
  cvFileName: "",
  cvText: "",
  cvAnalysis: null,
  jobDescription: "",
  jobMatch: null,
  careerGoals: "",
  currentMajor: "",
  experienceLevel: "Undergraduate Student",
  careerAdvice: null,
  completedRoadmapTasks: [],
  interviewPosition: "Frontend Developer Intern",
  interviewLevel: "Internship / Entry-Level",
  interviewFocus: "Balanced (Behavioral & Technical)",
  interviewMode: "practice",
  mockCurrentIndex: 0,
  interviewQuestions: null,
  interviewAnswers: {},
  interviewFeedback: {},
  interviewSummary: null,
  agentMessages: [],
};

function loadSession(): CareerSessionState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<CareerSessionState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      completedRoadmapTasks: Array.isArray(parsed.completedRoadmapTasks)
        ? parsed.completedRoadmapTasks
        : [],
      interviewAnswers: parsed.interviewAnswers ?? {},
      interviewFeedback: parsed.interviewFeedback ?? {},
      agentMessages: Array.isArray(parsed.agentMessages) ? parsed.agentMessages : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useCareerStore() {
  const [state, setState] = useState<CareerSessionState>(() => loadSession());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  const update = <K extends keyof CareerSessionState>(
    key: K,
    value: CareerSessionState[K]
  ) => {
    setState((prev) => ({ ...prev, [key]: value }));
  };

  const resetCv = () => {
    setState((prev) => ({
      ...prev,
      cvFileName: "",
      cvText: "",
      cvAnalysis: null,
    }));
  };

  const clearAgentMessages = () => {
    setState((prev) => ({ ...prev, agentMessages: [] }));
  };

  const setCareerAdvice = (advice: CareerAdviceResult) => {
    setState((prev) => ({
      ...prev,
      careerAdvice: advice,
      completedRoadmapTasks: [],
    }));
  };

  const toggleRoadmapTask = (taskId: string) => {
    setState((prev) => {
      const exists = prev.completedRoadmapTasks.includes(taskId);
      const next = {
        ...prev,
        completedRoadmapTasks: exists
          ? prev.completedRoadmapTasks.filter((id) => id !== taskId)
          : [...prev.completedRoadmapTasks, taskId],
      };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors cleanly
      }
      return next;
    });
  };

  const setInterviewAnswer = (questionId: string, text: string) => {
    setState((prev) => ({
      ...prev,
      interviewAnswers: { ...prev.interviewAnswers, [questionId]: text },
    }));
  };

  const setInterviewFeedbackItem = (
    questionId: string,
    feedback: InterviewFeedbackResult
  ) => {
    setState((prev) => ({
      ...prev,
      interviewFeedback: { ...prev.interviewFeedback, [questionId]: feedback },
    }));
  };

  const setInterviewQuestions = (questions: InterviewQuestionsResult) => {
    setState((prev) => ({
      ...prev,
      interviewQuestions: questions,
      interviewPosition: questions.position || prev.interviewPosition,
      mockCurrentIndex: 0,
      interviewAnswers: {},
      interviewFeedback: {},
      interviewSummary: null,
    }));
  };

  const restartMockInterview = () => {
    setState((prev) => ({
      ...prev,
      interviewMode: "mock",
      mockCurrentIndex: 0,
      interviewAnswers: {},
      interviewFeedback: {},
      interviewSummary: null,
    }));
  };

  const appendAgentMessages = (...messages: AgentMessage[]) => {
    setState((prev) => ({
      ...prev,
      agentMessages: [...prev.agentMessages, ...messages],
    }));
  };

  return {
    state,
    update,
    resetCv,
    clearAgentMessages,
    setCareerAdvice,
    toggleRoadmapTask,
    setInterviewAnswer,
    setInterviewFeedbackItem,
    setInterviewQuestions,
    restartMockInterview,
    appendAgentMessages,
  };
}
