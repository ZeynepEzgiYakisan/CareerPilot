export type NavPage =
  | 'dashboard'
  | 'cv-analyzer'
  | 'job-matcher'
  | 'career-advisor'
  | 'interview-coach';

export interface CvAnalysisResult {
  candidateName: string;
  headline: string;
  summary: string;
  technicalSkills: string[];
  softSkills: string[];
  strengths: string[];
  weaknesses: string[];
  suggestions: Array<{
    title: string;
    detail: string;
    priority: 'High' | 'Medium' | 'Low';
  }>;
  experienceHighlights: string[];
}

export type MatchRequirementStatus =
  | 'match'
  | 'partial'
  | 'missing'
  | 'not_specified';

export interface EvaluatedRequirement {
  item: string;
  status: MatchRequirementStatus;
  evidence: string;
}

export interface MatchCategoryBreakdown {
  key:
    | 'requiredSkills'
    | 'preferredSkills'
    | 'educationAndExperience'
    | 'additionalQualifications';
  label: string;
  baseWeight: number;
  appliedWeight: number;
  score: number;
  weightedPoints: number;
  applicable: boolean;
  matchCount: number;
  partialCount: number;
  missingCount: number;
  notSpecifiedCount: number;
  items: EvaluatedRequirement[];
}

export interface JobMatchResult {
  roleTitle: string;
  compatibilityScore: number;
  fitLabel: 'Strong Match' | 'Good Match' | 'Partial Match' | 'Needs Preparation';
  scoreSummary: string;
  scoreFormula: string;
  scoreBreakdown: MatchCategoryBreakdown[];
  matchingSkills: string[];
  partialMatches: string[];
  missingSkills: string[];
  notSpecifiedItems?: string[];
  explanation: string;
  recommendations: string[];
}

export interface WeeklyPlanItem {
  week: number;
  title: string;
  goal: string;
  tasks: string[];
  deliverable?: string;
}

export interface RoadmapStage {
  month: number;
  title: string;
  focus: string;
  weeksLabel: string;
  milestone: string;
  weeks: WeeklyPlanItem[];
}

export interface SkillToImprove {
  skill: string;
  priority: 'High' | 'Medium' | 'Low';
  reason: string;
  timeframe: string;
}

export interface CareerAdviceResult {
  headline: string;
  recommendation: string;
  cvGroundedNote: string;
  documentedCvSkills?: string[];
  roadmapStages: RoadmapStage[];
  skillsToImprove: SkillToImprove[];
  projectIdeas: Array<{
    title: string;
    description: string;
  }>;
  summary?: string;
  careerPathways?: Array<{
    title: string;
    fitReason: string;
    typicalEntryRoles: string[];
  }>;
  prioritySkills?: Array<{
    skill: string;
    reason: string;
    timeframe: string;
  }>;
  actionPlan?: Array<{
    step: string;
    phase: string;
    description: string;
  }>;
}

export interface InterviewQuestion {
  id: string;
  category: 'Behavioral' | 'Technical' | 'Role-Specific' | 'Situational';
  question: string;
  whatInterviewersLookFor: string;
  tip: string;
}

export interface InterviewQuestionsResult {
  position: string;
  level: string;
  overview: string;
  questions: InterviewQuestion[];
}

export type InterviewMode = 'practice' | 'mock';

export interface InterviewCriterionFeedback {
  rating: 'Strong' | 'Adequate' | 'Needs Work';
  comment: string;
}

export interface InterviewFeedbackResult {
  score: number;
  scoreExplanation: string;
  verdict: 'Strong Answer' | 'Solid Foundation' | 'Needs More Detail';
  criteria?: {
    technicalAccuracy: InterviewCriterionFeedback;
    structure: InterviewCriterionFeedback;
    clarity: InterviewCriterionFeedback;
    relevance: InterviewCriterionFeedback;
  };
  overallFeedback: string;
  strengths: string[];
  improvements: string[];
  sampleImprovedAnswer: string;
  needsRealExample?: boolean;
  realExamplePrompt?: string;
}

export interface InterviewSummaryResult {
  averageScore: number;
  answeredCount: number;
  totalQuestions: number;
  performanceLabel: 'Interview Ready' | 'Solid Progress' | 'Keep Practicing';
  summary: string;
  keyStrengths: string[];
  improvementPriorities: Array<{
    title: string;
    action: string;
  }>;
}

export type AgentToolName =
  | 'analyze_cv'
  | 'match_job'
  | 'generate_career_advice'
  | 'generate_interview_questions';

export interface AgentToolExecution {
  name: AgentToolName;
  label: string;
  summary: string;
  arguments: Record<string, unknown>;
  data:
    | CvAnalysisResult
    | JobMatchResult
    | CareerAdviceResult
    | InterviewQuestionsResult
    | null;
  error?: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  toolsExecuted?: AgentToolExecution[];
  isError?: boolean;
}
