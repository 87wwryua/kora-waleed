const params = new URLSearchParams(window.location.search);
const teamId = params.get("id");

const teamInfo = document.getElementById("team-info");
const detailsContainer = document.getElementById("team-details");
const squadContainer = document.getElementById("team-squad");
const matchesContainer = document.getElementById("team-matches");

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

async function loadTeam() {
    if (!teamId || !/^\d+$/.test(teamId)) {
        teamInfo.textContent = "رقم الفريق غير صحيح.";
        return;
    }

    try {
        const result = await fetchAPI(`/api/teams/${teamId}`);
        const team = result.data;

        document.title = `KORA WALEED | ${team.name}`;

        teamInfo.innerHTML = `
            <div class="team-header">
                <img src="${escapeHTML(team.crest)}"
                     alt="${escapeHTML(team.name)}"
                     style="width:110px;height:110px;object-fit:contain;">

                <h1>${escapeHTML(team.name)}</h1>
            </div>
        `;

        detailsContainer.innerHTML = `
            <p>الدولة: ${escapeHTML(team.area?.name || "غير متاحة")}</p>
            <p>الملعب: ${escapeHTML(team.venue || "غير متاح")}</p>
            <p>سنة التأسيس: ${escapeHTML(team.founded || "غير متاحة")}</p>
            <p>المدرب: ${escapeHTML(team.coach?.name || "غير متاح")}</p>
        `;

        const players = team.squad || [];

        if (players.length === 0) {
            squadContainer.textContent = "قائمة اللاعبين غير متاحة حاليًا.";
        } else {
            squadContainer.innerHTML = `
                <div class="squad-list">
                    ${players.map(player => `
                        <div class="player-card">
                            <h3>${escapeHTML(player.name)}</h3>
                            <p>المركز: ${escapeHTML(player.position || "غير محدد")}</p>
                            <p>الجنسية: ${escapeHTML(player.nationality || "غير متاحة")}</p>
                            <p>الرقم: ${escapeHTML(player.shirtNumber ?? "-")}</p>
                        </div>
                    `).join("")}
                </div>
            `;
        }

        await loadTeamMatches();

    } catch (error) {
        teamInfo.textContent = error.message;
    }
}

async function loadTeamMatches() {
    matchesContainer.textContent = "جاري تحميل المباريات...";

    try {
        const result = await fetchAPI(`/api/teams/${teamId}/matches`);
        const matches = result.data?.matches || [];

        if (matches.length === 0) {
            matchesContainer.textContent = "لا توجد مباريات قادمة متاحة حاليًا.";
            return;
        }

        matchesContainer.innerHTML = matches.map(match => {
            const home = match.home_team || {};
            const away = match.away_team || {};

            const date = new Date(match.match_date);

            const time = isNaN(date.getTime())
                ? "الموعد غير محدد"
                : date.toLocaleString("ar-SA", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Riyadh"
                });

            return `
                <a href="match.html?id=${encodeURIComponent(match.match_id)}"
                   class="match-card"
                   style="text-decoration:none;color:inherit;display:flex;">

                    <div class="team">
                        <img src="${escapeHTML(home.team_logo)}" alt="">
                        <span>${escapeHTML(home.team_name)}</span>
                    </div>

                    <div class="score">
                        <strong>VS</strong>
                        <small>${escapeHTML(time)}</small>
                    </div>

                    <div class="team">
                        <img src="${escapeHTML(away.team_logo)}" alt="">
                        <span>${escapeHTML(away.team_name)}</span>
                    </div>

                </a>
            `;
        }).join("");

    } catch (error) {
        matchesContainer.textContent = error.message;
    }
}

loadTeam();