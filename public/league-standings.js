
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league");

const leagueNames = {
    15: "الدوري الإنجليزي الممتاز",
    10: "الدوري الإسباني",
    45: "دوري أبطال أوروبا"
};

const leagueName = document.getElementById("league-name");
const container = document.getElementById("standings-container");
const backLink = document.getElementById("back-link");

leagueName.textContent = leagueNames[leagueId] || "ترتيب الدوري";
backLink.href = `league.html?league=${encodeURIComponent(leagueId || "")}`;

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function loadStandings() {
    if (!leagueId || !leagueNames[leagueId]) {
        container.textContent = "معرّف الدوري غير صحيح.";
        return;
    }

    // إيقاف عرض ترتيب دوري أبطال أوروبا مؤقتًا
    // لأن بيانات الترتيب التي يوفرها المصدر غير موثوقة.
    if (leagueId === "45") {
        container.textContent =
            "ترتيب دوري أبطال أوروبا غير متاح حاليًا بسبب عدم موثوقية بيانات المصدر.";
        return;
    }

    try {
        const response = await fetch(
            `/api/standings?league=${encodeURIComponent(leagueId)}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "تعذر تحميل الترتيب");
        }

        const standings = result.data?.standings || [];

        if (!standings.length) {
            container.textContent = "لا توجد بيانات ترتيب متاحة حاليًا.";
            return;
        }

        container.innerHTML = `
            <div class="table-wrapper">
                <table class="standings-table">
                    <thead>
                        <tr>
                            <th>المركز</th>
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
                        ${standings.map(item => {
                            const team = item.team || {};
                            const record = item.record || {};
                            const goals = item.goals || {};

                            const teamId = Number(team.team_id);
                            const teamName =
                                team.team_name_clean ||
                                team.team_name ||
                                "فريق";

                            const logo = team.team_logo || "";

                            const safeLogo = /^https?:\/\//i.test(logo)
                                ? escapeHTML(logo)
                                : "";

                            return `
                                <tr>
                                    <td>${escapeHTML(item.position)}</td>

                                    <td>
                                        <a href="team.html?id=${encodeURIComponent(teamId)}">
                                            ${safeLogo ? `
                                                <img
                                                    src="${safeLogo}"
                                                    alt=""
                                                    width="25"
                                                    height="25"
                                                    style="vertical-align:middle;object-fit:contain"
                                                >
                                            ` : ""}
                                            ${escapeHTML(teamName)}
                                        </a>
                                    </td>

                                    <td>${escapeHTML(record.matches_played)}</td>
                                    <td>${escapeHTML(record.wins)}</td>
                                    <td>${escapeHTML(record.draws)}</td>
                                    <td>${escapeHTML(record.losses)}</td>
                                    <td>${escapeHTML(goals.for)}</td>
                                    <td>${escapeHTML(goals.against)}</td>
                                    <td>${escapeHTML(goals.difference)}</td>
                                    <td>${escapeHTML(record.points)}</td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        console.error("Standings error:", error);
        container.textContent =
            "حدث خطأ أثناء تحميل الترتيب. حاول مرة أخرى.";
    }
}

loadStandings();
