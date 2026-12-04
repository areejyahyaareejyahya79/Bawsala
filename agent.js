export async function sendMessage({
  message,
  studentData = {},
  conversationHistory = [],
  onChunk = null
}) {
  if (!message || !message.trim()) {
    throw new Error("Message cannot be empty.");
  }

  try {
    const response = await fetch("/api/chat", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "Accept": "text/event-stream"
      },

      body: JSON.stringify({
        message,
        studentData,
        conversationHistory
      })
    });

    // معالجة أخطاء الخادم قبل بدء البث
    if (!response.ok) {
      let errorMessage = `Server error: ${response.status}`;

      try {
        const data = await response.json();
        errorMessage = data.error || errorMessage;
      } catch {
        // الاحتفاظ برسالة الخطأ الافتراضية
      }

      throw new Error(errorMessage);
    }

    if (!response.body) {
      throw new Error("Streaming is not supported by this response.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let currentEvent = "";
    let completeReply = "";
    let provider = null;
    let finished = false;

    function processEvent() {
      const lines = buffer.split("\n");

      buffer = lines.pop() || "";

      for (const line of lines) {
        const trimmed = line.trim();

        if (!trimmed) {
          currentEvent = "";
          continue;
        }

        if (trimmed.startsWith("event:")) {
          currentEvent = trimmed.slice(6).trim();
          continue;
        }

        if (!trimmed.startsWith("data:")) {
          continue;
        }

        const rawData = trimmed.slice(5).trim();

        if (!rawData) continue;

        let data;

        try {
          data = JSON.parse(rawData);
        } catch {
          continue;
        }

        if (currentEvent === "start") {
          provider = data.provider || null;
        }

        else if (currentEvent === "chunk") {
          const text = data.text || "";

          if (text) {
            completeReply += text;

            if (typeof onChunk === "function") {
              onChunk(text);
            }
          }
        }

        else if (currentEvent === "done") {
          finished = true;

          if (typeof data.reply === "string") {
            completeReply = data.reply;
          }

          provider = data.provider || provider;
        }

        else if (currentEvent === "stream_error") {
          throw new Error(
            data.error || "Streaming response failed."
          );
        }
      }
    }

    try {
      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, {
          stream: true
        });

        processEvent();
      }

      buffer += decoder.decode();

      // معالجة البيانات المتبقية
      if (buffer.trim()) {
        buffer += "\n\n";
        processEvent();
      }

    } finally {
      reader.releaseLock();
    }

    if (!finished || !completeReply.trim()) {
      throw new Error("Incomplete response from AI provider.");
    }

    return {
      success: true,
      reply: completeReply,
      provider
    };

  } catch (error) {
    console.error("Bosla Agent Error:", error);
    throw error;
  }
}
