
const matchesContainer = document.getElementById("matches");
const upcomingContainer = document.getElementById("upcoming-matches");

// استخراج اسم الفريق وشعاره بأكثر من صيغة
function getTeamInfo(team) {
    if (!team) {
        return { name: "فريق غير معروف", logo: "" };
    }

    if (typeof team === "string") {
        return { name: team, logo: "" };
    }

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

    if (isNaN(date.getTime())) {
        return "الموعد غير محدد";
    }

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
        container.innerHTML = `
            <p class="no-matches">لا توجد مباريات متاحة حاليًا.</p>
        `;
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

        const homeScore =
            score.home ?? score.home_score ?? "-";

        const awayScore =
            score.away ?? score.away_score ?? "-";

        const date = getMatchDate(match);

        const status =
            match.status_localized ||
            match.status ||
            "";

        return `
            <div class="match-card">

                <div class="team">
                    ${
                        home.logo
                        ? `<img src="${home.logo}" alt="${home.name}">`
                        : ""
                    }
                    <span>${home.name}</span>
                </div>

                <div class="score">
                    <strong>${homeScore} - ${awayScore}</strong>
                    <small>${date}</small>
                    <small>${status}</small>
                </div>

                <div class="team">
                    ${
                        away.logo
                        ? `<img src="${away.logo}" alt="${away.name}">`
                        : ""
                    }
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
        matchesContainer.innerHTML =
            `<p>حدث خطأ: ${error.message}</p>`;
    }
}

// تحميل المباريات القادمة
async function loadUpcoming() {
    if (!upcomingContainer) return;

    upcomingContainer.innerHTML =
        "جاري تحميل المباريات القادمة...";

    try {
        const response = await fetch("/api/fixtures/upcoming");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error("تعذر تحميل المباريات القادمة");
        }

        renderMatches(result.data?.matches, upcomingContainer);

    } catch (error) {
        upcomingContainer.innerHTML =
            `<p>حدث خطأ: ${error.message}</p>`;
    }
}

// تشغيل التحميل
loadMatches();
loadUpcoming();
