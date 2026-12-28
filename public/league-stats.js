
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league");

const $ = id => document.getElementById(id);

let currentStats = null;
let currentRanking = "points";
let currentLeague = null;

const leagueName = $("league-name");
const statsMessage = $("stats-message");
const statsCards = $("stats-cards");
const teamsStats = $("teams-stats");
const highlights = $("highlights");
const backLink = $("back-link");

const tabButtons = document.querySelectorAll(".stats-tabs button");
const sections = document.querySelectorAll(".stats-section");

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

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showMessage(message) {
    if (statsMessage) {
        statsMessage.textContent = message;
    }
}

async function fetchAPI(url) {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(
            data.error?.message ||
            data.error ||
            "حدث خطأ أثناء تحميل البيانات"
        );
    }

    return data;
}

// جلب الدوري والموسم من قائمة PitchAPI
async function loadLeagueInfo() {
    if (!leagueId || !/^l_[A-Za-z0-9]+$/.test(leagueId)) {
        throw new Error("رابط الدوري غير صحيح.");
    }

    const result = await fetchAPI("/api/pitchapi/leagues");
    const leagues = result.data || [];

    const league = leagues.find(item =>
        String(item.id) === String(leagueId)
    );

    if (!league) {
        throw new Error("لم يتم العثور على الدوري.");
    }

    currentLeague = league;

    if (leagueName) {
        leagueName.textContent = league.name || "إحصائيات الدوري";
    }

    if (backLink) {
        backLink.href = `league.html?league=${encodeURIComponent(leagueId)}`;
    }

    const seasons = Array.isArray(league.seasons)
        ? league.seasons
        : [];

    if (!seasons.length) {
        throw new Error("لا توجد مواسم متاحة لهذا الدوري.");
    }

    // آخر موسم موجود في قائمة الدوري
    return seasons[seasons.length - 1];
}

// تحويل بيانات الفريق
function getTeamInfo(team) {
    return {
        id: team?.id || team?.name || "unknown",
        name: team?.name || "فريق غير معروف",
        logo: team?.image_url || ""
    };
}

// حساب الإحصائيات من النتائج المكتملة
function calculateStats(matches) {
    const teams = {};

    let totalGoals = 0;
    let homeWins = 0;
    let awayWins = 0;
    let draws = 0;
    let biggestWin = null;
    let highestScoringMatch = null;
    let completedMatches = 0;

    function getTeam(teamInfo) {
        const id = String(teamInfo.id);

        if (!teams[id]) {
            teams[id] = {
                id,
                name: teamInfo.name,
                logo: teamInfo.logo,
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

        return teams[id];
    }

    matches.forEach(match => {
        if (match.status !== "finished") return;

        const home = getTeamInfo(match.home_team);
        const away = getTeamInfo(match.away_team);

        const homeGoals = Number(match.score_home);
        const awayGoals = Number(match.score_away);

        if (
            !match.home_team ||
            !match.away_team ||
            match.score_home === null ||
            match.score_home === undefined ||
            match.score_away === null ||
            match.score_away === undefined ||
            !Number.isFinite(homeGoals) ||
            !Number.isFinite(awayGoals)
        ) {
            return;
        }

        const homeTeam = getTeam(home);
        const awayTeam = getTeam(away);

        completedMatches++;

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

        const difference = Math.abs(homeGoals - awayGoals);

        if (!biggestWin || difference > biggestWin.difference) {
            biggestWin = {
                home: home.name,
                away: away.name,
                score: `${homeGoals} - ${awayGoals}`,
                difference
            };
        }

        const matchGoals = homeGoals + awayGoals;

        if (
            !highestScoringMatch ||
            matchGoals > highestScoringMatch.goals
        ) {
            highestScoringMatch = {
                home: home.name,
                away: away.name,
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
        highestScoringMatch,
        completedMatches
    };
}

// خيارات تصنيف الأندية
function renderTeamRankings(stats) {
    const selectedOption = rankingOptions.find(
        option => option.id === currentRanking
    );

    const sortedTeams = [...stats.table].sort((a, b) => {
        const difference =
            a[selectedOption.field] - b[selectedOption.field];

        if (difference !== 0) {
            return selectedOption.order === "asc"
                ? difference
                : -difference;
        }

        return b.points - a.points;
    });

    const fieldLabel = {
        points: "النقاط",
        goalsFor: "الأهداف المسجلة",
        goalsAgainst: "الأهداف المستقبلة",
        cleanSheets: "كلين شيت"
    };

    teamsStats.innerHTML = `
        <h2>تصنيفات الأندية</h2>

        <p class="ranking-description">
            اختر التصنيف الذي تريد مشاهدة الأندية حسبه.
        </p>

        <div class="ranking-options">
            ${rankingOptions.map(option => `
                <button
                    type="button"
                    class="ranking-option ${
                        currentRanking === option.id ? "active" : ""
                    }"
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
                            <th>${fieldLabel[selectedOption.field]}</th>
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
                                    <span class="ranking-position">
                                        ${index + 1}
                                    </span>
                                </td>

                                <td class="ranking-team">
                                    ${team.logo ? `
                                        <img
                                            src="${escapeHTML(team.logo)}"
                                            alt=""
                                            onerror="this.style.display='none'">
                                    ` : ""}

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

// تغيير التصنيف
if (teamsStats) {
    teamsStats.addEventListener("click", event => {
        const button = event.target.closest("[data-ranking]");

        if (!button || !currentStats) return;

        currentRanking = button.dataset.ranking;
        renderTeamRankings(currentStats);
    });
}

// عرض الإحصائيات العامة
function renderStats(stats) {
    const matchCount = stats.completedMatches;

    const average = matchCount
        ? (stats.totalGoals / matchCount).toFixed(2)
        : "0";

    statsCards.innerHTML = `
        <div class="stat-card">
            <h3>المباريات المكتملة</h3>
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
                    ? `${escapeHTML(stats.biggestWin.home)}
                       ${stats.biggestWin.score}
                       ${escapeHTML(stats.biggestWin.away)}`
                    : "-"}
            </strong>
        </p>

        <p>
            أكثر مباراة أهدافًا:
            <strong>
                ${stats.highestScoringMatch
                    ? `${escapeHTML(stats.highestScoringMatch.home)}
                       ${stats.highestScoringMatch.score}
                       ${escapeHTML(stats.highestScoringMatch.away)}`
                    : "-"}
            </strong>
        </p>
    `;
}

// التبويبات
tabButtons.forEach(button => {
    button.addEventListener("click", () => {
        const target = button.dataset.tab;

        tabButtons.forEach(btn =>
            btn.classList.remove("active")
        );

        button.classList.add("active");

        sections.forEach(section => {
            section.hidden = section.id !== target;
        });
    });
});

// تحميل إحصائيات الموسم
async function loadLeagueStats() {
    try {
        if (
            !leagueName ||
            !statsCards ||
            !teamsStats ||
            !highlights ||
            !statsMessage
        ) {
            throw new Error(
                "بعض عناصر صفحة الإحصائيات غير موجودة في HTML."
            );
        }

        showMessage("جاري تحميل الدوري والموسم...");

        const season = await loadLeagueInfo();

        showMessage(`جاري تحميل نتائج موسم ${season}...`);

        const url =
            `/api/pitchapi/leagues/${encodeURIComponent(leagueId)}/matches` +
            `?season=${encodeURIComponent(season)}&status=all`;

        const result = await fetchAPI(url);

        const matches = result.data?.matches || [];

        if (!Array.isArray(matches) || !matches.length) {
            showMessage("لا توجد مباريات متاحة لهذا الموسم.");
            return;
        }

        currentStats = calculateStats(matches);

        if (!currentStats.completedMatches) {
            showMessage(
                "لا توجد مباريات مكتملة يمكن حساب الإحصائيات منها."
            );
            return;
        }

        renderStats(currentStats);

        showMessage(
            `تم تحميل ${currentStats.completedMatches} مباراة مكتملة من موسم ${season}.`
        );

    } catch (error) {
        console.error("LEAGUE STATS ERROR:", error);
        showMessage("حدث خطأ أثناء تحميل الإحصائيات: " + error.message);
    }
}

loadLeagueStats();
