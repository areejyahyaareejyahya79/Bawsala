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

// مفاتيح مزودي الذكاء الاصطناعي
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GROQ_API_KEY = process.env.Groq_API_Key;
const OPENROUTER_API_KEY = process.env.OpenRouter_API_Key;

// إعدادات الوقت
const FIRST_CHUNK_TIMEOUT = 12000;
const PROVIDER_REQUEST_TIMEOUT = 60000;

if (!GEMINI_API_KEY && !GROQ_API_KEY && !OPENROUTER_API_KEY) {
  throw new Error("No AI provider API key is configured.");
}

const prompt = await readFile(
  new URL("../agent-prompt.txt", import.meta.url),
  "utf8"
);

const ai = GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: GEMINI_API_KEY })
  : null;

app.use(express.json({ limit: "64kb" }));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Bosla Backend is running."
  });
});

// تجهيز سجل المحادثة
function buildHistory(conversationHistory, message) {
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
    lastMessage.parts[0].text !== message
  ) {
    history.push({
      role: "user",
      parts: [{ text: message }]
    });
  }

  return history;
}

// تعليمات المرشد وبيانات الطالب
function buildSystemPrompt(studentData) {
  return (
    prompt +
    "\n\nبيانات الطالب:\n" +
    JSON.stringify(studentData || {})
  );
}

// تحويل المحادثة إلى صيغة Groq وOpenRouter
function buildCompatibleMessages(history, systemPrompt) {
  return [
    {
      role: "system",
      content: systemPrompt
    },
    ...history.map(item => ({
      role: item.role === "model" ? "assistant" : "user",
      content: item.parts.map(part => part.text || "").join("\n")
    }))
  ];
}

// انتظار أول جزء من الرد بمهلة محددة
function nextWithTimeout(iterator, timeout) {
  let timer;

  return Promise.race([
    iterator.next(),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error("First response chunk timed out."));
      }, timeout);
    })
  ]).finally(() => {
    clearTimeout(timer);
  });
}

// استخراج النص من استجابة النماذج
function extractContent(content) {
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    return content.map(part =>
      typeof part === "string"
        ? part
        : part?.text || ""
    ).join("");
  }

  return "";
}

// بث استجابة Groq وOpenRouter
async function* readCompatibleStream(response, controller) {
  if (!response.body) {
    throw new Error("Provider returned an empty response stream.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();

        if (!trimmed.startsWith("data:")) continue;

        const data = trimmed.slice(5).trim();

        if (!data || data === "[DONE]") continue;

        let parsed;

        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }

        if (parsed.error) {
          throw new Error(
            parsed.error.message || "Provider streaming error."
          );
        }

        const content =
          parsed.choices?.[0]?.delta?.content;

        const text = extractContent(content);

        if (text) {
          yield text;
        }
      }
    }

    buffer += decoder.decode();

    if (buffer.trim().startsWith("data:")) {
      const data = buffer.trim().slice(5).trim();

      if (data && data !== "[DONE]") {
        try {
          const parsed = JSON.parse(data);

          const content =
            parsed.choices?.[0]?.delta?.content;

          const text = extractContent(content);

          if (text) yield text;
        } catch {
          // تجاهل الجزء الأخير غير المكتمل
        }
      }
    }

  } finally {
    try {
      await reader.cancel();
    } catch {
      // قد يكون القارئ مغلقًا بالفعل
    }

    reader.releaseLock();
  }
}

// إنشاء اتصال بث مع Groq أو OpenRouter
async function openCompatibleStream({
  url,
  apiKey,
  model,
  messages,
  extraHeaders = {}
}) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, PROVIDER_REQUEST_TIMEOUT);

  try {
    const response = await fetch(url, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        ...extraHeaders
      },

      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        stream: true
      }),

      signal: controller.signal
    });

    if (!response.ok) {
      const errorText = await response.text();

      let errorData;

      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = {};
      }

      throw new Error(
        errorData?.error?.message ||
        errorText ||
        `Provider returned HTTP ${response.status}`
      );
    }

    const iterator = readCompatibleStream(
      response,
      controller
    )[Symbol.asyncIterator]();

    return {
      iterator,

      cancel: async () => {
        controller.abort();
        clearTimeout(timeout);

        try {
          await iterator.return();
        } catch {
          // تجاهل أخطاء الإلغاء
        }
      },

      cleanup: () => clearTimeout(timeout)
    };

  } catch (error) {
    clearTimeout(timeout);
    controller.abort();
    throw error;
  }
}

// الوكيل الأول: Gemini
async function openGeminiStream(history, systemPrompt) {
  if (!ai) {
    throw new Error("Gemini API key is not configured.");
  }

  const stream = await ai.models.generateContentStream({
    model: "gemini-3.8-flash",
    contents: history,
    config: {
      systemInstruction: systemPrompt
    }
  });

  const iterator = stream[Symbol.asyncIterator]();

  const textIterator = (async function* () {
    while (true) {
      const result = await iterator.next();

      if (result.done) break;

      const text = result.value?.text;

      if (text) {
        yield text;
      }
    }
  })();

  const textStreamIterator = textIterator[Symbol.asyncIterator]();

  return {
    iterator: textStreamIterator,

    cancel: async () => {
      try {
        await textStreamIterator.return();
      } catch {
        // تجاهل أخطاء الإلغاء
      }
    }
  };
}

// الوكيل الثاني: Groq
async function openGroqStream(messages) {
  if (!GROQ_API_KEY) {
    throw new Error("Groq API key is not configured.");
  }

  return openCompatibleStream({
    url: "https://api.groq.com/openai/v1/chat/completions",
    apiKey: GROQ_API_KEY,
    model: "openai/gpt-oss-120b",
    messages
  });
}

// الوكيل الثالث: OpenRouter
async function openOpenRouterStream(messages) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OpenRouter API key is not configured.");
  }

  return openCompatibleStream({
    url: "https://openrouter.ai/api/v1/chat/completions",
    apiKey: OPENROUTER_API_KEY,
    model: "openrouter/free",
    messages,

    extraHeaders: {
      "HTTP-Referer": "https://bawsala-svvc.onrender.com",
      "X-Title": "Bawsala"
    }
  });
}

// إرسال أجزاء الرد إلى الواجهة
function sendEvent(res, event, data) {
  if (res.destroyed || res.writableEnded) return;

  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// استقبال رسائل المرشد
app.post("/api/chat", async (req, res) => {
  console.log("[CHAT] Request received");

  const {
    message,
    studentData,
    conversationHistory
  } = req.body || {};

  if (
    typeof message !== "string" ||
    !message.trim()
  ) {
    return res.status(400).json({
      success: false,
      error: "Message cannot be empty."
    });
  }

  const cleanMessage = message.trim();

  const history = buildHistory(
    conversationHistory,
    cleanMessage
  );

  const systemPrompt = buildSystemPrompt(studentData);

  const compatibleMessages = buildCompatibleMessages(
    history,
    systemPrompt
  );

  // ترتيب الوكلاء محفوظ
  const providers = [
    {
      name: "Gemini",
      available: Boolean(GEMINI_API_KEY),
      open: () => openGeminiStream(history, systemPrompt)
    },
    {
      name: "Groq",
      available: Boolean(GROQ_API_KEY),
      open: () => openGroqStream(compatibleMessages)
    },
    {
      name: "OpenRouter",
      available: Boolean(OPENROUTER_API_KEY),
      open: () => openOpenRouterStream(compatibleMessages)
    }
  ];

  let selectedStream = null;
  let selectedProvider = null;
  let firstChunk = null;

  // تجربة الوكلاء حتى وصول أول جزء حقيقي
  for (const provider of providers) {
    if (!provider.available) {
      console.log(
        `[CHAT] ${provider.name} skipped: no API key`
      );
      continue;
    }

    let stream = null;

    try {
      console.log(`[CHAT] Trying ${provider.name}...`);

      stream = await provider.open();

      let result;

      while (true) {
        result = await nextWithTimeout(
          stream.iterator,
          FIRST_CHUNK_TIMEOUT
        );

        if (result.done) {
          throw new Error("Provider returned an empty response.");
        }

        if (
          typeof result.value === "string" &&
          result.value.length > 0
        ) {
          break;
        }
      }

      selectedStream = stream;
      selectedProvider = provider.name;
      firstChunk = result.value;

      break;

    } catch (error) {
      console.error(
        `[CHAT] ${provider.name} failed before response.`,
        error?.message || error
      );

      if (stream?.cancel) {
        await stream.cancel();
      }

      stream?.cleanup?.();
    }
  }

  // لم ينجح أي وكيل
  if (!selectedStream) {
    console.error("[CHAT] All AI providers failed.");

    return res.status(503).json({
      success: false,
      error: "تعذر الحصول على رد من مرشد بوصلة. يرجى المحاولة مرة أخرى."
    });
  }

  console.log(
    `[CHAT] ${selectedProvider} started responding.`
  );

  // بدء استجابة البث
  res.status(200);

  res.setHeader(
    "Content-Type",
    "text/event-stream; charset=utf-8"
  );

  res.setHeader(
    "Cache-Control",
    "no-cache, no-transform"
  );

  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  res.flushHeaders?.();

  sendEvent(res, "start", {
    provider: selectedProvider
  });

  let completeReply = firstChunk;
  let disconnected = false;

  const handleDisconnect = () => {
    if (!res.writableEnded) {
      disconnected = true;
    }
  };

  res.on("close", handleDisconnect);

  try {
    // إرسال أول جزء فورًا
    sendEvent(res, "chunk", {
      text: firstChunk
    });

    // إرسال بقية الإجابة تدريجيًا
    while (true) {
      if (disconnected || res.destroyed) break;

      const result = await selectedStream.iterator.next();

      if (result.done) break;

      if (
        typeof result.value !== "string" ||
        !result.value
      ) {
        continue;
      }

      completeReply += result.value;

      sendEvent(res, "chunk", {
        text: result.value
      });
    }

    if (!disconnected && !res.destroyed) {
      if (!completeReply.trim()) {
        throw new Error("Empty AI response.");
      }

      sendEvent(res, "done", {
        success: true,
        provider: selectedProvider,
        reply: completeReply
      });

      console.log(
        `[CHAT] ${selectedProvider} completed successfully.`
      );

      res.end();
    }

  } catch (error) {
    console.error(
      `[CHAT] Streaming error from ${selectedProvider}:`,
      error?.message || error
    );

    if (!disconnected && !res.destroyed) {
      sendEvent(res, "stream_error", {
        success: false,
        error: "انقطع الاتصال أثناء كتابة الرد. يرجى المحاولة مرة أخرى."
      });

      res.end();
    }

  } finally {
    res.off("close", handleDisconnect);

    if (selectedStream?.cancel) {
      await selectedStream.cancel();
    }

    selectedStream?.cleanup?.();
  }
});

// الملفات العامة للتطبيق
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
  console.log(
    `Bosla App running at http://localhost:${PORT}`
  );
});
