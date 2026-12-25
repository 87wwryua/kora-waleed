
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league") || "15";

const leagueNames = {
    15: "الدوري الإنجليزي الممتاز",
    10: "الدوري الإسباني",
    45: "دوري أبطال أوروبا"
};

const seasonIds = {
    15: "103535"
};

const leagueName = document.getElementById("league-name");
const statsMessage = document.getElementById("stats-message");
const statsCards = document.getElementById("stats-cards");
const teamsStats = document.getElementById("teams-stats");
const highlights = document.getElementById("highlights");
const backLink = document.getElementById("back-link");

let currentStats = null;
let currentRanking = "points";

// التبويبات الرئيسية
const tabButtons = document.querySelectorAll(".stats-tabs button");
const sections = document.querySelectorAll(".stats-section");

tabButtons.forEach(button => {
    button.addEventListener("click", () => {
        const target = button.dataset.tab;

        tabButtons.forEach(btn => btn.classList.remove("active"));
        button.classList.add("active");

        sections.forEach(section => {
            section.hidden = section.id !== target;
        });
    });
});

if (leagueName) {
    leagueName.textContent = leagueNames[leagueId] || "إحصائيات الدوري";
}

if (backLink) {
    backLink.href = `league.html?league=${leagueId}`;
}

function showMessage(message) {
    if (statsMessage) {
        statsMessage.textContent = message;
    }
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

// حساب إحصائيات الدوري والأندية
function calculateStats(matches) {
    const teams = {};

    let totalGoals = 0;
    let homeWins = 0;
    let awayWins = 0;
    let draws = 0;
    let biggestWin = null;
    let highestScoringMatch = null;

    function getTeam(team) {
        if (!teams[team.team_id]) {
            teams[team.team_id] = {
                id: team.team_id,
                name: team.team_name,
                logo: team.team_logo,
                played: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                goalsFor: 0,
                goalsAgainst: 0,
                cleanSheets: 0,
                points: 0
            };
        }

        return teams[team.team_id];
    }

    matches.forEach(match => {
        const home = match.home_team;
        const away = match.away_team;

        const homeGoals = Number(match.goals?.home);
        const awayGoals = Number(match.goals?.away);

        if (
            !home || !away ||
            !Number.isFinite(homeGoals) ||
            !Number.isFinite(awayGoals)
        ) return;

        const homeTeam = getTeam(home);
        const awayTeam = getTeam(away);

        homeTeam.played++;
        awayTeam.played++;

        homeTeam.goalsFor += homeGoals;
        homeTeam.goalsAgainst += awayGoals;

        awayTeam.goalsFor += awayGoals;
        awayTeam.goalsAgainst += homeGoals;

        totalGoals += homeGoals + awayGoals;

        if (awayGoals === 0) homeTeam.cleanSheets++;
        if (homeGoals === 0) awayTeam.cleanSheets++;

        if (homeGoals > awayGoals) {
            homeTeam.wins++;
            homeTeam.points += 3;
            awayTeam.losses++;
            homeWins++;
        } else if (awayGoals > homeGoals) {
            awayTeam.wins++;
            awayTeam.points += 3;
            homeTeam.losses++;
            awayWins++;
        } else {
            homeTeam.draws++;
            awayTeam.draws++;
            homeTeam.points++;
            awayTeam.points++;
            draws++;
        }

        const goalDifference = Math.abs(homeGoals - awayGoals);

        if (!biggestWin || goalDifference > biggestWin.difference) {
            biggestWin = {
                home: home.team_name,
                away: away.team_name,
                score: `${homeGoals} - ${awayGoals}`,
                difference: goalDifference
            };
        }

        const matchGoals = homeGoals + awayGoals;

        if (!highestScoringMatch || matchGoals > highestScoringMatch.goals) {
            highestScoringMatch = {
                home: home.team_name,
                away: away.team_name,
                score: `${homeGoals} - ${awayGoals}`,
                goals: matchGoals
            };
        }
    });

    const table = Object.values(teams).map(team => ({
        ...team,
        goalDifference: team.goalsFor - team.goalsAgainst
    }));

    table.sort((a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor
    );

    return {
        table,
        totalGoals,
        homeWins,
        awayWins,
        draws,
        biggestWin,
        highestScoringMatch
    };
}

// خيارات تصنيف الأندية
const rankingOptions = [
    {
        id: "points",
        label: "ترتيب النقاط",
        description: "الأعلى نقاطًا",
        field: "points",
        order: "desc"
    },
    {
        id: "goalsFor",
        label: "الأكثر تسجيلًا",
        description: "أكثر الأندية إحرازًا للأهداف",
        field: "goalsFor",
        order: "desc"
    },
    {
        id: "leastGoalsFor",
        label: "الأقل تسجيلًا",
        description: "أقل الأندية إحرازًا للأهداف",
        field: "goalsFor",
        order: "asc"
    },
    {
        id: "goalsAgainst",
        label: "الأكثر استقبالًا",
        description: "أكثر الأندية استقبالًا للأهداف",
        field: "goalsAgainst",
        order: "desc"
    },
    {
        id: "leastGoalsAgainst",
        label: "الأقل استقبالًا",
        description: "أقل الأندية استقبالًا للأهداف",
        field: "goalsAgainst",
        order: "asc"
    },
    {
        id: "cleanSheets",
        label: "الكلين شيت",
        description: "أكثر الأندية حفاظًا على نظافة الشباك",
        field: "cleanSheets",
        order: "desc"
    }
];

// عرض خيارات الترتيب وجدول الأندية
function renderTeamRankings(stats) {
    const selectedOption = rankingOptions.find(
        option => option.id === currentRanking
    );

    const sortedTeams = [...stats.table].sort((a, b) => {
        const difference = a[selectedOption.field] - b[selectedOption.field];

        if (difference !== 0) {
            return selectedOption.order === "asc"
                ? difference
                : -difference;
        }

        return b.points - a.points;
    });

    teamsStats.innerHTML = `
        <h2>تصنيفات الأندية</h2>

        <p class="ranking-description">
            اختر التصنيف الذي تريد مشاهدة الأندية حسبه.
        </p>

        <div class="ranking-options">
            ${rankingOptions.map(option => `
                <button
                    type="button"
                    class="ranking-option ${currentRanking === option.id ? "active" : ""}"
                    data-ranking="${option.id}">
                    <span>${option.label}</span>
                    <small>${option.description}</small>
                </button>
            `).join("")}
        </div>

        <div class="ranking-results">
            <h3>${selectedOption.label}</h3>

            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>المركز</th>
                            <th>النادي</th>
                            <th>${selectedOption.field === "points" ? "النقاط" :
                                selectedOption.field === "goalsFor" ? "الأهداف المسجلة" :
                                selectedOption.field === "goalsAgainst" ? "الأهداف المستقبلة" :
                                "كلين شيت"}</th>
                            <th>لعب</th>
                            <th>فاز</th>
                            <th>تعادل</th>
                            <th>خسر</th>
                            <th>النقاط</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${sortedTeams.map((team, index) => `
                            <tr>
                                <td>
                                    <span class="ranking-position">${index + 1}</span>
                                </td>

                                <td class="ranking-team">
                                    <img
                                        src="${escapeHTML(team.logo)}"
                                        alt=""
                                        onerror="this.style.display='none'">
                                    <strong>${escapeHTML(team.name)}</strong>
                                </td>

                                <td class="ranking-value">
                                    ${team[selectedOption.field]}
                                </td>

                                <td>${team.played}</td>
                                <td>${team.wins}</td>
                                <td>${team.draws}</td>
                                <td>${team.losses}</td>
                                <td>${team.points}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// تغيير التصنيف عند الضغط
teamsStats.addEventListener("click", event => {
    const button = event.target.closest("[data-ranking]");

    if (!button || !currentStats) return;

    currentRanking = button.dataset.ranking;
    renderTeamRankings(currentStats);
});

// عرض الإحصائيات العامة
function renderStats(stats, matchCount) {
    const average = matchCount
        ? (stats.totalGoals / matchCount).toFixed(2)
        : "0";

    statsCards.innerHTML = `
        <div class="stat-card">
            <h3>المباريات</h3>
            <strong>${matchCount}</strong>
        </div>

        <div class="stat-card">
            <h3>الأهداف</h3>
            <strong>${stats.totalGoals}</strong>
        </div>

        <div class="stat-card">
            <h3>معدل الأهداف</h3>
            <strong>${average}</strong>
        </div>

        <div class="stat-card">
            <h3>فوز أصحاب الأرض</h3>
            <strong>${stats.homeWins}</strong>
        </div>

        <div class="stat-card">
            <h3>فوز الضيوف</h3>
            <strong>${stats.awayWins}</strong>
        </div>

        <div class="stat-card">
            <h3>التعادلات</h3>
            <strong>${stats.draws}</strong>
        </div>
    `;

    renderTeamRankings(stats);

    const topScorerTeam = [...stats.table].sort(
        (a, b) => b.goalsFor - a.goalsFor
    )[0];

    const mostWins = [...stats.table].sort(
        (a, b) => b.wins - a.wins
    )[0];

    const bestCleanSheets = [...stats.table].sort(
        (a, b) => b.cleanSheets - a.cleanSheets
    )[0];

    highlights.innerHTML = `
        <h2>أبرز الإحصائيات</h2>

        <p>
            أكثر الأندية تسجيلًا:
            <strong>${escapeHTML(topScorerTeam?.name || "-")}</strong>
            (${topScorerTeam?.goalsFor ?? 0} هدف)
        </p>

        <p>
            أكثر الأندية فوزًا:
            <strong>${escapeHTML(mostWins?.name || "-")}</strong>
            (${mostWins?.wins ?? 0} فوز)
        </p>

        <p>
            أكثر الأندية بشباك نظيفة:
            <strong>${escapeHTML(bestCleanSheets?.name || "-")}</strong>
            (${bestCleanSheets?.cleanSheets ?? 0})
        </p>

        <p>
            أكبر انتصار:
            <strong>
                ${stats.biggestWin
                    ? `${escapeHTML(stats.biggestWin.home)} ${stats.biggestWin.score} ${escapeHTML(stats.biggestWin.away)}`
                    : "-"}
            </strong>
        </p>

        <p>
            أكثر مباراة أهدافًا:
            <strong>
                ${stats.highestScoringMatch
                    ? `${escapeHTML(stats.highestScoringMatch.home)} ${stats.highestScoringMatch.score} ${escapeHTML(stats.highestScoringMatch.away)}`
                    : "-"}
            </strong>
        </p>
    `;
}

// تحميل بيانات الموسم
async function loadLeagueStats() {
    try {
        const seasonId = seasonIds[leagueId];

        if (!seasonId) {
            showMessage("بيانات الموسم لهذا الدوري لم يتم التحقق منها بعد.");
            return;
        }

        showMessage("جاري تحميل إحصائيات الموسم...");

        const response = await fetch(
            `/api/fixtures/results?league_id=${encodeURIComponent(leagueId)}&season_id=${encodeURIComponent(seasonId)}`
        );

        if (!response.ok) {
            throw new Error("تعذر الاتصال بالسيرفر");
        }

        const result = await response.json();

        if (!result.success || !Array.isArray(result.data?.matches)) {
            throw new Error("بيانات المباريات غير صالحة");
        }

        if (!result.meta?.all_pages_fetched) {
            throw new Error("لم يتم تحميل جميع صفحات نتائج الموسم");
        }

        const matches = result.data.matches.filter(
            match => match.status === "complete"
        );

        if (!matches.length) {
            showMessage("لا توجد مباريات مكتملة لهذا الموسم.");
            return;
        }

        currentStats = calculateStats(matches);
        renderStats(currentStats, matches.length);

        showMessage(
            `تم تحميل إحصائيات ${matches.length} مباراة من الموسم كاملًا.`
        );

    } catch (error) {
        console.error(error);
        showMessage("حدث خطأ أثناء تحميل الإحصائيات: " + error.message);
    }
}

loadLeagueStats();
