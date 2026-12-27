/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { CareerAdvisorView } from "./components/CareerAdvisorView";
import { CvAnalyzerView } from "./components/CvAnalyzerView";
import { DashboardView } from "./components/DashboardView";
import { InterviewCoachView } from "./components/InterviewCoachView";
import { JobMatcherView } from "./components/JobMatcherView";
import { Layout } from "./components/Layout";
import { useCareerStore } from "./hooks/useCareerStore";
import type {
  AgentToolExecution,
  CareerAdviceResult,
  CvAnalysisResult,
  InterviewQuestionsResult,
  JobMatchResult,
  NavPage,
} from "./types/career";

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>("dashboard");
  const {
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
  } = useCareerStore();

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Sync outputs produced by the central AI Agent straight into each dedicated page
  const handleAgentToolResult = (tool: AgentToolExecution) => {
    if (!tool.data) return;

    if (tool.name === "analyze_cv") {
      update("cvAnalysis", tool.data as CvAnalysisResult);
      if (typeof tool.arguments.cv_text === "string" && tool.arguments.cv_text.trim().length >= 40) {
        update("cvText", tool.arguments.cv_text.trim());
      }
    } else if (tool.name === "match_job") {
      update("jobMatch", tool.data as JobMatchResult);
      if (
        typeof tool.arguments.job_description === "string" &&
        tool.arguments.job_description.trim().length >= 25
      ) {
        update("jobDescription", tool.arguments.job_description.trim());
      }
    } else if (tool.name === "generate_career_advice") {
      setCareerAdvice(tool.data as CareerAdviceResult);
      if (typeof tool.arguments.goals === "string" && tool.arguments.goals.trim()) {
        update("careerGoals", tool.arguments.goals.trim());
      }
    } else if (tool.name === "generate_interview_questions") {
      setInterviewQuestions(tool.data as InterviewQuestionsResult);
    }
  };

  const hasCv = state.cvText.trim().length >= 40;

  return (
    <Layout
      activePage={activePage}
      onNavigate={handleNavigate}
      cvFileName={state.cvFileName}
      hasCv={hasCv}
    >
      {activePage === "dashboard" && (
        <DashboardView
          cvText={state.cvText}
          cvAnalysis={state.cvAnalysis}
          jobDescription={state.jobDescription}
          jobMatch={state.jobMatch}
          hasAdvice={state.careerAdvice !== null}
          hasQuestions={state.interviewQuestions !== null}
          agentMessages={state.agentMessages}
          onNavigate={handleNavigate}
          onAppendMessages={appendAgentMessages}
          onClearMessages={clearAgentMessages}
          onToolResult={handleAgentToolResult}
        />
      )}

      {activePage === "cv-analyzer" && (
        <CvAnalyzerView
          cvFileName={state.cvFileName}
          cvText={state.cvText}
          analysis={state.cvAnalysis}
          onChangeFileName={(name) => update("cvFileName", name)}
          onChangeText={(text) => update("cvText", text)}
          onAnalysisComplete={(res) => update("cvAnalysis", res)}
          onResetCv={resetCv}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === "job-matcher" && (
        <JobMatcherView
          cvFileName={state.cvFileName}
          cvText={state.cvText}
          jobDescription={state.jobDescription}
          result={state.jobMatch}
          onChangeJobDescription={(text) => update("jobDescription", text)}
          onMatchComplete={(res) => update("jobMatch", res)}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === "career-advisor" && (
        <CareerAdvisorView
          goals={state.careerGoals}
          currentMajor={state.currentMajor}
          experienceLevel={state.experienceLevel}
          cvText={state.cvText}
          advice={state.careerAdvice}
          completedTaskIds={state.completedRoadmapTasks}
          onToggleTask={toggleRoadmapTask}
          onChangeGoals={(val) => update("careerGoals", val)}
          onChangeMajor={(val) => update("currentMajor", val)}
          onChangeExperienceLevel={(val) => update("experienceLevel", val)}
          onAdviceComplete={setCareerAdvice}
        />
      )}

      {activePage === "interview-coach" && (
        <InterviewCoachView
          position={state.interviewPosition}
          level={state.interviewLevel}
          focus={state.interviewFocus}
          cvText={state.cvText}
          mode={state.interviewMode}
          mockIndex={state.mockCurrentIndex}
          questionsResult={state.interviewQuestions}
          answers={state.interviewAnswers}
          feedbackMap={state.interviewFeedback}
          summary={state.interviewSummary}
          onChangePosition={(val) => update("interviewPosition", val)}
          onChangeLevel={(val) => update("interviewLevel", val)}
          onChangeFocus={(val) => update("interviewFocus", val)}
          onChangeMode={(val) => update("interviewMode", val)}
          onChangeMockIndex={(idx) => update("mockCurrentIndex", idx)}
          onQuestionsComplete={setInterviewQuestions}
          onChangeAnswer={setInterviewAnswer}
          onFeedbackComplete={setInterviewFeedbackItem}
          onSummaryComplete={(sum) => update("interviewSummary", sum)}
          onRestartMock={restartMockInterview}
        />
      )}
    </Layout>
  );
}
