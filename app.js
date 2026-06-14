(() => {
  const STORAGE_KEY = "gieokhae.memory.v2";
  const OLD_STORAGE_KEY = "gieokhae.memory.v1";

  const home = document.getElementById("homeScreen");
  const record = document.getElementById("recordScreen");
  const tabs = document.querySelectorAll("[data-tab]");
  const toast = document.getElementById("toast");

  const calendarGrid = document.querySelector(".calendar-grid");
  const calendarTitle = document.querySelector(".calendar-title h2");
  const prevMonthBtn = document.querySelector(".prev-month");
  const nextMonthBtn = document.querySelector(".next-month");
  const todayBtn = document.getElementById("todayBtn");

  const recordCard = document.querySelector(".memory-card");
  const recordDateTitle = document.querySelector(".record-head h2");
  const recordTitleText = document.getElementById("recordTitleText") || document.querySelector(".record-text p");
  const memo = document.getElementById("recordMemo");
  const mealDisplay = document.getElementById("mealDisplay");
  const likeBtn = document.getElementById("likeBtn");
  const shareBtn = document.getElementById("shareBtn");
  const editBtn = document.getElementById("editBtn");

  const modal = document.getElementById("writeModal");
  const titleInput = document.getElementById("titleInput");
  const memoInput = document.getElementById("memoInput");
  const breakfastInput = document.getElementById("breakfastInput");
  const lunchInput = document.getElementById("lunchInput");
  const dinnerInput = document.getElementById("dinnerInput");
  const photoInput = document.getElementById("photoInput");
  const photoPreview = document.getElementById("photoPreview");
  const clearPhoto = document.getElementById("clearPhoto");

  const weekdays = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];

  const pad = (value) => String(value).padStart(2, "0");
  const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const todayKey = () => dateKey(new Date());

  function parseDate(key) {
    const [year, month, day] = String(key).split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  function formatKoreanDate(key) {
    const date = parseDate(key);
    return `${date.getMonth() + 1}월 ${date.getDate()}일 ${weekdays[date.getDay()]}`;
  }

  const now = new Date();
  let state = {
    tab: "home",
    selectedDate: todayKey(),
    viewYear: now.getFullYear(),
    viewMonth: now.getMonth(),
    records: {}
  };

  let draftPhotos = [];

  function normalizePhotos(record) {
    if (!record) return [];
    if (Array.isArray(record.photos)) return record.photos.filter(Boolean).slice(0, 3);
    if (record.photo) return [record.photo];
    return [];
  }

  function normalizeMeals(record) {
    return {
      breakfast: record?.meals?.breakfast || record?.breakfast || "",
      lunch: record?.meals?.lunch || record?.lunch || "",
      dinner: record?.meals?.dinner || record?.dinner || ""
    };
  }

  function migrateOldState() {
    try {
      const old = JSON.parse(localStorage.getItem(OLD_STORAGE_KEY) || "null");
      if (!old) return null;
      const migratedDate = old.selectedDate || todayKey();
      return {
        tab: old.tab === "record" ? "record" : "home",
        selectedDate: migratedDate,
        viewYear: parseDate(migratedDate).getFullYear(),
        viewMonth: parseDate(migratedDate).getMonth(),
        records: {
          [migratedDate]: {
            title: old.title || "오늘의 메뉴",
            memo: old.memo || "밥이 맛있었다",
            liked: Boolean(old.liked),
            photos: normalizePhotos(old),
            meals: normalizeMeals(old)
          }
        }
      };
    } catch {
      return null;
    }
  }

  function normalizeState(next) {
    const base = { ...state, ...(next || {}) };
    if (!base.records || typeof base.records !== "object") base.records = {};

    Object.keys(base.records).forEach((key) => {
      const rec = base.records[key] || {};
      base.records[key] = {
        title: rec.title || "오늘의 기억",
        memo: rec.memo || "기억을 남겼다",
        liked: Boolean(rec.liked),
        photos: normalizePhotos(rec),
        meals: normalizeMeals(rec)
      };
    });

    if (!base.selectedDate || Number.isNaN(parseDate(base.selectedDate).getTime())) {
      base.selectedDate = todayKey();
    }

    if (!Number.isInteger(base.viewYear) || !Number.isInteger(base.viewMonth)) {
      const selected = parseDate(base.selectedDate);
      base.viewYear = selected.getFullYear();
      base.viewMonth = selected.getMonth();
    }

    return base;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      showToast("저장 공간이 부족해");
      return false;
    }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      state = normalizeState(saved || migrateOldState() || state);
      save();
    } catch {
      state = normalizeState(migrateOldState() || state);
      save();
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 1400);
  }

  function setPhotoToElements(photos) {
    const slots = [".photo-main", ".photo-left", ".photo-right"];
    slots.forEach((selector, index) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.style.backgroundImage = photos[index] ? `url(${photos[index]})` : "";
      });
    });
  }

  const getSelectedRecord = () => state.records[state.selectedDate] || null;
  const getHomeRecord = () => state.records[todayKey()] || getSelectedRecord() || Object.values(state.records)[0] || null;

  function updatePreview(photos) {
    if (!photoPreview) return;
    photoPreview.innerHTML = "";
    photoPreview.classList.toggle("has-photo", photos.length > 0);
    if (!photos.length) return;

    for (let i = 0; i < 3; i += 1) {
      const item = document.createElement("div");
      item.className = "preview-item";

      if (photos[i]) {
        item.style.backgroundImage = `url(${photos[i]})`;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove-photo";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `${i + 1}번째 사진 삭제`);
        remove.addEventListener("click", (event) => {
          event.stopPropagation();
          draftPhotos.splice(i, 1);
          updatePreview(draftPhotos);
        });
        item.appendChild(remove);
      } else {
        item.classList.add("preview-empty");
      }

      photoPreview.appendChild(item);
    }
  }

  function resizeImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("사진을 읽지 못했어"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("사진 형식을 확인해줘"));
        img.onload = () => {
          const maxSide = 1000;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const width = Math.round(img.width * scale);
          const height = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.74));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function switchTab(name, shouldSave = true) {
    const isHome = name === "home";
    home.classList.toggle("active", isHome);
    record.classList.toggle("active", !isHome);
    tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === name));
    state.tab = name;
    if (shouldSave) save();
  }

  function renderCalendar() {
    if (!calendarGrid || !calendarTitle) return;
    const year = state.viewYear;
    const month = state.viewMonth;
    calendarTitle.textContent = `${year}년 ${month + 1}월`;
    calendarGrid.innerHTML = "";

    const startDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const today = todayKey();

    for (let i = 0; i < startDay; i += 1) {
      calendarGrid.appendChild(document.createElement("span"));
    }

    for (let day = 1; day <= lastDate; day += 1) {
      const key = `${year}-${pad(month + 1)}-${pad(day)}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = day;

      const rec = state.records[key];
      if (key === state.selectedDate) btn.classList.add("selected");
      if (key === today) btn.classList.add("today");
      if (rec) {
        if (rec.photos?.[0]) {
          btn.classList.add("has-record");
          btn.style.setProperty("--thumb", `url(${rec.photos[0]})`);
        } else {
          btn.classList.add("has-dot");
        }
      }

      btn.addEventListener("click", () => {
        state.selectedDate = key;
        state.tab = "record";
        save();
        render();
        showToast(formatKoreanDate(key));
      });

      calendarGrid.appendChild(btn);
    }
  }

  function renderMeals(meals) {
    const entries = [
      ["아침", meals?.breakfast],
      ["점심", meals?.lunch],
      ["저녁", meals?.dinner]
    ].filter(([, value]) => value && value.trim());

    if (!entries.length) {
      mealDisplay.classList.remove("show");
      mealDisplay.innerHTML = "";
      return;
    }

    mealDisplay.classList.add("show");
    mealDisplay.innerHTML = entries.map(([label, value]) => `<div><b>${label}</b>${escapeHtml(value)}</div>`).join("");
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function renderRecord() {
    const rec = getSelectedRecord();
    recordDateTitle.textContent = formatKoreanDate(state.selectedDate);
    recordCard.classList.toggle("empty", !rec);

    if (!rec) {
      recordTitleText.textContent = "";
      memo.textContent = "";
      renderMeals({});
      likeBtn.disabled = true;
      shareBtn.disabled = true;
      setPhotoToElements([]);
      return;
    }

    recordTitleText.textContent = rec.title;
    memo.textContent = rec.memo;
    renderMeals(rec.meals);
    likeBtn.disabled = false;
    shareBtn.disabled = false;
    likeBtn.classList.toggle("active", rec.liked);
    likeBtn.textContent = rec.liked ? "♥" : "♡";
    setPhotoToElements(rec.photos);
  }

  function renderHome() {
    const rec = getHomeRecord();
    setPhotoToElements(rec?.photos || []);
  }

  function render() {
    renderCalendar();
    renderRecord();
    renderHome();
    switchTab(state.tab, false);
  }

  function openModalForSelectedDate() {
    const rec = getSelectedRecord();
    titleInput.value = rec?.title || "";
    memoInput.value = rec?.memo || "";
    breakfastInput.value = rec?.meals?.breakfast || "";
    lunchInput.value = rec?.meals?.lunch || "";
    dinnerInput.value = rec?.meals?.dinner || "";
    memoInput.placeholder = `${formatKoreanDate(state.selectedDate)}의 기억을 적어줘`;
    draftPhotos = rec ? [...rec.photos] : [];
    updatePreview(draftPhotos);
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    setTimeout(() => titleInput.focus(), 50);
  }

  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    if (photoInput) photoInput.value = "";
    draftPhotos = normalizePhotos(getSelectedRecord());
    updatePreview(draftPhotos);
  }

  function setViewToSelectedDate() {
    const selected = parseDate(state.selectedDate);
    state.viewYear = selected.getFullYear();
    state.viewMonth = selected.getMonth();
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });

  document.getElementById("writeBtn").addEventListener("click", () => {
    state.selectedDate = todayKey();
    setViewToSelectedDate();
    state.tab = "home";
    save();
    render();
    openModalForSelectedDate();
  });

  editBtn.addEventListener("click", openModalForSelectedDate);
  document.getElementById("cancelWrite").addEventListener("click", closeModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  document.getElementById("saveWrite").addEventListener("click", () => {
    const prev = getSelectedRecord();
    state.records[state.selectedDate] = {
      title: titleInput.value.trim() || "오늘의 기억",
      memo: memoInput.value.trim() || "기억을 남겼다",
      liked: prev?.liked || false,
      photos: [...draftPhotos].slice(0, 3),
      meals: {
        breakfast: breakfastInput.value.trim(),
        lunch: lunchInput.value.trim(),
        dinner: dinnerInput.value.trim()
      }
    };

    if (!save()) return;
    render();
    closeModal();
    showToast("기록 저장 완료");
  });

  photoInput?.addEventListener("change", async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    if (files.some((file) => !file.type.startsWith("image/"))) {
      showToast("이미지 파일만 가능해");
      photoInput.value = "";
      return;
    }

    try {
      const room = Math.max(0, 3 - draftPhotos.length);
      const selected = files.slice(0, room);
      if (!selected.length) {
        showToast("사진은 최대 3장이야");
        photoInput.value = "";
        return;
      }
      const resized = await Promise.all(selected.map(resizeImage));
      draftPhotos = [...draftPhotos, ...resized].slice(0, 3);
      updatePreview(draftPhotos);
      showToast(`${resized.length}장 추가 완료`);
      photoInput.value = "";
    } catch (error) {
      showToast(error.message || "사진 처리 실패");
      photoInput.value = "";
    }
  });

  clearPhoto?.addEventListener("click", () => {
    draftPhotos = [];
    if (photoInput) photoInput.value = "";
    updatePreview([]);
    showToast("사진 전체 삭제 선택");
  });

  likeBtn.addEventListener("click", () => {
    const rec = getSelectedRecord();
    if (!rec) return;
    rec.liked = !rec.liked;
    save();
    render();
  });

  shareBtn.addEventListener("click", async () => {
    const rec = getSelectedRecord();
    if (!rec) return;

    const mealText = [
      rec.meals?.breakfast ? `아침 ${rec.meals.breakfast}` : "",
      rec.meals?.lunch ? `점심 ${rec.meals.lunch}` : "",
      rec.meals?.dinner ? `저녁 ${rec.meals.dinner}` : ""
    ].filter(Boolean).join(" / ");

    const text = `${formatKoreanDate(state.selectedDate)} — ${rec.title}: ${rec.memo}${mealText ? ` (${mealText})` : ""}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: "기억해", text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        showToast("기록을 복사했어");
      } else {
        showToast("공유 기능을 지원하지 않아");
      }
    } catch {
      showToast("공유를 취소했어");
    }
  });

  prevMonthBtn?.addEventListener("click", () => {
    const previous = new Date(state.viewYear, state.viewMonth - 1, 1);
    state.viewYear = previous.getFullYear();
    state.viewMonth = previous.getMonth();
    save();
    render();
  });

  nextMonthBtn?.addEventListener("click", () => {
    const next = new Date(state.viewYear, state.viewMonth + 1, 1);
    state.viewYear = next.getFullYear();
    state.viewMonth = next.getMonth();
    save();
    render();
  });

  todayBtn?.addEventListener("click", () => {
    state.selectedDate = todayKey();
    setViewToSelectedDate();
    state.tab = "record";
    save();
    render();
    showToast("오늘로 이동");
  });

  document.querySelector(".more-btn")?.addEventListener("click", () => {
    if (!getSelectedRecord()) {
      openModalForSelectedDate();
    } else {
      showToast("기록 메뉴");
    }
  });

  load();
  render();
})();
