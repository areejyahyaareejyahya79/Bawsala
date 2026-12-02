import "dotenv/config";
import express from "express";
import { GoogleGenAI } from "@google/genai";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const projectRoot = fileURLToPath(
  new URL("../", import.meta.url)
);

if (!process.env.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is missing. Check the .env file.");
}

const prompt = await readFile(
  new URL("../agent-prompt.txt", import.meta.url),
  "utf8"
);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

app.use(express.json({ limit: "64kb" }));

app.get("/api/health", (req, res) => {
  console.log("[HEALTH] Health check received");

  res.json({
    success: true,
    message: "Bosla Backend is running."
  });
});

app.post("/api/chat", async (req, res) => {
  console.log("[CHAT] Request received");

  const { message, studentData, conversationHistory } = req.body || {};

  if (!message || typeof message !== "string" || !message.trim()) {
    console.log("[CHAT] Invalid message");

    return res.status(400).json({
      error: "Message cannot be empty."
    });
  }

  try {
    const history = Array.isArray(conversationHistory)
      ? conversationHistory
          .filter(item =>
            item &&
            typeof item.content === "string" &&
            ["user", "assistant"].includes(item.role)
          )
          .slice(-20)
          .map(item => ({
            role: item.role === "assistant" ? "model" : "user",
            parts: [{ text: item.content }]
          }))
      : [];

    const lastMessage = history[history.length - 1];

    if (
      !lastMessage ||
      lastMessage.role !== "user" ||
      lastMessage.parts[0].text !== message.trim()
    ) {
      history.push({
        role: "user",
        parts: [{ text: message.trim() }]
      });
    }

    console.log("[CHAT] Sending request to Gemini...");
    console.log("[CHAT] History messages:", history.length);
console.time("[CHAT] Gemini response time");
    
const delays = [2000, 5000, 10000];
let response;

for (let attempt = 0; ; attempt++) {
  try {
    response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: history,
      config: {
        systemInstruction:
          prompt +
          "\n\nبيانات الطالب:\n" +
          JSON.stringify(studentData || {})
      }
    });

    break;

  } catch (error) {
    if (error?.status !== 503 || attempt >= delays.length) {
      throw error;
    }

    console.warn(
      `Gemini مشغول، إعادة المحاولة بعد ${delays[attempt] / 1000} ثوانٍ`
    );

    await new Promise(resolve =>
      setTimeout(resolve, delays[attempt])
    );
  }
}

const reply = response.text;

console.timeEnd("[CHAT] Gemini response time");
    if (!reply) {
      throw new Error("Empty AI response.");
    }

    console.log("[CHAT] Gemini response received successfully");

    return res.json({ reply });

  } catch (error) {
    console.error("[CHAT] Gemini request failed:");
    console.error("Name:", error?.name);
    console.error("Message:", error?.message);
    console.error("Status:", error?.status);
    console.error("Details:", error);

    return res.status(500).json({
      error: "تعذر الحصول على رد من مرشد بوصلة."
    });
  }
});

const publicFiles = new Set([
  "index.html",
  "app.js",
  "assessment.js",
  "majors.js",
  "matching.js",
  "recommendations.js",
  "agent.js",
  "chat.js",
  "style.css"
]);

app.use((req, res, next) => {
  if (!["GET", "HEAD"].includes(req.method)) {
    return next();
  }

  const pathname = new URL(
    req.originalUrl,
    "http://localhost"
  ).pathname;

  const fileName = pathname.replace(/^\/+/, "");

  const allowed =
    pathname === "/" ||
    publicFiles.has(fileName) ||
    pathname.startsWith("/assets/");

  if (!allowed) {
    return res.status(404).send("Not Found");
  }

  express.static(projectRoot, {
    dotfiles: "deny",
    index: "index.html"
  })(req, res, next);
});

app.listen(PORT, () => {
  console.log(`Bosla App running at http://localhost:${PORT}`);
});