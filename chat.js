import { sendMessage } from "./agent.js";

let conversationHistory = [];


// إرسال رسالة جديدة مع استقبال الرد تدريجيًا
export async function sendChatMessage(
  message,
  studentData = {},
  onChunk = null
) {
  if (!message || !message.trim()) {
    return {
      success: false,
      reply: "يرجى كتابة رسالة أولاً."
    };
  }

  const cleanMessage = message.trim();
  const historyIndex = conversationHistory.length;

  let streamedReply = "";

  conversationHistory.push({
    role: "user",
    content: cleanMessage
  });

  try {
    const result = await sendMessage({
      message: cleanMessage,
      studentData,
      conversationHistory,

      onChunk: chunk => {
        streamedReply += chunk;

        if (typeof onChunk === "function") {
          onChunk(chunk);
        }
      }
    });

    conversationHistory.push({
      role: "assistant",
      content: result.reply
    });

    return {
      success: true,
      reply: result.reply,
      provider: result.provider,
      historyIndex
    };

  } catch (error) {
    conversationHistory.pop();

    console.error("Chat Error:", error);

    return {
      success: false,
      reply: "تعذر الاتصال بمرشد بوصلة. يرجى المحاولة مرة أخرى."
    };
  }
}


// تعديل رسالة سابقة وإعادة إرسالها
export async function editChatMessage(
  historyIndex,
  newMessage,
  studentData = {},
  onChunk = null
) {
  if (
    !Number.isInteger(historyIndex) ||
    historyIndex < 0 ||
    historyIndex >= conversationHistory.length ||
    conversationHistory[historyIndex]?.role !== "user"
  ) {
    return {
      success: false,
      reply: "تعذر العثور على الرسالة المطلوب تعديلها."
    };
  }

  if (!newMessage || !newMessage.trim()) {
    return {
      success: false,
      reply: "يرجى كتابة الرسالة المعدّلة أولاً."
    };
  }

  const cleanMessage = newMessage.trim();
  const previousHistory = [...conversationHistory];

  conversationHistory.splice(historyIndex);

  conversationHistory.push({
    role: "user",
    content: cleanMessage
  });

  try {
    const result = await sendMessage({
      message: cleanMessage,
      studentData,
      conversationHistory,
      onChunk
    });

    conversationHistory.push({
      role: "assistant",
      content: result.reply
    });

    return {
      success: true,
      reply: result.reply,
      provider: result.provider,
      historyIndex
    };

  } catch (error) {
    conversationHistory = previousHistory;

    console.error("Edit Message Error:", error);

    return {
      success: false,
      reply: "تعذر إرسال الرسالة المعدّلة. لم يتم تغيير المحادثة السابقة."
    };
  }
}


// إعادة ضبط المحادثة
export function resetChat() {
  conversationHistory = [];
}
