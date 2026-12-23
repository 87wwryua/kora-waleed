
const matchesContainer = document.getElementById("matches");
const upcomingContainer = document.getElementById("upcoming-matches");

function renderMatches(matches, container) {
    if (!matches || matches.length === 0) {
        container.innerHTML = "<p>لا توجد مباريات متاحة حاليًا.</p>";
        return;
    }

    container.innerHTML = matches.map(match => {
        const home = match.home_team;
        const away = match.away_team;
        const score = match.score || {};

        const time = new Date(match.date_unix * 1000)
            .toLocaleString("ar-SA", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Riyadh"
            });

        return `
            <div class="match-card">
                <div class="team">
                    <img src="${home.team_logo}" alt="">
                    <span>${home.team_name}</span>
                </div>

                <div class="score">
                    <strong>
                        ${score.home ?? "-"} - ${score.away ?? "-"}
                    </strong>
                    <small>${time}</small>
                </div>

                <div class="team">
                    <img src="${away.team_logo}" alt="">
                    <span>${away.team_name}</span>
                </div>
            </div>
        `;
    }).join("");
}

async function loadMatches() {
    matchesContainer.innerHTML = "جاري تحميل المباريات...";

    try {
        const response = await fetch("/api/fixtures");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.error || "تعذر تحميل مباريات اليوم");
        }

        renderMatches(result.data?.matches, matchesContainer);

    } catch (error) {
        matchesContainer.innerHTML = error.message;
    }
}

async function loadUpcoming() {
    upcomingContainer.innerHTML = "جاري تحميل المباريات القادمة...";

    try {
        const response = await fetch("/api/fixtures/upcoming");
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.error || "تعذر تحميل المباريات القادمة");
        }

        renderMatches(result.data?.matches, upcomingContainer);

    } catch (error) {
        upcomingContainer.innerHTML = error.message;
    }
}

loadMatches();
loadUpcoming();
async function updateLiveMatches() {
    try {
        const response = await fetch("/api/fixtures/live");
        const result = await response.json();

        if (response.ok && result.success) {
            renderMatches(result.data?.matches, matchesContainer);
        }
    } catch (error) {
        console.error("Live update error:", error);
    }
}

setInterval(updateLiveMatches, 60000);