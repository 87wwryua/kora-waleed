
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league");

const leagueNames = {
    15: "الدوري الإنجليزي الممتاز",
    10: "الدوري الإسباني",
    45: "دوري أبطال أوروبا"
};

const leagueName = document.getElementById("league-name");
const standingsContainer = document.getElementById("league-standings");
const matchesContainer = document.getElementById("league-matches");

async function fetchAPI(url) {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(data.error || "حدث خطأ أثناء تحميل البيانات");
    }

    return data;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function loadLeague() {
    if (!leagueNames[leagueId]) {
        leagueName.textContent = "الدوري غير معروف";
        standingsContainer.textContent = "رابط الدوري غير صحيح.";
        matchesContainer.textContent = "";
        return;
    }

    leagueName.textContent = leagueNames[leagueId];

    await Promise.all([
        loadStandings(),
        loadMatches()
    ]);
}

async function loadStandings() {
    standingsContainer.textContent = "جاري تحميل الترتيب...";

    try {
        const data = await fetchAPI(
            `/api/standings?league=${leagueId}`
        );

        const standings = data.data?.standings || [];

        if (!Array.isArray(standings) || standings.length === 0) {
            standingsContainer.textContent =
                "بيانات الترتيب غير متاحة حاليًا.";
            return;
        }

        standingsContainer.innerHTML = `
            <div class="table-wrapper">
                <table class="standings-table">
                    <thead>
                        <tr>
                            <th class="position-col">#</th>
                            <th class="team-col">الفريق</th>
                            <th>لعب</th>
                            <th>فاز</th>
                            <th>تعادل</th>
                            <th>خسر</th>
                            <th>له</th>
                            <th>عليه</th>
                            <th>الفارق</th>
                            <th>النقاط</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${standings.map((item, index) => {
                            const team = item.team || {};
                            const record = item.record || {};
                            const goals = item.goals || {};

                            const teamId = Number(team.team_id);

                            const name = escapeHTML(
                                team.team_name_clean ||
                                team.team_name ||
                                "فريق"
                            );

                            const logo = team.team_logo
                                ? escapeHTML(team.team_logo)
                                : "";

                            const teamLink =
                                Number.isInteger(teamId) && teamId > 0
                                    ? `team.html?id=${teamId}`
                                    : "#";

                            return `
                                <tr>
                                    <td class="position-cell">
                                        ${item.position ?? index + 1}
                                    </td>

                                    <td class="team-cell">
                                        <a href="${teamLink}"
                                           class="team standings-team"
                                           style="text-decoration:none;color:inherit;cursor:pointer;">
                                            ${logo
                                                ? `<img src="${logo}" alt="" loading="lazy">`
                                                : ""}
                                            <span>${name}</span>
                                        </a>
                                    </td>

                                    <td>${record.matches_played ?? "-"}</td>
                                    <td>${record.wins ?? "-"}</td>
                                    <td>${record.draws ?? "-"}</td>
                                    <td>${record.losses ?? "-"}</td>
                                    <td>${goals.for ?? "-"}</td>
                                    <td>${goals.against ?? "-"}</td>
                                    <td>${goals.difference ?? "-"}</td>

                                    <td class="points-cell">
                                        <strong>${record.points ?? "-"}</strong>
                                    </td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        standingsContainer.textContent = error.message;
    }
}

async function loadMatches() {
    matchesContainer.textContent = "جاري تحميل المباريات...";

    try {
        const data = await fetchAPI("/api/fixtures/upcoming");
        const allMatches = data.data?.matches || [];

        const matches = allMatches.filter(match =>
            String(match.league?.league_id) === String(leagueId)
        );

        if (matches.length === 0) {
            matchesContainer.textContent =
                "لا توجد مباريات قادمة لهذا الدوري حاليًا.";
            return;
        }

        matchesContainer.innerHTML = matches.map(match => {
            const home = match.home_team || {};
            const away = match.away_team || {};
            const score = match.goals || {};

            const date = match.date_unix
                ? new Date(Number(match.date_unix) * 1000)
                : new Date(match.match_date);

            const time = isNaN(date.getTime())
                ? "الموعد غير محدد"
                : date.toLocaleString("ar-SA", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Riyadh"
                });

            return `
                <div class="match-card">
                    <div class="team">
                        ${home.team_logo
                            ? `<img src="${escapeHTML(home.team_logo)}" alt="" loading="lazy">`
                            : ""}
                        <span>${escapeHTML(home.team_name || "الفريق الأول")}</span>
                    </div>

                    <div class="score">
                        <strong>
                            ${escapeHTML(score.home ?? "-")} -
                            ${escapeHTML(score.away ?? "-")}
                        </strong>
                        <small>${escapeHTML(time)}</small>
                    </div>

                    <div class="team">
                        ${away.team_logo
                            ? `<img src="${escapeHTML(away.team_logo)}" alt="" loading="lazy">`
                            : ""}
                        <span>${escapeHTML(away.team_name || "الفريق الثاني")}</span>
                    </div>
                </div>
            `;
        }).join("");

    } catch (error) {
        matchesContainer.textContent = error.message;
    }
}

loadLeague();
