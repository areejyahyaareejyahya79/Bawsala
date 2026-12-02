import { sendMessage } from "./agent.js";

let conversationHistory = [];

// إرسال رسالة جديدة
export async function sendChatMessage(message, studentData = {}) {
  if (!message || !message.trim()) {
    return {
      success: false,
      reply: "يرجى كتابة رسالة أولاً."
    };
  }

  const cleanMessage = message.trim();
  const historyIndex = conversationHistory.length;

  conversationHistory.push({
    role: "user",
    content: cleanMessage
  });

  try {
    const reply = await sendMessage({
      message: cleanMessage,
      studentData,
      conversationHistory
    });

    conversationHistory.push({
      role: "assistant",
      content: reply
    });

    return {
      success: true,
      reply,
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
  studentData = {}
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

  // الاحتفاظ بنسخة من السجل لاستعادتها عند فشل الإرسال
  const previousHistory = [...conversationHistory];

  // حذف الرسالة القديمة وكل الرسائل التي تليها
  conversationHistory.splice(historyIndex);

  // إضافة الرسالة المعدّلة
  conversationHistory.push({
    role: "user",
    content: cleanMessage
  });

  try {
    const reply = await sendMessage({
      message: cleanMessage,
      studentData,
      conversationHistory
    });

    conversationHistory.push({
      role: "assistant",
      content: reply
    });

    return {
      success: true,
      reply,
      historyIndex
    };

  } catch (error) {
    // استعادة المحادثة السابقة إذا فشل الإرسال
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