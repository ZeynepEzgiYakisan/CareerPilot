import type {
  AgentToolExecution,
  CareerAdviceResult,
  CvAnalysisResult,
  InterviewFeedbackResult,
  InterviewQuestionsResult,
  InterviewSummaryResult,
  JobMatchResult,
} from "../types/career";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not connect to the server. Please check your connection and try again.");
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMessage =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed (${response.status}). Please try again.`;
    throw new Error(serverMessage);
  }

  return data as T;
}

export function extractCvPdf(file: File): Promise<{ text: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    if (file.type && file.type !== "application/pdf") {
      reject(new Error("Please upload a PDF file (.pdf)."));
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      reject(new Error("Please choose a PDF file smaller than 7 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error("Could not read the selected PDF file. Please try again."));
    };
    reader.onload = async () => {
      try {
        const result = typeof reader.result === "string" ? reader.result : "";
        const commaIndex = result.indexOf(",");
        const base64 = commaIndex >= 0 ? result.slice(commaIndex + 1) : result;
        if (!base64) {
          throw new Error("The selected PDF file appears to be empty.");
        }
        const extracted = await postJson<{ text: string; fileName: string }>("/api/cv/extract", {
          pdfBase64: base64,
          fileName: file.name,
          mimeType: "application/pdf",
        });
        resolve(extracted);
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to extract PDF text."));
      }
    };
    reader.readAsDataURL(file);
  });
}

export function requestCvAnalysis(cvText: string): Promise<CvAnalysisResult> {
  return postJson<CvAnalysisResult>("/api/cv/analyze", { cvText });
}

export function requestJobMatch(
  cvText: string,
  jobDescription: string
): Promise<JobMatchResult> {
  return postJson<JobMatchResult>("/api/job/match", { cvText, jobDescription });
}

export function requestCareerAdvice(params: {
  goals: string;
  currentMajor?: string;
  experienceLevel?: string;
  cvText?: string;
}): Promise<CareerAdviceResult> {
  return postJson<CareerAdviceResult>("/api/career/advice", params);
}

export function requestInterviewQuestions(params: {
  position: string;
  level?: string;
  focusArea?: string;
  cvText?: string;
}): Promise<InterviewQuestionsResult> {
  return postJson<InterviewQuestionsResult>("/api/interview/questions", params);
}

export function requestInterviewFeedback(params: {
  position: string;
  question: string;
  answer: string;
}): Promise<InterviewFeedbackResult> {
  return postJson<InterviewFeedbackResult>("/api/interview/feedback", params);
}

export function requestInterviewSummary(params: {
  position: string;
  totalQuestions: number;
  items: Array<{
    question: string;
    category: string;
    answer: string;
    score: number;
    overallFeedback: string;
  }>;
}): Promise<InterviewSummaryResult> {
  return postJson<InterviewSummaryResult>("/api/interview/summary", params);
}

export function requestAgentMessage(params: {
  message: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  cvText?: string;
  lastJobDescription?: string;
}): Promise<{ reply: string; toolsExecuted: AgentToolExecution[] }> {
  return postJson<{ reply: string; toolsExecuted: AgentToolExecution[] }>("/api/agent", params);
}
