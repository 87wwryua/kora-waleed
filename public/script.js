
const matchesContainer = document.getElementById("matches");
const upcomingContainer = document.getElementById("upcoming-matches");

// استخراج اسم الفريق وشعاره
function getTeamInfo(team) {
    if (!team) return { name: "فريق غير معروف", logo: "" };
    if (typeof team === "string") return { name: team, logo: "" };

    return {
        name: team.team_name || team.name || "فريق غير معروف",
        logo: team.team_logo || team.logo || team.image || ""
    };
}

// تنسيق موعد المباراة
function getMatchDate(match) {
    let date;

    if (match.date_unix) {
        date = new Date(Number(match.date_unix) * 1000);
    } else if (match.match_date) {
        date = new Date(match.match_date);
    } else {
        return "الموعد غير محدد";
    }

    if (isNaN(date.getTime())) return "الموعد غير محدد";

    return date.toLocaleString("ar-SA", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Riyadh"
    });
}

// عرض المباريات
function renderMatches(matches, container) {
    if (!container) return;

    if (!Array.isArray(matches) || matches.length === 0) {
        container.innerHTML = `<p class="no-matches">لا توجد مباريات متاحة حاليًا.</p>`;
        return;
    }

    container.innerHTML = matches.map(match => {
        const home = getTeamInfo(
            match.home_team || match.home || match.teams?.home
        );

        const away = getTeamInfo(
            match.away_team || match.away || match.teams?.away
        );

        const score = match.score || match.scores || match.goals || {};
        const homeScore = score.home ?? score.home_score ?? "-";
        const awayScore = score.away ?? score.away_score ?? "-";
        const date = getMatchDate(match);
        const status = match.status_localized || match.status || "";

        return `
            <div class="match-card">
                <div class="team">
                    ${home.logo ? `<img src="${home.logo}" alt="${home.name}">` : ""}
                    <span>${home.name}</span>
                </div>

                <div class="score">
                    <strong>${homeScore} - ${awayScore}</strong>
                    <small>${date}</small>
                    <small>${status}</small>
                </div>

                <div class="team">
                    ${away.logo ? `<img src="${away.logo}" alt="${away.name}">` : ""}
                    <span>${away.name}</span>
                </div>
            </div>
        `;
    }).join("");
}

// تحميل مباريات اليوم
async function loadMatches() {
    if (!matchesContainer) return;

    matchesContainer.innerHTML = "جاري تحميل المباريات...";

    try {
        const response = await fetch("/api/fixtures");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error("تعذر تحميل مباريات اليوم");
        }

        renderMatches(result.data?.matches, matchesContainer);
    } catch (error) {
        matchesContainer.innerHTML = `<p>حدث خطأ: ${error.message}</p>`;
    }
}

// تحميل المباريات القادمة
async function loadUpcoming() {
    if (!upcomingContainer) return;

    upcomingContainer.innerHTML = "جاري تحميل المباريات القادمة...";

    try {
        const response = await fetch("/api/fixtures/upcoming");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error("تعذر تحميل المباريات القادمة");
        }

        renderMatches(result.data?.matches, upcomingContainer);
    } catch (error) {
        upcomingContainer.innerHTML = `<p>حدث خطأ: ${error.message}</p>`;
    }
}

// صورة بديلة للأخبار
function createNewsPlaceholder() {
    const placeholder = document.createElement("div");
    placeholder.className = "news-placeholder";
    placeholder.textContent = "⚽ KORA WALEED";
    return placeholder;
}

// تحميل الأخبار
async function loadNews() {
    const container = document.getElementById("news-container");
    if (!container) return;

    try {
        const response = await fetch("/api/news");
        const result = await response.json();

        if (!result.success || !Array.isArray(result.data) || !result.data.length) {
            throw new Error("لا توجد أخبار");
        }

        container.replaceChildren();

        result.data.forEach(news => {
            const card = document.createElement("article");
            card.className = "news-card";

            if (news.image && !news.image.includes("kooora_logo.svg")) {
                const image = document.createElement("img");
                image.src = news.image.replaceAll("&amp;", "&");
                image.alt = news.title || "خبر رياضي";
                image.loading = "lazy";

                image.onerror = () => {
                    image.replaceWith(createNewsPlaceholder());
                };

                card.appendChild(image);
            } else {
                card.appendChild(createNewsPlaceholder());
            }

            const content = document.createElement("div");
            content.className = "news-content";

            const title = document.createElement("h3");
            title.textContent = news.title || "خبر رياضي";

            const source = document.createElement("span");
            source.textContent = news.source || "";

            const link = document.createElement("a");
            link.textContent = "اقرأ الخبر ←";
            link.href = news.link || "#";
            link.target = "_blank";
            link.rel = "noopener noreferrer";

            content.append(title, source, link);
            card.appendChild(content);
            container.appendChild(card);
        });
    } catch (error) {
        container.textContent = "تعذر تحميل الأخبار حاليًا.";
        console.error("News Error:", error);
    }
}

// =====================================
// البحث الفوري عن الدوريات
// =====================================

let allPitchLeagues = [];

const countryNames = {
    KSA: ["السعودية", "السعودي", "الدوري السعودي", "Saudi Arabia", "Saudi"],
    ENG: ["إنجلترا", "الانجليزي", "الإنجليزي", "انجلترا", "England", "English", "بريطانيا"],
    ESP: ["إسبانيا", "اسبانيا", "الإسباني", "الاسباني", "Spain", "Spanish"],
    ITA: ["إيطاليا", "ايطاليا", "الإيطالي", "الايطالي", "Italy", "Italian"],
    GER: ["ألمانيا", "المانيا", "الألماني", "الالماني", "Germany", "German"],
    FRA: ["فرنسا", "الفرنسي", "France", "French"],
    POR: ["البرتغال", "البرتغالي", "Portugal", "Portuguese"],
    NED: ["هولندا", "الهولندي", "Netherlands", "Dutch"],
    TUR: ["تركيا", "التركي", "Turkey", "Turkish"],
    BRA: ["البرازيل", "البرازيلي", "Brazil", "Brazilian"],
    ARG: ["الأرجنتين", "الارجنتين", "الأرجنتيني", "Argentina"],
    USA: ["أمريكا", "الولايات المتحدة", "USA", "United States"],
    JPN: ["اليابان", "الياباني", "Japan", "Japanese"],
    QAT: ["قطر", "القطري", "Qatar"],
    UAE: ["الإمارات", "الامارات", "الإماراتي", "UAE"],
    EGY: ["مصر", "المصري", "Egypt", "Egyptian"],
    SCO: ["اسكتلندا", "الاسكتلندي", "Scotland", "Scottish"],
    BEL: ["بلجيكا", "البلجيكي", "Belgium", "Belgian"],
    AUT: ["النمسا", "النمساوي", "Austria", "Austrian"],
    SUI: ["سويسرا", "السويسري", "Switzerland", "Swiss"],
    GRE: ["اليونان", "اليوناني", "Greece", "Greek"],
    DEN: ["الدنمارك", "الدنماركي", "Denmark", "Danish"],
    NOR: ["النرويج", "النرويجي", "Norway", "Norwegian"],
    SWE: ["السويد", "السويدي", "Sweden", "Swedish"],
    IRL: ["ايرلندا", "إيرلندا", "الايرلندي", "Ireland", "Irish"],
    MEX: ["المكسيك", "المكسيكي", "Mexico", "Mexican"],
    COL: ["كولومبيا", "الكولومبي", "Colombia", "Colombian"],
    CHI: ["تشيلي", "التشيلي", "Chile", "Chilean"],
    KOR: ["كوريا الجنوبية", "الكوري", "South Korea"],
    CHN: ["الصين", "الصيني", "China", "Chinese"],
    MAR: ["المغرب", "المغربي", "Morocco", "Moroccan"],
    RSA: ["جنوب أفريقيا", "جنوب افريقيا", "South Africa"],
    POL: ["بولندا", "البولندي", "Poland", "Polish"],
    CRO: ["كرواتيا", "الكرواتي", "Croatia", "Croatian"],
    UKR: ["أوكرانيا", "اوكرانيا", "الأوكراني", "Ukraine", "Ukrainian"],
    RUS: ["روسيا", "الروسي", "Russia", "Russian"]
};

const leagueAliases = {
    "Premier League": ["الدوري الانجليزي", "الدوري الإنجليزي", "البريميرليج"],
    "Saudi Pro League": ["الدوري السعودي", "دوري روشن", "روشن"],
    "LaLiga": ["الدوري الاسباني", "الدوري الإسباني", "لاليغا"],
    "Serie A": ["الدوري الايطالي", "الدوري الإيطالي"],
    "Bundesliga": ["الدوري الالماني", "الدوري الألماني"],
    "Ligue 1": ["الدوري الفرنسي"],
    "Champions League": ["دوري ابطال اوروبا", "دوري أبطال أوروبا", "التشامبيونزليج"],
    "Europa League": ["الدوري الاوروبي", "الدوري الأوروبي"],
    "Conference League": ["دوري المؤتمر الاوروبي", "دوري المؤتمر الأوروبي"]
};

function normalizeSearch(value) {
    return (value || "")
        .toString()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u064B-\u065F\u0670]/g, "")
        .replace(/[أإآ]/g, "ا")
        .replace(/ى/g, "ي")
        .replace(/ة/g, "ه")
        .replace(/[ـ]/g, "")
        .trim();
}

function getLeagueSearchText(league) {
    const name = league.name || "";
    const code = (league.country_code || "").toUpperCase();

    const aliases = [
        ...(countryNames[code] || []),
        ...(leagueAliases[name] || [])
    ];

    return normalizeSearch([name, code, ...aliases].join(" "));
}

// إنشاء قائمة النتائج
function createSearchDropdown() {
    const searchInput = document.getElementById("league-search");
    if (!searchInput) return null;

    const searchBar = searchInput.closest(".top-search");
    if (!searchBar) return null;

    let dropdown = document.getElementById("league-search-results");

    if (!dropdown) {
        dropdown = document.createElement("div");
        dropdown.id = "league-search-results";
        searchBar.appendChild(dropdown);
    }

    Object.assign(searchBar.style, {
        position: "sticky",
        top: "0",
        zIndex: "999999",
        overflow: "visible"
    });

    Object.assign(dropdown.style, {
        position: "absolute",
        top: "100%",
        right: "0",
        left: "0",
        width: "100%",
        maxWidth: "700px",
        margin: "0 auto",
        background: "#17263d",
        border: "1px solid rgba(255,255,255,0.15)",
        borderRadius: "0 0 12px 12px",
        boxShadow: "0 8px 20px rgba(0,0,0,0.35)",
        maxHeight: "300px",
        overflowY: "auto",
        display: "none",
        zIndex: "1000000"
    });

    return dropdown;
}

// عرض نتائج البحث
function showSearchResults(leagues) {
    const dropdown = createSearchDropdown();
    if (!dropdown) return;

    dropdown.replaceChildren();

    if (!leagues.length) {
        const message = document.createElement("div");
        message.textContent = "ما لقينا دوري بهذا الاسم.";
        message.style.cssText = "padding:15px;text-align:center;color:#ccc;";
        dropdown.appendChild(message);
        dropdown.style.display = "block";
        return;
    }

    leagues.slice(0, 12).forEach(league => {
        const item = document.createElement("a");

        item.href = `league.html?league=${encodeURIComponent(league.id)}`;
        item.style.cssText = `
            display:flex;
            align-items:center;
            gap:12px;
            padding:12px 15px;
            color:white;
            text-decoration:none;
            border-bottom:1px solid rgba(255,255,255,0.08);
        `;

        if (league.image_url) {
            const image = document.createElement("img");
            image.src = league.image_url;
            image.alt = "";
            image.style.cssText = "width:35px;height:35px;object-fit:contain;";
            item.appendChild(image);
        }

        const info = document.createElement("div");

        const name = document.createElement("strong");
        name.textContent = league.name || "دوري غير معروف";
        name.style.display = "block";

        const country = document.createElement("small");
        country.textContent = league.country_code || "دولي";
        country.style.color = "#aaa";

        info.append(name, country);
        item.appendChild(info);

        item.addEventListener("mouseenter", () => {
            item.style.background = "rgba(57,135,255,0.15)";
        });

        item.addEventListener("mouseleave", () => {
            item.style.background = "transparent";
        });

        dropdown.appendChild(item);
    });

    dropdown.style.display = "block";
}

// عرض بطاقات الدوريات في القسم الأصلي
function renderLeagues(leagues) {
    const container = document.getElementById("leagues");
    if (!container) return;

    container.replaceChildren();

    if (!leagues.length) {
        const message = document.createElement("p");
        message.className = "leagues-message";
        message.textContent = "ما لقينا دوري بهذا الاسم.";
        container.appendChild(message);
        return;
    }

    leagues.forEach(league => {
        const card = document.createElement("a");
        card.className = "pitch-league-card";
        card.href = `league.html?league=${encodeURIComponent(league.id)}`;

        const image = document.createElement("img");
        image.src = league.image_url || "";
        image.alt = league.name || "شعار الدوري";
        image.loading = "lazy";

        image.onerror = () => {
            image.style.display = "none";
        };

        const name = document.createElement("h3");
        name.textContent = league.name || "دوري غير معروف";

        const country = document.createElement("span");
        country.className = "pitch-league-country";
        country.textContent = league.country_code || "دولي";

        const seasons = Array.isArray(league.seasons) ? league.seasons : [];

        const season = document.createElement("span");
        season.className = "pitch-league-season";
        season.textContent = seasons.length
            ? `الموسم: ${seasons[seasons.length - 1]}`
            : "الموسم غير محدد";

        card.append(image, name, country, season);
        container.appendChild(card);
    });
}

// تحميل الدوريات وربط البحث
async function loadLeagues() {
    const container = document.getElementById("leagues");
    const searchInput = document.getElementById("league-search");

    if (!container) return;

    try {
        const response = await fetch("/api/pitchapi/leagues");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.error || "تعذر تحميل الدوريات");
        }

        allPitchLeagues = Array.isArray(result.data) ? result.data : [];

        allPitchLeagues.sort((a, b) =>
            (a.name || "").localeCompare(b.name || "")
        );

        renderLeagues(allPitchLeagues);

        if (searchInput) {
            createSearchDropdown();

            searchInput.addEventListener("input", () => {
                const query = normalizeSearch(searchInput.value);

                if (!query) {
                    const dropdown = document.getElementById("league-search-results");
                    if (dropdown) dropdown.style.display = "none";
                    renderLeagues(allPitchLeagues);
                    return;
                }

                const filtered = allPitchLeagues.filter(league =>
                    getLeagueSearchText(league).includes(query)
                );

                showSearchResults(filtered);
            });

            document.addEventListener("click", event => {
                const dropdown = document.getElementById("league-search-results");

                if (
                    dropdown &&
                    !searchInput.contains(event.target) &&
                    !dropdown.contains(event.target)
                ) {
                    dropdown.style.display = "none";
                }
            });

            searchInput.addEventListener("keydown", event => {
                if (event.key === "Escape") {
                    const dropdown = document.getElementById("league-search-results");
                    if (dropdown) dropdown.style.display = "none";
                    searchInput.blur();
                }
            });
        }
    } catch (error) {
        console.error("PitchAPI Leagues Error:", error);

        container.innerHTML = `
            <p class="leagues-message">
                تعذر تحميل الدوريات حاليًا. حاول تحديث الصفحة.
            </p>
        `;
    }
}

// تشغيل الوظائف
loadMatches();
loadUpcoming();
loadNews();
loadLeagues();
