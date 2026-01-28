// -------------------- THEME (Dark/Light) --------------------
function setDarkMode(isDark) {
  document.body.classList.toggle("dark", isDark);

  const btn = document.getElementById("themeBtn");
  if (btn) btn.textContent = isDark ? "☀️ Light" : "🌙 Dark";

  localStorage.setItem("theme", isDark ? "dark" : "light");
}

// -------------------- UI Helpers --------------------
function setLoading(isLoading) {
  const btn = document.getElementById("searchBtn");
  if (!btn) return;
  btn.disabled = isLoading;
  btn.textContent = isLoading ? "Sorgulanıyor..." : "Şehir Sorgula";
}

function getWeatherIcon(code, isDay) {
  if (code === 0) return isDay ? "☀️" : "🌙";
  if ([1, 2, 3].includes(code)) return isDay ? "⛅" : "☁️🌙";
  if ([45, 48].includes(code)) return "🌫️";
  if ([51, 53, 55, 56, 57].includes(code)) return isDay ? "🌦️" : "🌧️🌙";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄️";
  if ([95, 96, 99].includes(code)) return "⛈️";
  return "🌍";
}

function getWeatherText(code) {
  if (code === 0) return "Açık";
  if ([1, 2, 3].includes(code)) return "Bulutlu";
  if ([45, 48].includes(code)) return "Sisli";
  if ([51, 53, 55, 56, 57].includes(code)) return "Çiseli";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Yağmurlu";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Karlı";
  if ([95, 96, 99].includes(code)) return "Fırtınalı";
  return "Bilinmiyor";
}

function setThemeByTemp(temp) {
  // Dark mod açıksa sıcaklığa göre tema değiştirme
  if (document.body.classList.contains("dark")) return;

  document.body.classList.remove("cold", "mild", "warm");
  if (temp <= 10) document.body.classList.add("cold");
  else if (temp >= 25) document.body.classList.add("warm");
  else document.body.classList.add("mild");
}

function showCard() {
  const card = document.getElementById("weatherCard");
  if (!card) return;

  card.classList.remove("hidden");
  requestAnimationFrame(() => card.classList.add("show"));
}

function setCardStatus(type, statusText) {
  const card = document.getElementById("weatherCard");
  const statusEl = document.getElementById("statusText");
  if (!card || !statusEl) return;

  card.classList.remove("ok", "bad", "loading");
  if (type === "success") card.classList.add("ok");
  else if (type === "error") card.classList.add("bad");
  else card.classList.add("loading");

  statusEl.textContent = statusText;
}

function updateCard({ icon, cityLabel, temp, feels, humidity, wind, code }) {
  showCard();

  const safe = (v) => (v === undefined || v === null ? "-" : v);

  document.getElementById("icon").textContent = safe(icon);
  document.getElementById("cityTitle").textContent = safe(cityLabel);

  const t = safe(temp);
  const f = safe(feels);
  const h = safe(humidity);
  const w = safe(wind);
  const c = safe(code);

  document.getElementById("tempText").textContent = t === "-" ? "-" : `${t}°C`;
  document.getElementById("feelsText").textContent = f === "-" ? "-" : `${f}°C`;
  document.getElementById("humidityText").textContent = h === "-" ? "-" : `${h}%`;
  document.getElementById("windText").textContent = w === "-" ? "-" : `${w} km/s`;
  document.getElementById("codeText").textContent = c;
}

// -------------------- AUTOCOMPLETE --------------------
let suggestTimer = null;
let currentSuggestions = [];
let activeSuggestionIndex = -1;

async function fetchCitySuggestions(query) {
  const res = await fetch(
    "https://geocoding-api.open-meteo.com/v1/search?name=" +
      encodeURIComponent(query) +
      "&count=5&language=tr"
  );
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

function showSuggestions(items) {
  const box = document.getElementById("suggestions");
  if (!box) return;

  currentSuggestions = items || [];
  activeSuggestionIndex = -1;

  box.innerHTML = "";

  if (currentSuggestions.length === 0) {
    box.classList.add("hidden");
    return;
  }

  currentSuggestions.forEach((p) => {
    const div = document.createElement("div");
    div.className = "suggestion-item";
    const label =
      p.name +
      (p.admin1 ? `, ${p.admin1}` : "") +
      (p.country ? `, ${p.country}` : "");
    div.textContent = label;

    div.addEventListener("click", () => {
      document.getElementById("cityInput").value = p.name;
      hideSuggestions();
      checkCity();
    });

    box.appendChild(div);
  });

  box.classList.remove("hidden");
}

function hideSuggestions() {
  const box = document.getElementById("suggestions");
  if (!box) return;

  currentSuggestions = [];
  activeSuggestionIndex = -1;

  box.classList.add("hidden");
  box.innerHTML = "";
}

// -------------------- FORECAST (7 day) --------------------
function getDayLabel(isoDate) {
  const d = new Date(isoDate);
  return d.toLocaleDateString("tr-TR", { weekday: "short" });
}

async function fetch7DayForecast(lat, lon) {
  const res = await fetch(
    "https://api.open-meteo.com/v1/forecast?latitude=" +
      lat +
      "&longitude=" +
      lon +
      "&daily=temperature_2m_max,temperature_2m_min,weather_code" +
      "&timezone=auto"
  );
  if (!res.ok) throw new Error("7 günlük tahmin isteği başarısız.");
  return await res.json();
}

function renderForecast(daily) {
  const box = document.getElementById("forecastBox");
  const list = document.getElementById("forecastList");
  if (!box || !list) return;

  if (!daily || !daily.time) {
    box.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  list.innerHTML = "";

  const times = daily.time;
  const tMax = daily.temperature_2m_max;
  const tMin = daily.temperature_2m_min;
  const codes = daily.weather_code;

  for (let i = 0; i < Math.min(7, times.length); i++) {
    const day = getDayLabel(times[i]);
    const icon = getWeatherIcon(codes[i], true);
    const desc = getWeatherText(codes[i]);

    const row = document.createElement("div");
    row.className = "forecast-row";
    row.innerHTML = `
      <div class="forecast-day">${day}</div>
      <div style="font-size:18px">${icon}</div>
      <div class="forecast-temp">${desc} • ${Math.round(tMin[i])}° / ${Math.round(tMax[i])}°</div>
    `;
    list.appendChild(row);
  }

  box.classList.remove("hidden");
}

// -------------------- HISTORY --------------------
function loadHistory() {
  try {
    const raw = localStorage.getItem("cityHistory");
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(list) {
  localStorage.setItem("cityHistory", JSON.stringify(list));
}

function renderHistory() {
  const container = document.getElementById("historyList");
  const box = document.getElementById("historyBox");
  if (!container || !box) return;

  const history = loadHistory();
  container.innerHTML = "";

  if (history.length === 0) {
    box.classList.add("hidden");
    return;
  }

  box.classList.remove("hidden");

  history.forEach((city) => {
    const chip = document.createElement("button");
    chip.className = "chip";
    chip.type = "button";
    chip.textContent = city;

    chip.addEventListener("click", () => {
      document.getElementById("cityInput").value = city;
      checkCity();
    });

    container.appendChild(chip);
  });
}

function addToHistory(city) {
  const normalized = city.trim();
  if (!normalized) return;

  let history = loadHistory();
  history = history.filter((c) => c.toLowerCase() !== normalized.toLowerCase());
  history.unshift(normalized);
  history = history.slice(0, 8);

  saveHistory(history);
  renderHistory();
}

// -------------------- GPS --------------------
async function checkByGPS() {
  if (!navigator.geolocation) {
    setCardStatus("error", "Tarayıcı konumu desteklemiyor");
    updateCard({ icon: "⚠️", cityLabel: "Hata", temp: "-", feels: "-", humidity: "-", wind: "-", code: "-" });
    renderForecast(null);
    return;
  }

  setLoading(true);
  setCardStatus("loading", "Konum alınıyor...");

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;

        const weatherRes = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            lat +
            "&longitude=" +
            lon +
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day"
        );
        if (!weatherRes.ok) throw new Error("Hava durumu isteği başarısız.");

        const weatherData = await weatherRes.json();
        if (!weatherData.current) throw new Error("API current verisi dönmedi.");

        const temp = weatherData.current.temperature_2m;
        const feels = weatherData.current.apparent_temperature;
        const humidity = weatherData.current.relative_humidity_2m;
        const wind = weatherData.current.wind_speed_10m;
        const code = weatherData.current.weather_code;
        const isDay = weatherData.current.is_day === 1;

        const icon = getWeatherIcon(code, isDay);
        const desc = getWeatherText(code);

        setCardStatus("success", `Konum: ${desc}`);
        updateCard({ icon, cityLabel: "Mevcut Konum", temp, feels, humidity, wind, code });

        setThemeByTemp(temp);

        const forecastData = await fetch7DayForecast(lat, lon);
        renderForecast(forecastData.daily);
      } catch (err) {
        console.error(err);
        setCardStatus("error", "Bir hata oluştu");
        updateCard({ icon: "⚠️", cityLabel: "Hata", temp: "-", feels: "-", humidity: "-", wind: "-", code: "-" });
        renderForecast(null);
      } finally {
        setLoading(false);
      }
    },
    (err) => {
      console.error(err);
      setCardStatus("error", "Konum izni verilmedi");
      updateCard({ icon: "⚠️", cityLabel: "Hata", temp: "-", feels: "-", humidity: "-", wind: "-", code: "-" });
      renderForecast(null);
      setLoading(false);
    }
  );
}

// -------------------- MAIN --------------------
async function checkCity() {
  const inputEl = document.getElementById("cityInput");
  const city = (inputEl?.value || "").trim();

  showCard();

  if (!city) {
    setCardStatus("error", "Lütfen bir şehir adı giriniz");
    updateCard({ icon: "⚠️", cityLabel: "Hata", temp: "-", feels: "-", humidity: "-", wind: "-", code: "-" });
    renderForecast(null);
    return;
  }

  const displayCity = city.charAt(0).toUpperCase() + city.slice(1).toLowerCase();

  setLoading(true);
  setCardStatus("loading", "Yükleniyor...");

  try {
    const geoRes = await fetch(
      "https://geocoding-api.open-meteo.com/v1/search?name=" +
        encodeURIComponent(city) +
        "&count=1&language=tr"
    );
    if (!geoRes.ok) throw new Error("Şehir arama isteği başarısız.");

    const geoData = await geoRes.json();
    if (!geoData.results || geoData.results.length === 0) {
      setCardStatus("error", "Şehir bulunamadı");
      updateCard({ icon: "❌", cityLabel: displayCity, temp: "-", feels: "-", humidity: "-", wind: "-", code: "-" });
      renderForecast(null);
      return;
    }

    const place = geoData.results[0];
    const lat = place.latitude;
    const lon = place.longitude;

    const weatherRes = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        lat +
        "&longitude=" +
        lon +
        "&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day"
    );
    if (!weatherRes.ok) throw new Error("Hava durumu isteği başarısız.");

    const weatherData = await weatherRes.json();
    if (!weatherData.current) throw new Error("API current verisi dönmedi.");

    const temp = weatherData.current.temperature_2m;
    const feels = weatherData.current.apparent_temperature;
    const humidity = weatherData.current.relative_humidity_2m;
    const wind = weatherData.current.wind_speed_10m;
    const code = weatherData.current.weather_code;
    const isDay = weatherData.current.is_day === 1;

    const icon = getWeatherIcon(code, isDay);
    const desc = getWeatherText(code);

    const apiName = place.name;
    const cityLabel =
      displayCity +
      (apiName.toLowerCase() !== displayCity.toLowerCase() ? ` (${apiName})` : "") +
      (place.country ? ", " + place.country : "");

    setCardStatus("success", desc);
    updateCard({ icon, cityLabel, temp, feels, humidity, wind, code });

    setThemeByTemp(temp);
    addToHistory(displayCity);

    const forecastData = await fetch7DayForecast(lat, lon);
    renderForecast(forecastData.daily);
  } catch (err) {
    console.error(err);
    setCardStatus("error", "Bir hata oluştu");
    updateCard({ icon: "⚠️", cityLabel: "Hata", temp: "-", feels: "-", humidity: "-", wind: "-", code: "-" });
    renderForecast(null);
  } finally {
    setLoading(false);
  }
}

// -------------------- DOM EVENTS --------------------
document.addEventListener("DOMContentLoaded", function () {
  const cityInput = document.getElementById("cityInput");
  const searchBtn = document.getElementById("searchBtn");
  const gpsBtn = document.getElementById("gpsBtn");
  const themeBtn = document.getElementById("themeBtn");

  // Theme init
  const savedTheme = localStorage.getItem("theme");
  if (savedTheme === "dark") setDarkMode(true);

  // Theme toggle
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
     const isDark = document.body.classList.contains("dark");
      setDarkMode(!isDark);
    });
  }

  // Buttons
  if (searchBtn) searchBtn.addEventListener("click", checkCity);
  if (gpsBtn) gpsBtn.addEventListener("click", checkByGPS);

  // Input: Enter + Autocomplete + Arrow keys
  if (cityInput) {
    cityInput.addEventListener("keydown", function (e) {
      const box = document.getElementById("suggestions");
      const isOpen = box && !box.classList.contains("hidden");
      const items = box ? box.querySelectorAll(".suggestion-item") : [];

      if (isOpen && items.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          activeSuggestionIndex = Math.min(activeSuggestionIndex + 1, items.length - 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          activeSuggestionIndex = Math.max(activeSuggestionIndex - 1, 0);
        } else if (e.key === "Escape") {
          hideSuggestions();
          return;
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (activeSuggestionIndex >= 0 && currentSuggestions[activeSuggestionIndex]) {
            cityInput.value = currentSuggestions[activeSuggestionIndex].name;
            hideSuggestions();
            checkCity();
           return;
          }
          hideSuggestions();
          checkCity();
          return;
        }

        items.forEach((el) => el.classList.remove("active"));
        if (activeSuggestionIndex >= 0 && items[activeSuggestionIndex]) {
          items[activeSuggestionIndex].classList.add("active");
          items[activeSuggestionIndex].scrollIntoView({ block: "nearest" });
        }
        return;
      }

      if (e.key === "Enter") checkCity();
    });

    cityInput.addEventListener("input", function () {
      const q = cityInput.value.trim();

      if (q.length < 2) {
        hideSuggestions();
        return;
      }

      clearTimeout(suggestTimer);
      suggestTimer = setTimeout(async () => {
        const items = await fetchCitySuggestions(q);
        showSuggestions(items);
      }, 250);
    });
  }

  // Click outside closes suggestions
  document.addEventListener("click", (e) => {
    const box = document.getElementById("suggestions");
    if (!box) return;
    if (e.target.id === "cityInput" || box.contains(e.target)) return;
    hideSuggestions();
  });

  // Sayfa açılınca history istemiyorsan çağırma:
  // renderHistory();
});
