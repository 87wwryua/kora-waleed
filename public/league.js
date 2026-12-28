
const params = new URLSearchParams(location.search);
const leagueId = params.get("league");

const leagueName = document.getElementById("league-name");
const standingsContainer = document.getElementById("league-standings");
const matchesContainer = document.getElementById("league-matches");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function fetchAPI(url) {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || data.success === false) {
        throw new Error(data.error || "حدث خطأ أثناء تحميل البيانات");
    }

    return data;
}

function getTeam(team) {
    return {
        id: team?.id || "",
        name: team?.name || "فريق غير معروف",
        logo: team?.image_url || ""
    };
}

function calculateStandings(matches) {
    const teams = new Map();

    function addTeam(team) {
        const info = getTeam(team);

        if (!teams.has(info.id)) {
            teams.set(info.id, {
                ...info,
                played: 0,
                wins: 0,
                draws: 0,
                losses: 0,
                goalsFor: 0,
                goalsAgainst: 0,
                points: 0
            });
        }

        return teams.get(info.id);
    }

    matches.forEach(match => {
        if (match.status !== "finished") return;

        if (match.score_home == null || match.score_away == null) return;

        const home = addTeam(match.home_team);
        const away = addTeam(match.away_team);

        const hs = Number(match.score_home);
        const as = Number(match.score_away);

        if (!Number.isFinite(hs) || !Number.isFinite(as)) return;

        home.played++;
        away.played++;

        home.goalsFor += hs;
        home.goalsAgainst += as;

        away.goalsFor += as;
        away.goalsAgainst += hs;

        if (hs > as) {
            home.wins++;
            home.points += 3;
            away.losses++;
        } else if (hs < as) {
            away.wins++;
            away.points += 3;
            home.losses++;
        } else {
            home.draws++;
            away.draws++;
            home.points++;
            away.points++;
        }
    });

    return [...teams.values()]
        .map(team => ({
            ...team,
            difference: team.goalsFor - team.goalsAgainst
        }))
        .sort((a, b) =>
            b.points - a.points ||
            b.difference - a.difference ||
            b.goalsFor - a.goalsFor
        );
}

function renderStandings(standings) {
    if (!standings.length) {
        standingsContainer.textContent = "الترتيب غير متاح حاليًا.";
        return;
    }

    standingsContainer.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>#</th>
                        <th>الفريق</th>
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
                    ${standings.map((team, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>
                                <div style="display:flex;align-items:center;gap:8px">
                                    ${team.logo
                                        ? `<img src="${escapeHTML(team.logo)}" width="25" height="25" style="object-fit:contain" alt="">`
                                        : ""}
                                    <span>${escapeHTML(team.name)}</span>
                                </div>
                            </td>
                            <td>${team.played}</td>
                            <td>${team.wins}</td>
                            <td>${team.draws}</td>
                            <td>${team.losses}</td>
                            <td>${team.goalsFor}</td>
                            <td>${team.goalsAgainst}</td>
                            <td>${team.difference}</td>
                            <td><strong>${team.points}</strong></td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function renderMatches(matches) {
    if (!matches.length) {
        matchesContainer.textContent = "لا توجد مباريات متاحة حاليًا.";
        return;
    }

    matchesContainer.innerHTML = matches.map(match => {
        const home = getTeam(match.home_team);
        const away = getTeam(match.away_team);

        const date = new Date(match.time_utc || match.date);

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
                    ${home.logo
                        ? `<img src="${escapeHTML(home.logo)}" alt="">`
                        : ""}
                    <span>${escapeHTML(home.name)}</span>
                </div>

                <div class="match-score">
                    <strong>${match.score_home ?? "-"} - ${match.score_away ?? "-"}</strong>
                    <small>${escapeHTML(time)}</small>
                    <small>${escapeHTML(match.status || "")}</small>
                </div>

                <div class="team">
                    ${away.logo
                        ? `<img src="${escapeHTML(away.logo)}" alt="">`
                        : ""}
                    <span>${escapeHTML(away.name)}</span>
                </div>
            </div>
        `;
    }).join("");
}

async function loadLeague() {
    if (!leagueId || !leagueId.startsWith("l_")) {
        leagueName.textContent = "الدوري غير معروف";
        standingsContainer.textContent = "رابط الدوري غير صحيح.";
        matchesContainer.textContent = "";
        return;
    }

    try {
        leagueName.textContent = "جاري تحميل الدوري...";
        standingsContainer.textContent = "جاري حساب الترتيب...";
        matchesContainer.textContent = "جاري تحميل المباريات...";

        const data = await fetchAPI(
            `/api/pitchapi/leagues/${encodeURIComponent(leagueId)}/matches?status=all`
        );

        const league = data.data?.league;
        const matches = data.data?.matches || [];

        if (!league) {
            throw new Error("بيانات الدوري غير موجودة.");
        }

        leagueName.textContent = league.name;

        const finished = matches.filter(match =>
            match.status === "finished"
        );

        const standings = calculateStandings(finished);

        renderStandings(standings);
        renderMatches(matches);

    } catch (error) {
        leagueName.textContent = "تعذر تحميل الدوري";
        standingsContainer.textContent = error.message;
        matchesContainer.textContent = error.message;
    }
}

loadLeague();

