
const params = new URLSearchParams(location.search);
const teamId = params.get("id");

const container = document.getElementById("team-info");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// معلومات ثابتة للفرق التي لا يوفر API بيانات ملعبها
const extraTeamInfo = {
    57: {
        stadium: "استاد الإمارات (Emirates Stadium)",
        stadiumAddress: "إيسلينغتون، لندن، إنجلترا",
        coach: "ميكيل أرتيتا",
        colors: "الأحمر والأبيض"
    }
};

async function loadTeamInfo() {
    try {
        if (!teamId) {
            throw new Error("رقم الفريق غير موجود");
        }

        const response = await fetch(`/api/teams/${teamId}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error("تعذر تحميل معلومات الفريق");
        }

        const team = result.data;
        const extra = extraTeamInfo[team.team_id] || {};

        const name = team.team_name || team.full_name || "الفريق";
        const logo = team.team_logo || "";
        const country = team.country || "غير متاح";
        const stadium = team.stadium?.name || extra.stadium || "غير متاح";
        const stadiumAddress = team.stadium?.address || extra.stadiumAddress || "غير متاح";
        const founded = team.founded || "غير متاح";
        const coach = extra.coach || "غير متوفر في بيانات API";
        const colors = extra.colors || "غير متوفرة في بيانات API";

        container.innerHTML = `
            <div class="team-header">
                ${logo ? `
                    <img
                        src="${escapeHTML(logo)}"
                        alt="${escapeHTML(name)}"
                        class="team-logo"
                        onerror="this.style.display='none'"
                    >
                ` : ""}

                <h2>${escapeHTML(name)}</h2>
            </div>

            <div class="team-details">
                <p><strong>الدولة:</strong> ${escapeHTML(country)}</p>

                <p><strong>الملعب:</strong> ${escapeHTML(stadium)}</p>

                <p><strong>عنوان الملعب:</strong> ${escapeHTML(stadiumAddress)}</p>

                <p><strong>سنة التأسيس:</strong> ${escapeHTML(founded)}</p>

                <p><strong>المدرب:</strong> ${escapeHTML(coach)}</p>

                <p><strong>ألوان الفريق:</strong> ${escapeHTML(colors)}</p>
            </div>
        `;

    } catch (error) {
        container.textContent = error.message;
    }
}

loadTeamInfo();
