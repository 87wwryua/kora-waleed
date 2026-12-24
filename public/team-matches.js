const params = new URLSearchParams(window.location.search);
const teamId = params.get("id");

const matchesContainer = document.getElementById("team-matches");
const teamName = document.getElementById("team-name");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function loadMatches() {
    if (!teamId || !/^\d+$/.test(teamId)) {
        matchesContainer.textContent = "رقم الفريق غير صحيح.";
        return;
    }

    try {
        const response = await fetch(`/api/teams/${teamId}/matches`);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error("تعذر تحميل المباريات.");
        }

        const matches = result.data?.matches || [];

        if (matches.length === 0) {
            matchesContainer.textContent = "لا توجد مباريات قادمة حاليًا.";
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

async function loadTeamName() {
    try {
        const response = await fetch(`/api/teams/${teamId}`);
        const result = await response.json();

        if (response.ok && result.success) {
            teamName.textContent = `مباريات ${result.data.name}`;
            document.title = `KORA WALEED | مباريات ${result.data.name}`;
        }
    } catch (error) {
        console.error(error);
    }
}

loadTeamName();
loadMatches();

