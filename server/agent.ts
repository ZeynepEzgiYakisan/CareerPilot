import {
  analyzeCv,
  generateCareerAdvice,
  generateInterviewQuestions,
  matchJob,
} from "./careerTools.ts";
import { GEMINI_MODEL, getGeminiClient, withRetry } from "./gemini.ts";
import type { AgentToolExecution, AgentToolName } from "../src/types/career.ts";

const CAREER_AGENT_TOOLS = [
  {
    type: "function" as const,
    name: "analyze_cv",
    description:
      "Analyzes a student's CV text to extract technical skills, soft skills, strengths, weaknesses, and prioritized improvement suggestions. Call this when the user asks to review, analyze, critique, or summarize their CV or resume.",
    parameters: {
      type: "object",
      properties: {
        cv_text: {
          type: "string",
          description:
            "Optional CV text provided directly in the user message. Leave empty to use the student's currently loaded CV.",
        },
      },
    },
  },
  {
    type: "function" as const,
    name: "match_job",
    description:
      "Compares the student's CV against a job or internship description and computes a compatibility score, matching skills, partial matches, missing skills, and tailored recommendations. Call this when the user wants to check how well their CV fits a role or job posting.",
    parameters: {
      type: "object",
      properties: {
        job_description: {
          type: "string",
          description: "The target job or internship description text to match against.",
        },
        cv_text: {
          type: "string",
          description:
            "Optional CV text provided directly in the message. Leave empty to use the student's currently loaded CV.",
        },
      },
      required: ["job_description"],
    },
  },
  {
    type: "function" as const,
    name: "generate_career_advice",
    description:
      "Generates personalized career pathways, priority skills to learn, an action plan, and portfolio project ideas based on a student's career goals. Call this when the user asks for career guidance, roadmaps, skill recommendations, or direction.",
    parameters: {
      type: "object",
      properties: {
        goals: {
          type: "string",
          description: "The student's career goals, interests, or target direction.",
        },
        current_major: {
          type: "string",
          description: "The student's university major or field of study, if mentioned.",
        },
        experience_level: {
          type: "string",
          description: "Current academic or experience stage (e.g., 2nd-year student, final-year student).",
        },
      },
      required: ["goals"],
    },
  },
  {
    type: "function" as const,
    name: "generate_interview_questions",
    description:
      "Generates realistic interview questions tailored to a specific job or internship position, along with interviewer evaluation criteria and answer tips. Call this when the user asks to prepare for an interview or requests practice questions.",
    parameters: {
      type: "object",
      properties: {
        position: {
          type: "string",
          description: "The target job or internship position title (e.g., Frontend Developer Intern).",
        },
        level: {
          type: "string",
          description: "Role level such as Internship, Entry-Level, or Graduate Role.",
        },
        focus_area: {
          type: "string",
          description: "Optional focus such as Behavioral, Technical, or Balanced.",
        },
      },
      required: ["position"],
    },
  },
];

interface HistoryTurn {
  role: "user" | "assistant";
  text: string;
}

interface AgentRequest {
  message: string;
  history?: HistoryTurn[];
  cvText?: string;
  lastJobDescription?: string;
}

const TOOL_LABELS: Record<AgentToolName, string> = {
  analyze_cv: "CV Analysis",
  match_job: "Job Match",
  generate_career_advice: "Career Roadmap",
  generate_interview_questions: "Interview Questions",
};

function buildSystemInstruction(hasCv: boolean, hasSavedJob: boolean): string {
  return [
    "You are CareerPilot, a helpful, concise, and encouraging AI career assistant designed for university students preparing for internships and entry-level jobs.",
    "You have access to four specialized tools: analyze_cv, match_job, generate_career_advice, and generate_interview_questions.",
    "Always invoke the appropriate tool(s) when the user asks to analyze/review a CV, match a job description, plan a career path or learn skills, or practice interview questions.",
    `Session context: Candidate CV is currently ${hasCv ? "LOADED and available automatically when cv_text is omitted" : "NOT loaded yet"}. Saved job description is ${hasSavedJob ? "AVAILABLE automatically if the user refers to it" : "NOT saved yet"}.`,
    "If the user asks to analyze their CV or match a job, and no CV is loaded AND they didn't paste one, ask them kindly to upload or paste their CV in the CV Analyzer first (do not invent CV content).",
    "Never invent candidate qualifications, language fluency levels, certifications, work experience, fake job listings, or pretend to browse external job websites. Label unclear or missing CV items as 'Not specified in CV'.",
    "When summarizing match_job results, report the exact calculated compatibilityScore and weighted breakdown returned by the tool (Required 50%, Preferred 20%, Education & Experience 20%, Additional 10%).",
    "After executing a tool, provide a warm, structured, readable summary highlighting the key takeaways without dumping raw JSON. Keep responses concise and practical for students.",
  ].join("\n");
}

function summarizeToolResult(name: AgentToolName, data: AgentToolExecution["data"]): string {
  if (!data) return "Completed";
  if (name === "analyze_cv" && "technicalSkills" in data) {
    return `${data.technicalSkills.length} technical skills · ${data.suggestions.length} suggestions`;
  }
  if (name === "match_job" && "compatibilityScore" in data) {
    return `${data.compatibilityScore}% compatibility · ${data.fitLabel}`;
  }
  if (name === "generate_career_advice" && ("roadmapStages" in data || "careerPathways" in data)) {
    const stagesCount =
      "roadmapStages" in data && Array.isArray(data.roadmapStages)
        ? data.roadmapStages.length
        : 0;
    const skillsCount =
      "skillsToImprove" in data && Array.isArray(data.skillsToImprove)
        ? data.skillsToImprove.length
        : "prioritySkills" in data && Array.isArray(data.prioritySkills)
          ? data.prioritySkills.length
          : 0;
    return stagesCount > 0
      ? `12-week plan (${stagesCount} stages) · ${skillsCount} priority skills`
      : `${skillsCount} priority skills`;
  }
  if (name === "generate_interview_questions" && "questions" in data) {
    return `${data.questions.length} tailored questions for ${data.position}`;
  }
  return "Completed";
}

export async function runCareerPilotAgent(req: AgentRequest): Promise<{
  reply: string;
  toolsExecuted: AgentToolExecution[];
}> {
  const ai = getGeminiClient();
  const cleanMessage = req.message.trim();
  const activeCv = (req.cvText ?? "").trim();
  const savedJob = (req.lastJobDescription ?? "").trim();

  const systemInstruction = buildSystemInstruction(
    activeCv.length >= 40,
    savedJob.length >= 30
  );

  const historyItems = (req.history ?? [])
    .slice(-8)
    .filter((item) => item && typeof item.text === "string" && item.text.trim().length > 0)
    .map((item) => ({
      role: item.role,
      text: item.text.trim().slice(0, 2000),
    }));

  // Build stateless input turns while preserving full tool-call/result history on continuation
  const conversationInput: Array<Record<string, unknown>> = historyItems.map((item) =>
    item.role === "user"
      ? { type: "user_input", content: [{ type: "text", text: item.text }] }
      : { type: "model_output", content: [{ type: "text", text: item.text }] }
  );

  conversationInput.push({
    type: "user_input",
    content: [{ type: "text", text: cleanMessage }],
  });

  const toolsExecuted: AgentToolExecution[] = [];
  let latestOutputText = "";
  let runningInput = conversationInput;

  for (let round = 0; round < 3; round++) {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: runningInput as never,
        system_instruction: systemInstruction,
        tools: CAREER_AGENT_TOOLS,
        store: false,
      })
    );

    const steps = interaction.steps ?? [];
    const functionCalls = steps.filter(
      (step): step is Extract<typeof step, { type: "function_call" }> =>
        step.type === "function_call"
    );

    if (functionCalls.length === 0) {
      latestOutputText = (interaction.output_text ?? "").trim();
      break;
    }

    const resultSteps = await Promise.all(
      functionCalls.map(async (call) => {
        const args = (call.arguments ?? {}) as Record<string, unknown>;
        const toolName = call.name as AgentToolName;

        try {
          let data: AgentToolExecution["data"] = null;

          if (toolName === "analyze_cv") {
            const candidateCv =
              typeof args.cv_text === "string" && args.cv_text.trim().length >= 40
                ? args.cv_text.trim()
                : activeCv;
            data = await analyzeCv(candidateCv);
          } else if (toolName === "match_job") {
            const candidateCv =
              typeof args.cv_text === "string" && args.cv_text.trim().length >= 40
                ? args.cv_text.trim()
                : activeCv;
            const jd =
              typeof args.job_description === "string" && args.job_description.trim().length >= 25
                ? args.job_description.trim()
                : savedJob;
            data = await matchJob(candidateCv, jd);
          } else if (toolName === "generate_career_advice") {
            const goals = typeof args.goals === "string" ? args.goals : cleanMessage;
            data = await generateCareerAdvice({
              goals,
              currentMajor:
                typeof args.current_major === "string" ? args.current_major : undefined,
              experienceLevel:
                typeof args.experience_level === "string" ? args.experience_level : undefined,
              cvText: activeCv || undefined,
            });
          } else if (toolName === "generate_interview_questions") {
            const position =
              typeof args.position === "string" && args.position.trim().length >= 2
                ? args.position.trim()
                : "Software Engineering Intern";
            data = await generateInterviewQuestions({
              position,
              level: typeof args.level === "string" ? args.level : undefined,
              focusArea: typeof args.focus_area === "string" ? args.focus_area : undefined,
              cvText: activeCv || undefined,
            });
          } else {
            throw new Error(`Unsupported tool requested: ${call.name}`);
          }

          toolsExecuted.push({
            name: toolName,
            label: TOOL_LABELS[toolName] ?? call.name,
            summary: summarizeToolResult(toolName, data),
            arguments: args,
            data,
          });

          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(data),
          };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Tool execution failed.";
          toolsExecuted.push({
            name: toolName,
            label: TOOL_LABELS[toolName] ?? call.name,
            summary: "Needs attention",
            arguments: args,
            data: null,
            error: message,
          });

          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({ error: message }),
          };
        }
      })
    );

    runningInput = [
      ...runningInput,
      ...(steps as unknown as Array<Record<string, unknown>>),
      ...resultSteps,
    ];
  }

  if (!latestOutputText) {
    latestOutputText =
      toolsExecuted.length > 0
        ? "I completed your request using the CareerPilot tools above. Review the summary card for the full breakdown."
        : "I'm ready to help with your CV analysis, job matching, career advice, or interview preparation. What would you like to work on?";
  }

  return { reply: latestOutputText, toolsExecuted };
}
