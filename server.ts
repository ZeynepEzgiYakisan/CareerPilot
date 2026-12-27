import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { runCareerPilotAgent } from "./server/agent.ts";
import {
  analyzeCv,
  evaluateInterviewAnswer,
  extractPdfText,
  generateCareerAdvice,
  generateInterviewQuestions,
  matchJob,
  summarizeMockInterview,
} from "./server/careerTools.ts";
import { HttpError } from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const MAX_TEXT_LENGTH = 50000;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_PDF_BASE64_LENGTH = 10_000_000; // ~7.5MB binary PDF

function readString(value: unknown, maxLength = MAX_TEXT_LENGTH): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

async function createServer() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "12mb" }));

  // Basic security headers for API and HTML responses
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/cv/extract", async (req, res, next) => {
    try {
      const pdfBase64 = typeof req.body?.pdfBase64 === "string" ? req.body.pdfBase64.trim() : "";
      const fileName = readString(req.body?.fileName, 200);
      const mimeType = readString(req.body?.mimeType, 100);

      if (mimeType && mimeType !== "application/pdf") {
        throw new HttpError(400, "Only PDF files are supported for CV extraction.");
      }
      if (!pdfBase64) {
        throw new HttpError(400, "Missing PDF file content.");
      }
      if (pdfBase64.length > MAX_PDF_BASE64_LENGTH) {
        throw new HttpError(413, "The uploaded PDF is too large. Please upload a PDF under 7 MB.");
      }
      if (!/^[A-Za-z0-9+/=]+$/.test(pdfBase64)) {
        throw new HttpError(400, "Invalid PDF encoding received.");
      }

      const text = await extractPdfText(pdfBase64, fileName);
      res.json({ text, fileName: fileName || "uploaded-cv.pdf" });
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/cv/analyze", async (req, res, next) => {
    try {
      const cvText = readString(req.body?.cvText, MAX_TEXT_LENGTH);
      const result = await analyzeCv(cvText);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/job/match", async (req, res, next) => {
    try {
      const cvText = readString(req.body?.cvText, MAX_TEXT_LENGTH);
      const jobDescription = readString(req.body?.jobDescription, 30000);
      const result = await matchJob(cvText, jobDescription);
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/career/advice", async (req, res, next) => {
    try {
      const goals = readString(req.body?.goals, MAX_MESSAGE_LENGTH);
      const currentMajor = readString(req.body?.currentMajor, 200);
      const experienceLevel = readString(req.body?.experienceLevel, 200);
      const cvText = readString(req.body?.cvText, 20000);
      const result = await generateCareerAdvice({
        goals,
        currentMajor: currentMajor || undefined,
        experienceLevel: experienceLevel || undefined,
        cvText: cvText || undefined,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/interview/questions", async (req, res, next) => {
    try {
      const position = readString(req.body?.position, 200);
      const level = readString(req.body?.level, 120);
      const focusArea = readString(req.body?.focusArea, 120);
      const cvText = readString(req.body?.cvText, 12000);
      const result = await generateInterviewQuestions({
        position,
        level: level || undefined,
        focusArea: focusArea || undefined,
        cvText: cvText || undefined,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/interview/feedback", async (req, res, next) => {
    try {
      const position = readString(req.body?.position, 200);
      const question = readString(req.body?.question, 1000);
      const answer = readString(req.body?.answer, 8000);

      if (!position || !question) {
        throw new HttpError(400, "Position and interview question are required.");
      }

      const result = await evaluateInterviewAnswer({ position, question, answer });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/interview/summary", async (req, res, next) => {
    try {
      const position = readString(req.body?.position, 200);
      const totalQuestions = Number(req.body?.totalQuestions) || 5;
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

      const items = rawItems
        .slice(0, 10)
        .filter((entry: unknown) => typeof entry === "object" && entry !== null)
        .map((entry: Record<string, unknown>) => ({
          question: readString(entry.question, 1000),
          category: readString(entry.category, 80) || "Interview",
          answer: readString(entry.answer, 4000),
          score: Number(entry.score) || 1,
          overallFeedback: readString(entry.overallFeedback, 1500),
        }))
        .filter((item: { question: string; answer: string }) => item.question && item.answer);

      if (!position) {
        throw new HttpError(400, "Position is required to summarize the interview.");
      }

      const result = await summarizeMockInterview({
        position,
        totalQuestions,
        items,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/agent", async (req, res, next) => {
    try {
      const message = readString(req.body?.message, MAX_MESSAGE_LENGTH);
      if (!message) {
        throw new HttpError(400, "Please enter a message for the CareerPilot assistant.");
      }

      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const history = rawHistory
        .slice(-10)
        .filter(
          (entry: unknown): entry is { role: "user" | "assistant"; text: string } =>
            typeof entry === "object" &&
            entry !== null &&
            ((entry as { role?: unknown }).role === "user" ||
              (entry as { role?: unknown }).role === "assistant") &&
            typeof (entry as { text?: unknown }).text === "string"
        )
        .map((entry: { role: "user" | "assistant"; text: string }) => ({
          role: entry.role,
          text: entry.text.slice(0, 2000),
        }));

      const cvText = readString(req.body?.cvText, MAX_TEXT_LENGTH);
      const lastJobDescription = readString(req.body?.lastJobDescription, 30000);

      const response = await runCareerPilotAgent({
        message,
        history,
        cvText: cvText || undefined,
        lastJobDescription: lastJobDescription || undefined,
      });

      res.json(response);
    } catch (error) {
      next(error);
    }
  });

  // Return clean JSON errors for all API routes
  app.use("/api", (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = error instanceof HttpError ? error.status : 500;
    const message =
      error instanceof HttpError
        ? error.message
        : error instanceof SyntaxError
          ? "Invalid request payload."
          : "An unexpected server error occurred. Please try again.";
    res.status(status).json({ error: message });
  });

  // Mount Vite middleware in dev or serve static dist/ in production
  const distPath = path.resolve(__dirname, "dist");
  if (!isProduction && fs.existsSync(path.resolve(__dirname, "vite.config.ts"))) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CareerPilot server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
