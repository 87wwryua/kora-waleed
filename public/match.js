
const params = new URLSearchParams(window.location.search);
const matchId = params.get("id");

const elements = {
    league: document.getElementById("match-league"),
    homeLogo: document.getElementById("home-logo"),
    awayLogo: document.getElementById("away-logo"),
    homeName: document.getElementById("home-name"),
    awayName: document.getElementById("away-name"),
    score: document.getElementById("match-score"),
    status: document.getElementById("match-status"),
    date: document.getElementById("match-date"),
    official: document.getElementById("official-lineup"),
    expected: document.getElementById("expected-lineup"),
    stats: document.getElementById("match-stats"),
    headToHead: document.getElementById("head-to-head"),
    venue: document.getElementById("venue-info")
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatDate(value) {
    if (!value) return "غير محدد";

    const date = new Date(String(value).replace(" ", "T"));

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString("ar-SA", {
        dateStyle: "long",
        timeStyle: "short"
    });
}


function getTeam(team) {
    const logos = {
        86: "https://media.api-sports.io/football/teams/47.png",
        180: "https://media.api-sports.io/football/teams/51.png"
    };

    return {
        name: team?.team_name || team?.full_name || "غير معروف",
        logo: logos[team?.team_id] || ""
    };
}


function renderLineup(container, lineup) {
    if (!Array.isArray(lineup) || lineup.length === 0) {
        container.innerHTML = "<p>لم تُعلن التشكيلة الرسمية حتى الآن.</p>";
        return;
    }

    container.innerHTML = `
        <div class="lineup-list">
            ${lineup.map(player => {
                const name = typeof player === "string"
                    ? player
                    : player.name || player.player_name || "لاعب";

                const number = typeof player === "object"
                    ? player.number || player.shirt_number || ""
                    : "";

                const position = typeof player === "object"
                    ? player.position || ""
                    : "";

                return `
                    <div class="lineup-player">
                        <span>${escapeHTML(number)}</span>
                        <strong>${escapeHTML(name)}</strong>
                        <small>${escapeHTML(position)}</small>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

function renderStats(stats) {
    if (!stats || typeof stats !== "object") {
        elements.stats.innerHTML = "<p>الإحصائيات غير متاحة حاليًا.</p>";
        return;
    }

    const labels = {
        possession: "الاستحواذ",
        shots: "التسديدات",
        shots_on_target: "التسديدات على المرمى",
        corners: "الركنيات",
        fouls: "الأخطاء",
        offsides: "التسلل",
        yellow_cards: "البطاقات الصفراء",
        red_cards: "البطاقات الحمراء"
    };

    const rows = [];

    for (const [key, label] of Object.entries(labels)) {
        const value = stats[key];

        if (!value || typeof value !== "object") continue;

        const home = Number(value.home);
        const away = Number(value.away);

        if (!Number.isFinite(home) || !Number.isFinite(away)) continue;
        if (home < 0 || away < 0) continue;

        rows.push(`
            <div class="stat-row">
                <span>${escapeHTML(home)}</span>
                <div class="stat-label">${label}</div>
                <span>${escapeHTML(away)}</span>
            </div>
        `);
    }

    elements.stats.innerHTML = rows.length
        ? rows.join("")
        : "<p>لا توجد إحصائيات متاحة لهذه المباراة حتى الآن.</p>";
}

function renderHeadToHead(data) {
    if (!data) {
        elements.headToHead.innerHTML = "<p>لا توجد مواجهات سابقة متاحة.</p>";
        return;
    }

    const summary = data.summary || {};
    const previous = data.previous_matches || [];

    let html = `
        <div class="h2h-summary">
            <p>إجمالي المواجهات: ${escapeHTML(summary.total_matches ?? previous.length)}</p>
            <p>التعادل: ${escapeHTML(summary.draws ?? "غير متاح")}</p>
        </div>
    `;

    if (previous.length) {
        html += previous.slice(0, 10).map(match => `
            <div class="h2h-match">
                <span>${escapeHTML(match.home_team?.name || match.home_team_name || "الفريق الأول")}</span>
                <strong>${escapeHTML(match.score?.home ?? "-")} : ${escapeHTML(match.score?.away ?? "-")}</strong>
                <span>${escapeHTML(match.away_team?.name || match.away_team_name || "الفريق الثاني")}</span>
            </div>
        `).join("");
    } else {
        html += "<p>لا توجد مواجهات سابقة مسجلة.</p>";
    }

    elements.headToHead.innerHTML = html;
}

function renderVenue(data) {
    if (!data) {
        elements.venue.innerHTML = "<p>معلومات الملعب غير متاحة.</p>";
        return;
    }

    const name = data.name || data.venue_name || "غير محدد";
    const city = data.city || data.venue_city || "غير محددة";

    elements.venue.innerHTML = `
        <p>الملعب: ${escapeHTML(name)}</p>
        <p>المدينة: ${escapeHTML(city)}</p>
    `;
}

async function loadMatch() {
    if (!matchId || !/^\d+$/.test(matchId)) {
        elements.league.textContent = "رابط المباراة غير صحيح.";
        return;
    }

    try {
        const response = await fetch(`/api/matches/${matchId}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.error || "تعذر تحميل المباراة.");
        }

        const match = result.data;
        const home = getTeam(match.home_team);
        const away = getTeam(match.away_team);

        elements.league.textContent =
           match.league?.league_name || "الدوري غير معروف";

        elements.homeName.textContent = home.name;
        elements.awayName.textContent = away.name;

        if (home.logo) elements.homeLogo.src = home.logo;
        if (away.logo) elements.awayLogo.src = away.logo;

        elements.homeLogo.alt = home.name;
        elements.awayLogo.alt = away.name;

        const score = match.score || {};
        const homeScore = score.home ?? "-";
        const awayScore = score.away ?? "-";

        elements.score.textContent = `${homeScore} : ${awayScore}`;
        elements.status.textContent =
            match.status_localized || match.status || "غير محدد";

        elements.date.textContent = formatDate(match.match_date);

        const lineups = match.lineups || {};

        const homeLineup = lineups.home || [];
        const awayLineup = lineups.away || [];

        elements.official.innerHTML = `
            <h3>${escapeHTML(home.name)}</h3>
            <div class="team-lineup"></div>
            <h3>${escapeHTML(away.name)}</h3>
            <div class="team-lineup"></div>
        `;

        const lineupContainers =
            elements.official.querySelectorAll(".team-lineup");

        renderLineup(lineupContainers[0], homeLineup);
        renderLineup(lineupContainers[1], awayLineup);

        elements.expected.innerHTML =
            "<p>لا تتوفر تشكيلة متوقعة موثوقة لهذه المباراة حاليًا.</p>";

        renderStats(match.stats);
        renderHeadToHead(match.head_to_head);
        renderVenue(match.venue);

    } catch (error) {
        elements.league.textContent = "حدث خطأ أثناء تحميل المباراة.";
        elements.stats.textContent = error.message;
        console.error(error);
    }
}

document.querySelectorAll("[data-lineup]").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll("[data-lineup]").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        const selected = button.dataset.lineup;

        elements.official.hidden = selected !== "official";
        elements.expected.hidden = selected !== "expected";
    });
});

loadMatch();
