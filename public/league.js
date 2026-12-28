
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league");

const $ = id => document.getElementById(id);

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
    if (!team) return { name: "فريق غير معروف", logo: "" };

    return {
        name: team.name || team.team_name || "فريق غير معروف",
        logo: team.image_url || team.logo || team.team_logo || ""
    };
}

function formatDate(match) {
    const value = match.time_utc || match.date || match.match_date;

    if (!value) return "الموعد غير محدد";

    const date = new Date(value);

    if (isNaN(date.getTime())) return "الموعد غير محدد";

    return date.toLocaleString("ar-SA", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Riyadh"
    });
}

async function loadLeague() {
    if (!leagueId || !leagueId.startsWith("l_")) {
        $("league-name").textContent = "الدوري غير معروف";
        $("league-info").textContent = "رابط الدوري غير صحيح.";
        $("matches-container").textContent = "";
        $("teams-container").textContent = "";
        return;
    }

    try {
        const response = await fetchAPI("/api/pitchapi/leagues");
        const leagues = response.data || [];

        const league = leagues.find(item =>
            String(item.id) === String(leagueId)
        );

        if (!league) {
            throw new Error("لم يتم العثور على هذا الدوري.");
        }

        $("league-name").textContent = league.name || "دوري كرة القدم";
        $("league-country").textContent =
            league.country_code || "";

        if (league.image_url) {
            $("league-logo").src = league.image_url;
            $("league-logo").hidden = false;
        }

        const seasons = Array.isArray(league.seasons)
            ? league.seasons
            : [];

        $("league-info").textContent =
            "المواسم المتاحة: " +
            (seasons.length ? seasons.join("، ") : "غير محددة");

        await loadMatches();

    } catch (error) {
        $("league-name").textContent = "تعذر تحميل الدوري";
        $("league-info").textContent = error.message;
        $("matches-container").textContent = error.message;
        $("teams-container").textContent = error.message;
    }
}

async function loadMatches() {
    $("matches-container").textContent = "جاري تحميل المباريات...";

    try {
        const data = await fetchAPI(
            `/api/pitchapi/leagues/${encodeURIComponent(leagueId)}/matches?status=all`
        );

        const matches =
            data.data?.matches ||
            data.data ||
            [];

        if (!Array.isArray(matches) || matches.length === 0) {
            $("matches-container").textContent =
                "لا توجد مباريات متاحة لهذا الدوري حاليًا.";
            $("teams-container").textContent =
                "لا توجد بيانات فرق متاحة.";
            return;
        }

        const teams = new Map();

        matches.forEach(match => {
            const home = getTeam(match.home_team);
            const away = getTeam(match.away_team);

            if (match.home_team?.id) {
                teams.set(match.home_team.id, {
                    ...home,
                    id: match.home_team.id
                });
            }

            if (match.away_team?.id) {
                teams.set(match.away_team.id, {
                    ...away,
                    id: match.away_team.id
                });
            }
        });

        $("teams-container").innerHTML = teams.size
            ? [...teams.values()].map(team => `
                <div class="team" style="display:flex;align-items:center;gap:10px;padding:10px 0;">
                    ${team.logo
                        ? `<img src="${escapeHTML(team.logo)}" alt="" width="30" height="30" style="object-fit:contain">`
                        : ""}
                    <span>${escapeHTML(team.name)}</span>
                </div>
            `).join("")
            : "لا توجد بيانات فرق متاحة.";

        $("matches-container").innerHTML = matches.map(match => {
            const home = getTeam(match.home_team);
            const away = getTeam(match.away_team);

            const homeScore = match.score_home ?? "-";
            const awayScore = match.score_away ?? "-";

            const status = match.status || "";

            return `
                <div class="match-card">
                    <div class="team">
                        ${home.logo
                            ? `<img src="${escapeHTML(home.logo)}" alt="">`
                            : ""}
                        <span>${escapeHTML(home.name)}</span>
                    </div>

                    <div class="match-score">
                        <strong>${escapeHTML(homeScore)} - ${escapeHTML(awayScore)}</strong>
                        <small>${escapeHTML(formatDate(match))}</small>
                        <small>${escapeHTML(status)}</small>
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

    } catch (error) {
        $("matches-container").textContent = error.message;
        $("teams-container").textContent =
            "تعذر تحميل الفرق.";
    }
}

loadLeague();
