
export async function sendMessage({
  message,
  studentData = {},
  conversationHistory = []
}) {
  if (!message || !message.trim()) {
    throw new Error("Message cannot be empty.");
  }

  try {
    const response = await fetch("/api/chat", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        message,
        studentData,
        conversationHistory
      })
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.reply) {
      throw new Error("Invalid response from server.");
    }

    return data.reply;

  } catch (error) {
    console.error("Bosla Agent Error:", error);
    throw error;
  }
}
