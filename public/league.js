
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
        throw new Error(data.error || "فشل تحميل البيانات");
    }

    return data;
}

async function loadLeague() {
    if (!leagueId || !leagueId.startsWith("l_")) {
        leagueName.textContent = "الدوري غير معروف";
        standingsContainer.textContent = "معرف الدوري غير صحيح";
        matchesContainer.textContent = "";
        return;
    }

    try {
        leagueName.textContent = "جاري تحميل الدوري...";

        const result = await fetchAPI(
            `/api/pitchapi/leagues/${encodeURIComponent(leagueId)}/matches?status=all`
        );

        const league = result.data?.league;
        const matches = result.data?.matches || [];

        if (!league) throw new Error("بيانات الدوري غير متاحة");

        leagueName.textContent = league.name;

        loadStandings(matches);
        loadMatches(matches);

    } catch (error) {
        leagueName.textContent = "خطأ في تحميل الدوري";
        standingsContainer.textContent = error.message;
        matchesContainer.textContent = "";
    }
}

function loadStandings(matches) {
    const teams = {};

    matches.forEach(match => {
        if (match.status !== "finished") return;

        const home = match.home_team;
        const away = match.away_team;

        if (!home || !away) return;

        [home, away].forEach(team => {
            if (!teams[team.id]) {
                teams[team.id] = {
                    id: team.id,
                    name: team.name,
                    logo: team.image_url,
                    played: 0,
                    wins: 0,
                    draws: 0,
                    losses: 0,
                    gf: 0,
                    ga: 0,
                    points: 0
                };
            }
        });

        const h = teams[home.id];
        const a = teams[away.id];

        const hg = Number(match.score_home);
        const ag = Number(match.score_away);

        if (!Number.isFinite(hg) || !Number.isFinite(ag)) return;

        h.played++;
        a.played++;

        h.gf += hg;
        h.ga += ag;
        a.gf += ag;
        a.ga += hg;

        if (hg > ag) {
            h.wins++;
            h.points += 3;
            a.losses++;
        } else if (hg < ag) {
            a.wins++;
            a.points += 3;
            h.losses++;
        } else {
            h.draws++;
            a.draws++;
            h.points++;
            a.points++;
        }
    });

    const table = Object.values(teams).sort((a, b) =>
        b.points - a.points ||
        (b.gf - b.ga) - (a.gf - a.ga) ||
        b.gf - a.gf
    );

    if (!table.length) {
        standingsContainer.textContent = "لا توجد نتائج مكتملة لحساب الترتيب.";
        return;
    }

    standingsContainer.innerHTML = `
        <div class="table-wrapper">
            <table class="standings-table">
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
                    ${table.map((team, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td class="team-cell">
                                ${team.logo
                                    ? `<img src="${escapeHTML(team.logo)}" alt="" loading="lazy">`
                                    : ""}
                                <span>${escapeHTML(team.name)}</span>
                            </td>
                            <td>${team.played}</td>
                            <td>${team.wins}</td>
                            <td>${team.draws}</td>
                            <td>${team.losses}</td>
                            <td>${team.gf}</td>
                            <td>${team.ga}</td>
                            <td>${team.gf - team.ga}</td>
                            <td class="points-cell"><strong>${team.points}</strong></td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function loadMatches(matches) {
    if (!matches.length) {
        matchesContainer.textContent = "لا توجد مباريات متاحة حاليًا.";
        return;
    }

    const sorted = [...matches].sort((a, b) =>
        new Date(a.time_utc || a.date) - new Date(b.time_utc || b.date)
    );

    matchesContainer.innerHTML = sorted.map(match => {
        const home = match.home_team || {};
        const away = match.away_team || {};

        const date = new Date(match.time_utc || match.date);

        const time = isNaN(date.getTime())
            ? "الموعد غير محدد"
            : date.toLocaleString("ar-SA", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Riyadh"
            });

        const finished = match.status === "finished";

        return `
            <div class="match-card">
                <div class="team">
                    ${home.image_url
                        ? `<img src="${escapeHTML(home.image_url)}" alt="" loading="lazy">`
                        : ""}
                    <span>${escapeHTML(home.name || "الفريق الأول")}</span>
                </div>

                <div class="score">
                    <strong>
                        ${finished
                            ? `${escapeHTML(match.score_home)} - ${escapeHTML(match.score_away)}`
                            : "VS"}
                    </strong>
                    <small>${escapeHTML(time)}</small>
                    <small>${finished ? "انتهت" : escapeHTML(match.status || "قادمة")}</small>
                </div>

                <div class="team">
                    ${away.image_url
                        ? `<img src="${escapeHTML(away.image_url)}" alt="" loading="lazy">`
                        : ""}
                    <span>${escapeHTML(away.name || "الفريق الثاني")}</span>
                </div>
            </div>
        `;
    }).join("");
}

loadLeague();
