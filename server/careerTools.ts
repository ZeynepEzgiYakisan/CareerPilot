import { GEMINI_MODEL, getGeminiClient, HttpError, parseJsonResponse, withRetry } from "./gemini.ts";
import type {
  CareerAdviceResult,
  CvAnalysisResult,
  EvaluatedRequirement,
  InterviewFeedbackResult,
  InterviewQuestionsResult,
  InterviewSummaryResult,
  JobMatchResult,
  MatchCategoryBreakdown,
  MatchRequirementStatus,
} from "../src/types/career.ts";

export async function extractPdfText(pdfBase64: string, fileName?: string): Promise<string> {
  const ai = getGeminiClient();

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      input: [
        {
          type: "document",
          mime_type: "application/pdf",
          data: pdfBase64,
        },
        {
          type: "text",
          text:
            "Extract all readable text from this CV/resume PDF accurately, preserving section headings, bullet points, dates, education, projects, skills, and contact header lines (do not invent or summarize anything). Output plain clean text only.",
        },
      ],
      system_instruction:
        "You are a precise document text extractor. Return only the verbatim text extracted from the attached PDF document, formatted neatly with line breaks for sections and bullet items. Do not add commentary or markdown code fences.",
      store: false,
    })
  );

  const text = (interaction.output_text ?? "").trim();
  if (!text || text.length < 20) {
    throw new HttpError(
      422,
      `Could not extract readable text from "${fileName || "the uploaded PDF"}". Please ensure the PDF is not password-protected or blank, or paste your CV text directly.`
    );
  }
  return text;
}

export async function analyzeCv(cvText: string): Promise<CvAnalysisResult> {
  const trimmed = cvText.trim();
  if (trimmed.length < 40) {
    throw new HttpError(
      400,
      "Please provide more CV text (at least a few lines about your education, skills, or experience) before analyzing."
    );
  }

  const ai = getGeminiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Analyze this university student's CV carefully and return a structured, honest, actionable assessment.\n\nCV CONTENT:\n${trimmed}`,
      system_instruction:
        "You are an experienced university career advisor and technical recruiter reviewing student resumes for internships and entry-level roles. Be specific, constructive, and grounded strictly in the provided CV text. Do not invent skills, employers, or achievements that are not present. Prioritize high-impact improvements tailored for students (quantified project outcomes, ATS clarity, coursework, concise bullets).",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            candidateName: {
              type: "string",
              description: "Candidate name if found in CV, otherwise 'Student Candidate'.",
            },
            headline: {
              type: "string",
              description: "Brief 6-10 word profile headline summarizing their background.",
            },
            summary: {
              type: "string",
              description: "Concise 2-3 sentence overall evaluation of the CV.",
            },
            technicalSkills: {
              type: "array",
              items: { type: "string" },
              description: "Technical tools, languages, frameworks, methods, or domain skills explicitly present.",
            },
            softSkills: {
              type: "array",
              items: { type: "string" },
              description: "Soft skills demonstrated or stated in the CV.",
            },
            strengths: {
              type: "array",
              items: { type: "string" },
              description: "3-5 clear strengths of this CV.",
            },
            weaknesses: {
              type: "array",
              items: { type: "string" },
              description: "3-5 concrete weaknesses or missing elements.",
            },
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  detail: { type: "string" },
                  priority: { type: "string", enum: ["High", "Medium", "Low"] },
                },
                required: ["title", "detail", "priority"],
              },
              description: "4-6 actionable improvement suggestions ordered from highest to lowest impact.",
            },
            experienceHighlights: {
              type: "array",
              items: { type: "string" },
              description: "2-4 standout projects, internships, or coursework items found in the CV.",
            },
          },
          required: [
            "candidateName",
            "headline",
            "summary",
            "technicalSkills",
            "softSkills",
            "strengths",
            "weaknesses",
            "suggestions",
            "experienceHighlights",
          ],
        },
      },
    })
  );

  return parseJsonResponse<CvAnalysisResult>(interaction.output_text, "CV analysis");
}

interface RawJobMatchEvaluation {
  roleTitle: string;
  requiredSkills: EvaluatedRequirement[];
  preferredSkills: EvaluatedRequirement[];
  educationAndExperience: EvaluatedRequirement[];
  additionalQualifications: EvaluatedRequirement[];
  explanation: string;
  recommendations: string[];
}

const MATCH_WEIGHTS: Array<{
  key: MatchCategoryBreakdown["key"];
  label: string;
  weight: number;
}> = [
  { key: "requiredSkills", label: "Required Skills", weight: 50 },
  { key: "preferredSkills", label: "Preferred Skills", weight: 20 },
  {
    key: "educationAndExperience",
    label: "Education & Experience",
    weight: 20,
  },
  {
    key: "additionalQualifications",
    label: "Additional Qualifications",
    weight: 10,
  },
];

function normalizeRequirementItems(
  rawItems: EvaluatedRequirement[] | undefined
): EvaluatedRequirement[] {
  if (!Array.isArray(rawItems)) return [];
  const validStatuses = new Set<MatchRequirementStatus>([
    "match",
    "partial",
    "missing",
    "not_specified",
  ]);
  const seen = new Set<string>();
  const normalized: EvaluatedRequirement[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry.item !== "string") continue;
    const item = entry.item.trim();
    if (!item) continue;
    const dedupeKey = item.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const status: MatchRequirementStatus = validStatuses.has(entry.status)
      ? entry.status
      : "not_specified";
    const rawEvidence = typeof entry.evidence === "string" ? entry.evidence.trim() : "";
    const evidence =
      status === "not_specified" || !rawEvidence
        ? "Not specified in CV"
        : rawEvidence;

    normalized.push({ item, status, evidence });
  }
  return normalized;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatUniqueLabels(
  items: EvaluatedRequirement[],
  includeNotSpecifiedLabel = false
): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const entry of items) {
    const label =
      includeNotSpecifiedLabel && entry.status === "not_specified"
        ? `${entry.item} (Not specified in CV)`
        : entry.item;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(label);
  }
  return list;
}

export function computeWeightedJobMatch(
  raw: RawJobMatchEvaluation
): JobMatchResult {
  const buckets: Record<MatchCategoryBreakdown["key"], EvaluatedRequirement[]> = {
    requiredSkills: normalizeRequirementItems(raw.requiredSkills),
    preferredSkills: normalizeRequirementItems(raw.preferredSkills),
    educationAndExperience: normalizeRequirementItems(raw.educationAndExperience),
    additionalQualifications: normalizeRequirementItems(raw.additionalQualifications),
  };

  const activeBaseWeightSum = MATCH_WEIGHTS.reduce(
    (sum, cat) => (buckets[cat.key].length > 0 ? sum + cat.weight : sum),
    0
  );

  const scoreBreakdown: MatchCategoryBreakdown[] = MATCH_WEIGHTS.map((cat) => {
    const items = buckets[cat.key];
    const applicable = items.length > 0;
    const matchCount = items.filter((i) => i.status === "match").length;
    const partialCount = items.filter((i) => i.status === "partial").length;
    const missingCount = items.filter((i) => i.status === "missing").length;
    const notSpecifiedCount = items.filter((i) => i.status === "not_specified").length;

    const appliedWeight =
      applicable && activeBaseWeightSum > 0
        ? roundOneDecimal((cat.weight / activeBaseWeightSum) * 100)
        : 0;

    // Consistent deterministic scoring: match = 1.0, partial = 0.5, missing/not_specified = 0.0
    const rawRatio = applicable ? (matchCount * 1 + partialCount * 0.5) / items.length : 0;
    const score = applicable ? Math.round(rawRatio * 100) : 0;
    const weightedPoints = applicable ? roundOneDecimal(rawRatio * appliedWeight) : 0;

    return {
      key: cat.key,
      label: cat.label,
      baseWeight: cat.weight,
      appliedWeight,
      score,
      weightedPoints,
      applicable,
      matchCount,
      partialCount,
      missingCount,
      notSpecifiedCount,
      items,
    };
  });

  const exactTotal = scoreBreakdown.reduce((sum, cat) => sum + cat.weightedPoints, 0);
  const compatibilityScore = Math.max(0, Math.min(100, Math.round(exactTotal)));

  const fitLabel: JobMatchResult["fitLabel"] =
    compatibilityScore >= 80
      ? "Strong Match"
      : compatibilityScore >= 60
        ? "Good Match"
        : compatibilityScore >= 40
          ? "Partial Match"
          : "Needs Preparation";

  const allItems = [
    ...buckets.requiredSkills,
    ...buckets.preferredSkills,
    ...buckets.educationAndExperience,
    ...buckets.additionalQualifications,
  ];

  const matchingSkills = formatUniqueLabels(
    allItems.filter((entry) => entry.status === "match")
  );
  const partialMatches = formatUniqueLabels(
    allItems.filter((entry) => entry.status === "partial")
  );
  const missingSkills = formatUniqueLabels(
    allItems.filter(
      (entry) => entry.status === "missing" || entry.status === "not_specified"
    ),
    true
  );
  const notSpecifiedItems = formatUniqueLabels(
    allItems.filter((entry) => entry.status === "not_specified")
  );

  const redistributed = activeBaseWeightSum > 0 && activeBaseWeightSum < 100;
  const scoreFormula = redistributed
    ? "Weighted across categories present in the job description (base weights: 50% Required, 20% Preferred, 20% Education & Experience, 10% Additional)."
    : "Required 50% + Preferred 20% + Education & Experience 20% + Additional 10% (Match = 100%, Partial = 50%, Missing / Not specified in CV = 0%).";

  const scoreSummary =
    allItems.length === 0
      ? "No specific requirements could be extracted from the job description."
      : `Calculated from ${allItems.length} extracted requirements: ${matchingSkills.length} matching, ${partialMatches.length} partial, and ${missingSkills.length} missing or not specified in CV.`;

  return {
    roleTitle: raw.roleTitle?.trim() || "Target Role",
    compatibilityScore,
    fitLabel,
    scoreSummary,
    scoreFormula,
    scoreBreakdown,
    matchingSkills,
    partialMatches,
    missingSkills,
    notSpecifiedItems,
    explanation: raw.explanation?.trim() || "",
    recommendations: Array.isArray(raw.recommendations)
      ? raw.recommendations.filter((r) => typeof r === "string" && r.trim().length > 0)
      : [],
  };
}

export async function matchJob(
  cvText: string,
  jobDescription: string
): Promise<JobMatchResult> {
  const cleanCv = cvText.trim();
  const cleanJob = jobDescription.trim();

  if (cleanCv.length < 40) {
    throw new HttpError(
      400,
      "Please upload or paste your CV in CV Analyzer before running a job match."
    );
  }
  if (cleanJob.length < 30) {
    throw new HttpError(
      400,
      "Please paste a complete job or internship description to compare against your CV."
    );
  }

  const ai = getGeminiClient();
  const requirementItemSchema = {
    type: "object",
    properties: {
      item: {
        type: "string",
        description: "Concise requirement name taken from the job description.",
      },
      status: {
        type: "string",
        enum: ["match", "partial", "missing", "not_specified"],
        description:
          "Use 'match' ONLY if explicitly supported in the CV. Use 'partial' ONLY if a closely related/transferable skill or partial level is explicitly in the CV. Use 'missing' if absent/not met, or 'not_specified' if the CV does not mention it or is unclear (such as language level, certification, GPA, years of experience, or authorization).",
      },
      evidence: {
        type: "string",
        description:
          "Short direct quote or factual reference from the CV. If unclear or absent, write exactly: 'Not specified in CV'. Never assume or invent qualifications.",
      },
    },
    required: ["item", "status", "evidence"],
  };

  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Extract every concrete requirement from the job/internship description below, sort each requirement into the 4 weighted categories, and evaluate each item strictly against ONLY the explicit text in the candidate's CV. Do NOT calculate a compatibility score.\n\nCANDIDATE CV:\n${cleanCv}\n\nJOB / INTERNSHIP DESCRIPTION:\n${cleanJob}`,
      system_instruction: [
        "You are a strict, factual hiring evaluator comparing a university student's CV against a job or internship description.",
        "CRITICAL GROUNDING RULES:",
        "1. NEVER invent, assume, or extrapolate candidate qualifications, programming proficiency, language fluency levels, certifications, GPA, degrees, or work experience.",
        "2. Only mark an item as 'match' when it is EXPLICITLY evidenced in the CV text.",
        "3. Mark an item as 'partial' ONLY when the CV explicitly shows a closely related or foundational skill/experience (for example, strong JavaScript when TypeScript is asked, or academic project instead of commercial experience).",
        "4. Mark an item as 'not_specified' whenever the CV does not clearly state it (e.g., language proficiency level, specific certification, driver's license, portfolio link, or ambiguous coursework), and set evidence strictly to 'Not specified in CV'.",
        "5. Mark an item as 'missing' when a clearly defined requirement (such as a specific framework, tool, or qualification) is completely absent from a relevant CV section.",
        "6. Classify each job requirement into the most accurate category: requiredSkills (core must-haves, default 50%), preferredSkills (nice-to-haves/pluses, 20%), educationAndExperience (degree, major, projects, internships, work experience, 20%), or additionalQualifications (languages, certifications, soft skills, work authorization, location/availability, 10%). Leave a category empty ONLY if the job description genuinely mentions nothing for that category.",
        "7. Keep item names concise, factual, and grounded directly in the job description.",
      ].join("\n"),
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            roleTitle: {
              type: "string",
              description: "Detected role title from the job description.",
            },
            requiredSkills: {
              type: "array",
              items: requirementItemSchema,
              description: "Must-have technical, domain, or core functional skills stated as required.",
            },
            preferredSkills: {
              type: "array",
              items: requirementItemSchema,
              description: "Preferred, bonus, or nice-to-have skills and tools.",
            },
            educationAndExperience: {
              type: "array",
              items: requirementItemSchema,
              description: "Degree, field of study, coursework, internship, project, or prior experience requirements.",
            },
            additionalQualifications: {
              type: "array",
              items: requirementItemSchema,
              description: "Languages, certifications, communication/soft skills, or extra eligibility criteria.",
            },
            explanation: {
              type: "string",
              description: "Factual 2-3 sentence summary grounded only in what is explicitly present vs. not specified in the CV.",
            },
            recommendations: {
              type: "array",
              items: { type: "string" },
              description: "3-5 concrete actions to clarify missing details or build missing skills before applying.",
            },
          },
          required: [
            "roleTitle",
            "requiredSkills",
            "preferredSkills",
            "educationAndExperience",
            "additionalQualifications",
            "explanation",
            "recommendations",
          ],
        },
      },
    })
  );

  const parsed = parseJsonResponse<RawJobMatchEvaluation>(
    interaction.output_text,
    "job matching"
  );
  return computeWeightedJobMatch(parsed);
}

function isRoadmapComplete(result: CareerAdviceResult): boolean {
  if (!Array.isArray(result.roadmapStages) || result.roadmapStages.length !== 3) {
    return false;
  }
  const allWeeks = result.roadmapStages.flatMap((s) => (Array.isArray(s.weeks) ? s.weeks : []));
  if (allWeeks.length !== 12) {
    return false;
  }
  for (const w of allWeeks) {
    if (
      !w.title?.trim() ||
      !w.goal?.trim() ||
      !w.deliverable?.trim() ||
      !Array.isArray(w.tasks) ||
      w.tasks.length < 2
    ) {
      return false;
    }
  }
  if (!Array.isArray(result.projectIdeas) || result.projectIdeas.length < 2) {
    return false;
  }
  for (const p of result.projectIdeas) {
    const desc = (p.description ?? "").trim();
    if (desc.length < 15 || !/[.!?]$/.test(desc)) {
      return false;
    }
  }
  return true;
}

export async function generateCareerAdvice(params: {
  goals: string;
  currentMajor?: string;
  experienceLevel?: string;
  cvText?: string;
}): Promise<CareerAdviceResult> {
  const cleanGoals = params.goals.trim();
  if (cleanGoals.length < 15) {
    throw new HttpError(
      400,
      "Please describe your career goals in a sentence or two so we can generate tailored advice."
    );
  }

  const hasCv = Boolean(params.cvText && params.cvText.trim().length >= 40);
  const contextParts: string[] = [`CAREER GOALS:\n${cleanGoals}`];
  if (params.currentMajor?.trim()) {
    contextParts.push(`FIELD OF STUDY / MAJOR (USER PROVIDED):\n${params.currentMajor.trim()}`);
  }
  if (params.experienceLevel?.trim()) {
    contextParts.push(`CURRENT STAGE (USER PROVIDED):\n${params.experienceLevel.trim()}`);
  }
  if (hasCv && params.cvText) {
    contextParts.push(`UPLOADED CV CONTEXT (EXPLICIT FACTS ONLY):\n${params.cvText.trim().slice(0, 12000)}`);
  }

  const ai = getGeminiClient();

  const requestOnce = async (extraReminder?: string): Promise<CareerAdviceResult> => {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: GEMINI_MODEL,
        input: `Create a COMPLETE, concise, realistic 12-week career planning roadmap with all 3 monthly stages (Weeks 1–4, Weeks 5–8, Weeks 9–12 — all 12 weeks filled in completely with complete sentences).${extraReminder ? `\n\n${extraReminder}` : ""}\n\n${contextParts.join("\n\n")}`,
        system_instruction: [
          "You are a practical, encouraging university career mentor designing an interactive 12-week career roadmap.",
          "STRICT GROUNDING & ANTI-ASSUMPTION RULES:",
          "1. NEVER invent or assume English proficiency, other language fluency levels, certifications, GPA, degrees, achievements, or work experience without EXPLICIT evidence in the uploaded CV.",
          "2. Put ONLY skills explicitly documented in the uploaded CV inside documentedCvSkills. If no CV is uploaded, return an empty documentedCvSkills array []. Never put skills-to-learn inside documentedCvSkills.",
          "3. Put ONLY skills that still need to be learned or strengthened inside skillsToImprove with High, Medium, or Low priority.",
          "4. Prioritize realistic, foundational skills suitable for university students. Avoid unnecessarily advanced or enterprise technologies unless explicitly relevant to the user's goal/CV.",
          "5. COMPLETENESS & CONCISENESS: Finish every single sentence with proper punctuation. Never truncate project descriptions or skip weeks. Keep each field short and crisp (1 sentence per goal, deliverable, focus, or project description; short bullet tasks) so all 12 weeks and all project ideas fit cleanly.",
          "6. Return EXACTLY 3 monthly stages (Month 1: Weeks 1–4, Month 2: Weeks 5–8, Month 3: Weeks 9–12), EXACTLY 4 weeks per stage (12 weeks total). Every week MUST include: week (1..12), title, goal, tasks (2–3 short practical checkable tasks), and deliverable (1 concrete, measurable weekly outcome).",
          "7. Do not fabricate live job listings, company openings, or external job board access.",
        ].join("\n"),
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              headline: {
                type: "string",
                description: "Short, crisp 5-8 word roadmap title.",
              },
              recommendation: {
                type: "string",
                description:
                  "Complete 2-sentence career recommendation grounded strictly in the user's actual background and stated goal.",
              },
              cvGroundedNote: {
                type: "string",
                description:
                  "One complete sentence stating whether the plan used explicit details from the uploaded CV or only the form inputs.",
              },
              documentedCvSkills: {
                type: "array",
                items: { type: "string" },
                description:
                  "Skills EXPLICITLY found in the uploaded CV text. Must be [] if no CV was provided. Never invent skills or language levels.",
              },
              roadmapStages: {
                type: "array",
                description: "Exactly 3 monthly stages (Month 1, Month 2, Month 3).",
                items: {
                  type: "object",
                  properties: {
                    month: { type: "integer", description: "1, 2, or 3." },
                    title: { type: "string", description: "Short stage title (3-5 words)." },
                    focus: { type: "string", description: "One complete concise sentence summarizing this month's theme." },
                    weeksLabel: { type: "string", description: "'Weeks 1–4', 'Weeks 5–8', or 'Weeks 9–12'." },
                    milestone: { type: "string", description: "One short complete milestone statement." },
                    weeks: {
                      type: "array",
                      description: "Exactly 4 weekly items for this stage.",
                      items: {
                        type: "object",
                        properties: {
                          week: { type: "integer", description: "Week number from 1 to 12." },
                          title: { type: "string", description: "Short 3-5 word week theme." },
                          goal: { type: "string", description: "One concise, complete learning goal sentence." },
                          tasks: {
                            type: "array",
                            items: { type: "string" },
                            description: "2-3 concise, actionable practical tasks (max ~14 words each).",
                          },
                          deliverable: {
                            type: "string",
                            description: "One concrete, measurable deliverable for the end of this week (e.g., complete 1 module, push a working component, or finish 5 exercises).",
                          },
                        },
                        required: ["week", "title", "goal", "tasks", "deliverable"],
                      },
                    },
                  },
                  required: ["month", "title", "focus", "weeksLabel", "milestone", "weeks"],
                },
              },
              skillsToImprove: {
                type: "array",
                description: "4-6 realistic skills that still need to be learned or strengthened.",
                items: {
                  type: "object",
                  properties: {
                    skill: { type: "string" },
                    priority: { type: "string", enum: ["High", "Medium", "Low"] },
                    reason: { type: "string", description: "One complete short sentence explaining why." },
                    timeframe: { type: "string", description: "Realistic learning window, e.g., 'Weeks 1–3'." },
                  },
                  required: ["skill", "priority", "reason", "timeframe"],
                },
              },
              projectIdeas: {
                type: "array",
                description: "2-3 realistic student-sized portfolio project ideas with complete descriptions ending in a period.",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string", description: "One complete, untruncated sentence (15-28 words) ending with a period." },
                  },
                  required: ["title", "description"],
                },
              },
            },
            required: [
              "headline",
              "recommendation",
              "cvGroundedNote",
              "documentedCvSkills",
              "roadmapStages",
              "skillsToImprove",
              "projectIdeas",
            ],
          },
        },
      })
    );

    const parsed = parseJsonResponse<CareerAdviceResult>(
      interaction.output_text,
      "career advice"
    );

    // Guarantee documentedCvSkills is empty when no CV was supplied
    if (!hasCv) {
      parsed.documentedCvSkills = [];
    } else if (!Array.isArray(parsed.documentedCvSkills)) {
      parsed.documentedCvSkills = [];
    }

    return parsed;
  };

  let result = await requestOnce();
  if (!isRoadmapComplete(result)) {
    result = await requestOnce(
      "IMPORTANT: The previous attempt missed weeks, deliverables, or cut off a sentence. Output ALL 3 stages, ALL 12 weeks (each with goal, 2-3 short tasks, and measurable deliverable), and complete full sentences for every project description."
    );
  }
  return result;
}

export async function generateInterviewQuestions(params: {
  position: string;
  level?: string;
  focusArea?: string;
  cvText?: string;
}): Promise<InterviewQuestionsResult> {
  const cleanPosition = params.position.trim();
  if (cleanPosition.length < 2) {
    throw new HttpError(400, "Please select or enter a target job position.");
  }

  const level = params.level?.trim() || "Internship / Entry-Level";
  const focus = params.focusArea?.trim() || "Balanced (Behavioral & Technical)";
  const cvSnippet = params.cvText?.trim() ? `\n\nCANDIDATE CV CONTEXT:\n${params.cvText.trim().slice(0, 8000)}` : "";

  const ai = getGeminiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Generate 5 realistic, high-value interview questions for a "${cleanPosition}" role (${level}) with focus "${focus}".${cvSnippet}`,
      system_instruction:
        "You are a senior hiring manager conducting interviews for university interns and junior graduates. Generate clear, practical questions that reflect real interviews (not generic trivia). If CV context is provided, subtly tailor at least one question to their projects or background.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            position: { type: "string" },
            level: { type: "string" },
            overview: {
              type: "string",
              description: "Brief 1-2 sentence tip on how to approach this interview.",
            },
            questions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  category: {
                    type: "string",
                    enum: ["Behavioral", "Technical", "Role-Specific", "Situational"],
                  },
                  question: { type: "string" },
                  whatInterviewersLookFor: { type: "string" },
                  tip: { type: "string" },
                },
                required: ["id", "category", "question", "whatInterviewersLookFor", "tip"],
              },
            },
          },
          required: ["position", "level", "overview", "questions"],
        },
      },
    })
  );

  return parseJsonResponse<InterviewQuestionsResult>(
    interaction.output_text,
    "interview questions"
  );
}

export async function evaluateInterviewAnswer(params: {
  position: string;
  question: string;
  answer: string;
}): Promise<InterviewFeedbackResult> {
  const cleanAnswer = params.answer.trim();
  if (cleanAnswer.length < 15) {
    throw new HttpError(
      400,
      "Please write a fuller answer (at least a couple of sentences) so we can give meaningful feedback."
    );
  }

  const criterionSchema = {
    type: "object",
    properties: {
      rating: {
        type: "string",
        enum: ["Strong", "Adequate", "Needs Work"],
      },
      comment: {
        type: "string",
        description: "One concise factual sentence explaining this dimension.",
      },
    },
    required: ["rating", "comment"],
  };

  const ai = getGeminiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Evaluate the student's interview answer strictly against what they actually wrote.\n\nROLE: ${params.position}\nQUESTION: ${params.question}\nCANDIDATE ANSWER: ${cleanAnswer}`,
      system_instruction: [
        "You are an encouraging yet rigorous university interview coach.",
        "CRITICAL GROUNDING RULES:",
        "1. NEVER invent, assume, or fabricate personal experiences, technical skills, metrics, project outcomes, employers, or achievements that the candidate did not explicitly state.",
        "2. If the question asks for a personal example or achievement and the candidate gave only a generic answer (or no real example), set needsRealExample to true and write a concise, friendly realExamplePrompt asking them to share a real example from coursework, a personal project, or teamwork.",
        "3. In sampleImprovedAnswer, rewrite ONLY facts/ideas from the candidate's answer. Whenever a real personal example or metric is missing, use bracketed placeholders like [briefly describe a real project or course example] or [actual result/outcome] instead of inventing details.",
        "4. Score realistically from 1 to 10 (1 = very weak/off-topic, 5 = basic/incomplete, 8+ = clear, structured, well-supported, 10 = exceptional).",
        "5. Evaluate four explicit dimensions: technicalAccuracy, structure (e.g., STAR where applicable), clarity, and relevance.",
      ].join("\n"),
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            score: {
              type: "integer",
              description: "Realistic score from 1 to 10.",
            },
            scoreExplanation: {
              type: "string",
              description: "Short 1-sentence justification for the 1–10 score.",
            },
            overallFeedback: {
              type: "string",
              description: "Concise 1-2 sentence overall takeaway.",
            },
            criteria: {
              type: "object",
              properties: {
                technicalAccuracy: criterionSchema,
                structure: criterionSchema,
                clarity: criterionSchema,
                relevance: criterionSchema,
              },
              required: ["technicalAccuracy", "structure", "clarity", "relevance"],
            },
            strengths: {
              type: "array",
              items: { type: "string" },
              description: "2-3 concrete strengths actually present in the answer.",
            },
            improvements: {
              type: "array",
              items: { type: "string" },
              description: "2-4 specific, actionable improvements.",
            },
            sampleImprovedAnswer: {
              type: "string",
              description:
                "A stronger, concise example answer grounded only in the candidate's input, using bracketed placeholders for any missing real experiences or results.",
            },
            needsRealExample: {
              type: "boolean",
              description:
                "True if the answer lacks a concrete real experience required by the question.",
            },
            realExamplePrompt: {
              type: "string",
              description:
                "When needsRealExample is true, a short friendly question asking the student for a real example. Empty string otherwise.",
            },
          },
          required: [
            "score",
            "scoreExplanation",
            "overallFeedback",
            "criteria",
            "strengths",
            "improvements",
            "sampleImprovedAnswer",
            "needsRealExample",
            "realExamplePrompt",
          ],
        },
      },
    })
  );

  const parsed = parseJsonResponse<InterviewFeedbackResult>(
    interaction.output_text,
    "interview feedback"
  );
  const clampedScore = Math.max(1, Math.min(10, Math.round(parsed.score)));
  parsed.score = clampedScore;
  parsed.verdict =
    clampedScore >= 8
      ? "Strong Answer"
      : clampedScore >= 5
        ? "Solid Foundation"
        : "Needs More Detail";
  if (!parsed.needsRealExample) {
    parsed.realExamplePrompt = "";
  }
  return parsed;
}

export async function summarizeMockInterview(params: {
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
  if (!Array.isArray(params.items) || params.items.length === 0) {
    throw new HttpError(
      400,
      "Complete at least one evaluated answer before requesting an interview summary."
    );
  }

  const normalizedScores = params.items.map((item) =>
    Math.max(1, Math.min(10, Number(item.score) || 1))
  );
  const averageScore =
    Math.round(
      (normalizedScores.reduce((sum, s) => sum + s, 0) / normalizedScores.length) * 10
    ) / 10;

  const performanceLabel: InterviewSummaryResult["performanceLabel"] =
    averageScore >= 7.5
      ? "Interview Ready"
      : averageScore >= 5.0
        ? "Solid Progress"
        : "Keep Practicing";

  const transcript = params.items
    .map(
      (item, idx) =>
        `Q${idx + 1} (${item.category}): ${item.question}\nCandidate Answer: ${item.answer.slice(0, 1200)}\nScore: ${normalizedScores[idx]}/10\nFeedback: ${item.overallFeedback}`
    )
    .join("\n\n");

  const ai = getGeminiClient();
  const interaction = await withRetry(() =>
    ai.interactions.create({
      model: GEMINI_MODEL,
      input: `Summarize the candidate's mock interview performance for "${params.position}" (average score: ${averageScore}/10).\n\n${transcript}`,
      system_instruction:
        "You are a concise, constructive university interview coach. Base your summary and exactly three improvement priorities strictly on the candidate's real answers and feedback above. Never invent personal experiences, skills, or achievements.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: {
              type: "string",
              description: "Concise 2-3 sentence overall performance summary.",
            },
            keyStrengths: {
              type: "array",
              items: { type: "string" },
              description: "2-3 standout strengths shown across the answers.",
            },
            improvementPriorities: {
              type: "array",
              description: "Exactly 3 concrete, actionable improvement priorities.",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  action: { type: "string" },
                },
                required: ["title", "action"],
              },
            },
          },
          required: ["summary", "keyStrengths", "improvementPriorities"],
        },
      },
    })
  );

  const parsed = parseJsonResponse<{
    summary: string;
    keyStrengths: string[];
    improvementPriorities: Array<{ title: string; action: string }>;
  }>(interaction.output_text, "interview summary");

  return {
    averageScore,
    answeredCount: params.items.length,
    totalQuestions: Math.max(params.items.length, params.totalQuestions || params.items.length),
    performanceLabel,
    summary: parsed.summary?.trim() || "",
    keyStrengths: Array.isArray(parsed.keyStrengths) ? parsed.keyStrengths : [],
    improvementPriorities: Array.isArray(parsed.improvementPriorities)
      ? parsed.improvementPriorities.slice(0, 3)
      : [],
  };
}
