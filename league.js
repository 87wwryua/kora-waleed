
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league");

const leagueNames = {
    39: "الدوري الإنجليزي الممتاز",
    140: "الدوري الإسباني",
    135: "الدوري الإيطالي",
    2: "دوري أبطال أوروبا"
};

const leagueName = document.getElementById("league-name");
const standingsContainer = document.getElementById("league-standings");
const matchesContainer = document.getElementById("league-matches");

async function loadLeague() {
    if (!leagueNames[leagueId]) {
        leagueName.textContent = "الدوري غير معروف";
        standingsContainer.textContent = "رابط الدوري غير صحيح.";
        matchesContainer.textContent = "";
        return;
    }

    leagueName.textContent = leagueNames[leagueId];

    loadStandings();
    loadMatches();
}

async function loadStandings() {
    standingsContainer.textContent = "جاري تحميل الترتيب...";

    try {
        const response = await fetch(
            `/api/standings?league=${leagueId}&season=2024`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "تعذر تحميل الترتيب");
        }

        const table = data.response?.[0]?.league?.standings?.[0];

        if (!table || table.length === 0) {
            standingsContainer.textContent = "لا توجد بيانات ترتيب متاحة.";
            return;
        }

        standingsContainer.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>المركز</th>
                        <th>الفريق</th>
                        <th>لعب</th>
                        <th>النقاط</th>
                    </tr>
                </thead>
                <tbody>
                    ${table.map(team => `
                        <tr>
                            <td>${team.rank}</td>
                            <td>
                                <img src="${team.team.logo}" width="25">
                                ${team.team.name}
                            </td>
                            <td>${team.all.played}</td>
                            <td>${team.points}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;

    } catch (error) {
        standingsContainer.textContent = error.message;
    }
}

async function loadMatches() {
    matchesContainer.textContent = "جاري تحميل المباريات...";

    try {
        const today = new Date().toLocaleDateString("en-CA", {
            timeZone: "Asia/Riyadh"
        });

        const response = await fetch(`/api/fixtures?date=${today}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "تعذر تحميل المباريات");
        }

        const matches = (data.response || []).filter(match =>
            String(match.league.id) === String(leagueId)
        );

        if (matches.length === 0) {
            matchesContainer.textContent =
                "لا توجد مباريات لهذا الدوري اليوم.";
            return;
        }

        matchesContainer.innerHTML = matches.map(match => `
            <div class="match-card">
                <div class="team">
                    <img src="${match.teams.home.logo}" alt="">
                    <span>${match.teams.home.name}</span>
                </div>

                <div class="score">
                    <strong>${match.goals.home ?? "-"} - ${match.goals.away ?? "-"}</strong>
                    <small>${match.fixture.status.long}</small>
                </div>

                <div class="team">
                    <img src="${match.teams.away.logo}" alt="">
                    <span>${match.teams.away.name}</span>
                </div>
            </div>
        `).join("");

    } catch (error) {
        matchesContainer.textContent = error.message;
    }
}

loadLeague();
