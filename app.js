/**
 * بوصلة - اكتشف مسارك
 * إدارة الواجهة والتقييم والتوصيات ومحادثة الوكيل الذكي
 */

import {
  interestTypes,
  answerOptions,
  questions,
  calculateResults
} from "./assessment.js";

import majors from "./majors.js";

import {
  getRecommendations
} from "./recommendations.js";

import {
  sendChatMessage,
  editChatMessage
} from "./chat.js";


const BawsalaUI = (() => {

  const state = {
    user: null,
    questions: [],
    currentIndex: 0,
    userAnswers: {},
    assessmentResults: null,
    recommendations: [],
    results: null,
    isWaitingForAgent: false,
    editingHistoryIndex: null,
    editingMessageElement: null
  };


  // 1. التنقل بين الشاشات

  function navigateTo(screenId) {
    document.querySelectorAll(".screen").forEach(screen => {
      screen.classList.remove("active");
    });

    const target = document.getElementById(screenId);

    if (target) {
      target.classList.add("active");
    }
  }


  // 2. تجهيز الأسئلة وإظهارها

  function setQuestions(questionsArray) {
    if (!Array.isArray(questionsArray) || questionsArray.length === 0) {
      throw new Error("لا توجد أسئلة متاحة.");
    }

    state.questions = [...questionsArray];

    for (let i = state.questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [state.questions[i], state.questions[j]] =
        [state.questions[j], state.questions[i]];
    }

    state.currentIndex = 0;
    state.userAnswers = {};

    document.getElementById("quiz-empty-state").style.display = "none";
    document.getElementById("quiz-active-container").style.display = "block";
    document.getElementById("quiz-footer").style.display = "grid";

    renderCurrentQuestion();
  }


  // 3. عرض السؤال الحالي

  function renderCurrentQuestion() {
    const total = state.questions.length;
    const question = state.questions[state.currentIndex];

    if (!question) return;

    const percent = Math.round(
      ((state.currentIndex + 1) / total) * 100
    );

    document.getElementById("question-counter").textContent =
      `السؤال ${state.currentIndex + 1} من ${total}`;

    document.getElementById("progress-percent").textContent =
      `${percent}%`;

    document.getElementById("progress-fill").style.width =
      `${percent}%`;

    document.getElementById("question-category").textContent =
      interestTypes[question.type] || "تحليل الميول";

    document.getElementById("question-text").textContent =
      question.text;

    document.getElementById("question-text").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    const optionsList = document.getElementById("options-list");

    optionsList.innerHTML = "";

    answerOptions.forEach(option => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "option-item";
      button.textContent = option.label;

      if (state.userAnswers[question.id] === option.value) {
        button.classList.add("selected");
      }

      button.addEventListener("click", () => {
        state.userAnswers[question.id] = option.value;
        renderCurrentQuestion();
      });

      optionsList.appendChild(button);
    });

    const previousButton = document.getElementById("btn-prev-q");

    previousButton.disabled = state.currentIndex === 0;

    const nextButton = document.getElementById("btn-next-q");

    nextButton.disabled =
      state.userAnswers[question.id] === undefined;

    nextButton.textContent =
      state.currentIndex === total - 1
        ? "إرسال التحليل"
        : "التالي";
  }


  // 4. عرض درجات الميول الستة بترتيب تنازلي

  function renderTraits(scores) {
    const traitsBox = document.getElementById("traits-container");

    traitsBox.innerHTML = "";

    const sortedTraits = Object.entries(interestTypes)
      .map(([code, name]) => ({
        code,
        name,
        score: scores[code]
      }))
      .sort((a, b) => b.score - a.score);

    sortedTraits.forEach(trait => {
      const percentage = Math.round((trait.score / 20) * 100);

      const row = document.createElement("div");
      row.className = "trait-row";

      const top = document.createElement("div");
      top.className = "trait-top";

      const traitName = document.createElement("span");
      traitName.textContent = trait.name;

      const traitScore = document.createElement("span");
      traitScore.textContent = `${trait.score} من 20`;

      top.append(traitName, traitScore);

      const track = document.createElement("div");
      track.className = "progress-track";

      const fill = document.createElement("div");
      fill.className = "progress-fill";
      fill.style.width = `${percentage}%`;

      track.appendChild(fill);
      row.append(top, track);
      traitsBox.appendChild(row);
    });
  }


  // 5. عرض التخصصات المقترحة

  function renderMajors(recommendations) {
    const majorsList = document.getElementById("majors-container");

    majorsList.innerHTML = "";

    recommendations.slice(0, 5).forEach((major, index) => {
      const card = document.createElement("div");
      card.className = "major-card";

      const header = document.createElement("div");
      header.className = "major-header";

      const title = document.createElement("h4");
      title.textContent = `${index + 1}. ${major.name}`;

      const badge = document.createElement("span");
      badge.className = "match-badge";
      badge.textContent =
        `مؤشر التوافق: ${major.matchPercentage}/100`;

      header.append(title, badge);
      card.appendChild(header);

      if (Array.isArray(major.reasons) && major.reasons.length > 0) {
        const reasonsTitle = document.createElement("p");
        reasonsTitle.textContent = "لماذا ظهر هذا التخصص؟";
        card.appendChild(reasonsTitle);

        const reasonsList = document.createElement("ul");

        major.reasons.forEach(reason => {
          const item = document.createElement("li");
          item.textContent = reason;
          reasonsList.appendChild(item);
        });

        card.appendChild(reasonsList);
      }

      if (
        Array.isArray(major.skillsToDevelop) &&
        major.skillsToDevelop.length > 0
      ) {
        const skillsTitle = document.createElement("p");
        skillsTitle.textContent = "مهارات يمكنك تطويرها:";
        card.appendChild(skillsTitle);

        const skillsList = document.createElement("ul");

        major.skillsToDevelop.forEach(skill => {
          const item = document.createElement("li");
          item.textContent = skill;
          skillsList.appendChild(item);
        });

        card.appendChild(skillsList);
      }

      majorsList.appendChild(card);
    });
  }


  // 6. عرض النتائج

  function renderResults() {
    if (!state.assessmentResults) return;

    const topInterests = state.assessmentResults.topInterests;

    const names = topInterests
      .map(interest => interest.name)
      .join("، ");

    document.getElementById("result-profile-title").textContent =
      "ميولك الأبرز: " + names;

    document.getElementById("result-profile-desc").textContent =
      "تعكس نتائجك أبرز الميول التي ظهرت من إجاباتك. يمكنك الاستفادة منها في استكشاف التخصصات المناسبة لاهتماماتك.";

    renderTraits(state.assessmentResults.scores);
    renderMajors(state.recommendations);

    document.getElementById("results-empty-state").style.display = "none";

    document.getElementById("results-active-container").style.display =
      "block";

    document.getElementById("results-footer").style.display = "block";

    navigateTo("screen-results");
  }


  // 7. حساب النتائج والتوصيات

  function submitAssessment() {
    try {
      state.assessmentResults = calculateResults(state.userAnswers);

      state.recommendations = getRecommendations(
        state.assessmentResults.scores,
        majors
      );

      if (state.recommendations.length === 0) {
        throw new Error("تعذر استخراج التخصصات المقترحة.");
      }

      state.results = {
        scores: state.assessmentResults.scores,
        topInterests: state.assessmentResults.topInterests,
        recommendations: state.recommendations
      };

      renderResults();

    } catch (error) {
      alert("حدث خطأ أثناء تحليل الإجابات: " + error.message);
      console.error(error);
    }
  }


  // 8. أيقونات الرسائل

  const copyIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="8" y="8" width="12" height="12" rx="2"></rect>
      <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"></path>
    </svg>
  `;

  const checkIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12 4 4L19 6"></path>
    </svg>
  `;

  const editIcon = `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20h9"></path>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>
    </svg>
  `;


  // 9. نسخ محتوى الرسالة

  async function copyChatMessage(text, button) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textArea = document.createElement("textarea");

        textArea.value = text;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        textArea.style.pointerEvents = "none";

        document.body.appendChild(textArea);
        textArea.select();

        const copied = document.execCommand("copy");

        textArea.remove();

        if (!copied) {
          throw new Error("Copy operation failed.");
        }
      }

      button.innerHTML = checkIcon;
      button.classList.add("copied");
      button.title = "تم النسخ";

    } catch (error) {
      console.error("Copy Error:", error);

      button.textContent = "!";
      button.classList.add("copy-error");
      button.title = "تعذر النسخ";
    }

    setTimeout(() => {
      button.innerHTML = copyIcon;
      button.classList.remove("copied", "copy-error");
      button.title = "نسخ الرسالة";
    }, 1800);
  }


  // 10. تفعيل وضع تعديل الرسالة

  function startEditingMessage(messageElement) {
    if (state.isWaitingForAgent) return;

    const historyIndex = Number(messageElement.dataset.historyIndex);

    if (!Number.isInteger(historyIndex) || historyIndex < 0) {
      return;
    }

    const messageText = messageElement.querySelector(".message-text");

    if (!messageText) return;

    const input = document.getElementById("chat-input");

    state.editingHistoryIndex = historyIndex;
    state.editingMessageElement = messageElement;

    input.value = messageText.textContent;
    input.focus();

    showEditNotice();

    const chatBox = document.getElementById("chat-messages");

    chatBox.scrollTop = chatBox.scrollHeight;
  }


  // 11. إظهار إشعار وضع التعديل

  function showEditNotice() {
    let notice = document.getElementById("chat-edit-notice");

    if (!notice) {
      notice = document.createElement("div");
      notice.id = "chat-edit-notice";
      notice.className = "chat-edit-notice";

      const label = document.createElement("span");
      label.className = "chat-edit-label";
      label.textContent = "تعديل الرسالة";

      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "chat-edit-cancel";
      cancelButton.textContent = "إلغاء";

      cancelButton.addEventListener("click", cancelEditingMessage);

      notice.append(label, cancelButton);

      const chatForm = document.getElementById("chat-form");
      chatForm.parentNode.insertBefore(notice, chatForm);
    }

    notice.style.display = "flex";
  }


  // 12. إلغاء تعديل الرسالة

  function cancelEditingMessage() {
    if (state.isWaitingForAgent) return;

    state.editingHistoryIndex = null;
    state.editingMessageElement = null;

    const input = document.getElementById("chat-input");

    input.value = "";

    const notice = document.getElementById("chat-edit-notice");

    if (notice) {
      notice.style.display = "none";
    }

    input.focus();
  }


  // 13. إضافة الرسائل إلى المحادثة

  function appendChatMessage(sender, text) {
    const chatBox = document.getElementById("chat-messages");

    const message = document.createElement("div");

    message.className =
      sender === "user" ? "message user" : "message agent";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    const messageText = document.createElement("span");
    messageText.className = "message-text";
    messageText.textContent = text;

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-message-btn";
    copyButton.innerHTML = copyIcon;
    copyButton.title = "نسخ الرسالة";
    copyButton.setAttribute("aria-label", "نسخ محتوى الرسالة");

    copyButton.addEventListener("click", () => {
      copyChatMessage(messageText.textContent, copyButton);
    });

    bubble.appendChild(copyButton);

    if (sender === "user") {
      const editButton = document.createElement("button");

      editButton.type = "button";
      editButton.className = "edit-message-btn";
      editButton.innerHTML = editIcon;
      editButton.title = "تعديل الرسالة";
      editButton.setAttribute("aria-label", "تعديل الرسالة");

      editButton.addEventListener("click", () => {
        startEditingMessage(message);
      });

      bubble.appendChild(editButton);
    }

    bubble.appendChild(messageText);
    message.appendChild(bubble);

    chatBox.appendChild(message);

    chatBox.scrollTop = chatBox.scrollHeight;

    return message;
  }


  // 14. تحديث رسالة بعد نجاح تعديلها

  function updateEditedMessage(messageElement, newText) {
    if (!messageElement) return;

    const chatBox = document.getElementById("chat-messages");

    const messageText = messageElement.querySelector(".message-text");

    if (messageText) {
      messageText.textContent = newText;
    }

    let nextMessage = messageElement.nextElementSibling;

    while (nextMessage) {
      const current = nextMessage;
      nextMessage = nextMessage.nextElementSibling;
      current.remove();
    }

    chatBox.scrollTop = chatBox.scrollHeight;
  }


  // 15. إظهار مؤشر انتظار رد المرشد

  function showTypingIndicator() {
    const chatBox = document.getElementById("chat-messages");

    removeTypingIndicator();

    const indicator = document.createElement("div");
    indicator.id = "agent-typing-indicator";
    indicator.className = "message agent typing-message";

    const bubble = document.createElement("div");
    bubble.className = "bubble typing-bubble";

    const label = document.createElement("span");
    label.className = "typing-label";
    label.textContent = "مرشد بوصلة يكتب";

    const dots = document.createElement("span");
    dots.className = "typing-dots";
    dots.setAttribute("aria-label", "جارٍ كتابة الرد");

    for (let i = 0; i < 3; i++) {
      const dot = document.createElement("span");
      dot.className = "typing-dot";
      dots.appendChild(dot);
    }

    bubble.append(label, dots);
    indicator.appendChild(bubble);

    chatBox.appendChild(indicator);
    chatBox.scrollTop = chatBox.scrollHeight;
  }


  // 16. إزالة مؤشر انتظار رد المرشد

  function removeTypingIndicator() {
    const indicator = document.getElementById("agent-typing-indicator");

    if (indicator) {
      indicator.remove();
    }
  }


  // 17. تحديث حالة زر الإرسال

  function updateChatSendButton() {
    const sendButton = document.querySelector("#chat-form button");

    if (!sendButton) return;

    sendButton.disabled = state.isWaitingForAgent;

    sendButton.title = state.isWaitingForAgent
      ? "انتظر حتى يكتمل رد المرشد"
      : "إرسال الرسالة";
  }


  // 18. تجهيز بيانات الطالب للوكيل

  function getChatStudentData() {
    return {
      user: state.user
        ? {
            name: state.user.name,
            stage: state.user.stage
          }
        : null,

      assessmentResults: state.assessmentResults,

      recommendations: state.recommendations
    };
  }


  // 19. إرسال رسالة جديدة أو رسالة معدّلة مع البث التدريجي

  async function handleChatSubmit(event) {
    event.preventDefault();

    if (state.isWaitingForAgent) return;

    const input = document.getElementById("chat-input");
    const message = input.value.trim();

    if (!message) return;

    const isEditing = state.editingHistoryIndex !== null;

    const editedElement = state.editingMessageElement;
    const editedIndex = state.editingHistoryIndex;

    state.isWaitingForAgent = true;
    updateChatSendButton();

    input.value = "";

    showTypingIndicator();

    // عنصر الرد الذي ستصل إليه أجزاء الإجابة تدريجيًا
    let streamingMessageElement = null;

    try {
      let result;

      if (isEditing) {

        // مسار تعديل الرسالة
        // نحافظ على آلية التعديل الحالية دون تغيير ترتيب الرسائل أثناء البث

        result = await editChatMessage(
          editedIndex,
          message,
          getChatStudentData()
        );

        removeTypingIndicator();

        if (result.success) {
          updateEditedMessage(editedElement, message);

          if (editedElement) {
            editedElement.dataset.historyIndex = result.historyIndex;
          }

          appendChatMessage("assistant", result.reply);

        } else {
          appendChatMessage(
            "assistant",
            result.reply || "تعذر تعديل الرسالة. يرجى المحاولة مرة أخرى."
          );
        }

      } else {

        // مسار الرسالة الجديدة

        const userMessageElement = appendChatMessage("user", message);

        const chatBox = document.getElementById("chat-messages");
        const typingIndicator = document.getElementById(
          "agent-typing-indicator"
        );

        if (typingIndicator) {
          chatBox.insertBefore(userMessageElement, typingIndicator);
        }

        // استقبال أجزاء الرد فور وصولها من الخادم
        const handleIncomingChunk = chunk => {
          if (!chunk) return;

          // عند وصول أول جزء، نزيل مؤشر الكتابة وننشئ فقاعة الرد
          if (!streamingMessageElement) {
            removeTypingIndicator();

            streamingMessageElement = appendChatMessage(
              "assistant",
              ""
            );
          }

          const messageText =
            streamingMessageElement.querySelector(".message-text");

          if (messageText) {
            messageText.textContent += chunk;
          }

          chatBox.scrollTop = chatBox.scrollHeight;
        };

        result = await sendChatMessage(
          message,
          getChatStudentData(),
          handleIncomingChunk
        );

        removeTypingIndicator();

        if (result.success) {
          userMessageElement.dataset.historyIndex = result.historyIndex;

          // تثبيت النص النهائي كما أعاده الخادم
          if (streamingMessageElement) {
            const messageText =
              streamingMessageElement.querySelector(".message-text");

            if (messageText) {
              messageText.textContent = result.reply;
            }
          } else {
            // احتياطًا إذا لم يصل أي جزء من الرد
            appendChatMessage("assistant", result.reply);
          }

        } else {
          // لا نعرض إجابة جزئية على أنها إجابة مكتملة
          if (streamingMessageElement) {
            streamingMessageElement.remove();
            streamingMessageElement = null;
          }

          appendChatMessage(
            "assistant",
            result.reply || "تعذر الاتصال بمرشد بوصلة. يرجى المحاولة مرة أخرى."
          );
        }
      }

    } catch (error) {
      console.error("Chat Error:", error);

      removeTypingIndicator();

      if (streamingMessageElement) {
        streamingMessageElement.remove();
        streamingMessageElement = null;
      }

      appendChatMessage(
        "assistant",
        "تعذر الاتصال بمرشد بوصلة. يرجى المحاولة مرة أخرى."
      );

    } finally {
      state.isWaitingForAgent = false;

      if (isEditing) {
        state.editingHistoryIndex = null;
        state.editingMessageElement = null;

        const notice = document.getElementById("chat-edit-notice");

        if (notice) {
          notice.style.display = "none";
        }
      }

      updateChatSendButton();

      input.disabled = false;
      input.focus();
    }
  }


  // 20. تهيئة أحداث الواجهة

  function initEvents() {

    // تسجيل الدخول

    document.getElementById("login-form").addEventListener("submit", event => {
      event.preventDefault();

      const name = document.getElementById("user-name").value.trim();
      const stage = document.getElementById("user-stage").value;
      const email = document.getElementById("user-email").value.trim();

      if (!name || !stage || !email) {
        alert("يرجى إكمال بيانات تسجيل الدخول.");
        return;
      }

      state.user = { name, stage, email };

      document.getElementById("display-username").textContent = name;

      navigateTo("screen-home");
    });


    // بدء الاختبار

    document.getElementById("btn-start-quiz").addEventListener("click", () => {

      if (state.questions.length === 0) {
        setQuestions(questions);
      }

      navigateTo("screen-quiz");
    });


    // إعادة الاختبار

    document.getElementById("btn-restart-assessment").addEventListener("click", () => {

      setQuestions(questions);

      navigateTo("screen-quiz");

    });


    // عرض النتائج

    document.getElementById("card-view-results").addEventListener("click", () => {

      if (!state.assessmentResults) {
        alert("يرجى إكمال التقييم أولًا حتى تتمكن من عرض النتائج.");
        return;
      }

      renderResults();
    });


    // السؤال السابق

    document.getElementById("btn-prev-q").addEventListener("click", () => {

      if (state.currentIndex > 0) {
        state.currentIndex--;
        renderCurrentQuestion();
      }
    });


    // السؤال التالي أو إرسال الإجابات

    document.getElementById("btn-next-q").addEventListener("click", () => {

      const currentQuestion = state.questions[state.currentIndex];

      if (!currentQuestion) return;

      if (state.userAnswers[currentQuestion.id] === undefined) {
        alert("يرجى اختيار إجابة قبل المتابعة.");
        return;
      }

      if (state.currentIndex < state.questions.length - 1) {

        state.currentIndex++;
        renderCurrentQuestion();

      } else {

        submitAssessment();

      }
    });


    // إرسال الرسائل

    document.getElementById("chat-form").addEventListener(
      "submit",
      handleChatSubmit
    );

  }


  // 21. تشغيل التطبيق

  function init() {

    initEvents();

    setQuestions(questions);

    console.log("بوصلة: تم تحميل التطبيق بنجاح.");
    console.log("عدد الأسئلة:", questions.length);
    console.log("عدد التخصصات:", majors.length);

  }


  init();


  // الواجهة البرمجية المتاحة للأزرار

  return {
    navigateTo,
    setQuestions,
    renderResults,
    appendChatMessage,

    getUserData: () => state.user,

    getCurrentResults: () => state.results,

    getAssessmentResults: () => state.assessmentResults,

    getRecommendations: () => state.recommendations
  };

})();


window.BawsalaUI = BawsalaUI;
