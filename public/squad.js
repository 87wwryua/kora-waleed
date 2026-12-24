
const params = new URLSearchParams(location.search);
const teamId = params.get("id");

const container = document.getElementById("team-squad");
const title = document.getElementById("team-name");

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function positionCode(position) {
    const positions = {
        Goalkeeper: "حارس مرمى",
        Defender: "مدافع",
        Midfielder: "وسط",
        Forward: "مهاجم"
    };

    return positions[position] || position || "—";
}

function getPlayerImage(player) {
    const image = player.player_image;

    if (image && !image.includes("default.png")) {
        return image;
    }

    const name = player.known_name || player.player_name || "Player";

    return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=18243a&color=ffffff&size=256`;
}

async function loadSquad() {
    try {
        if (!teamId) {
            throw new Error("رقم الفريق غير موجود");
        }

        const response = await fetch(`/api/teams/${teamId}/players`);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error("تعذر تحميل اللاعبين");
        }

        const players = result.data.players || [];

        title.textContent = "قائمة اللاعبين";

        if (!players.length) {
            container.textContent = "لا توجد بيانات للاعبين";
            return;
        }

        container.innerHTML = players.map(player => {
            const image = getPlayerImage(player);

            return `
                <div class="player-card">
                    <div class="player-photo">
                        <img
                            src="${escapeHTML(image)}"
                            alt="${escapeHTML(player.player_name)}"
                            onerror="this.onerror=null; this.src='https://ui-avatars.com/api/?name=Player&background=18243a&color=ffffff&size=256';"
                        >
                    </div>

                    <h3>${escapeHTML(
                        player.known_name || player.player_name
                    )}</h3>

                    <p>${escapeHTML(positionCode(player.position))}</p>

                    <p>رقم القميص: غير متوفر</p>

                    <p>الجنسية: ${escapeHTML(player.nationality || "—")}</p>
                </div>
            `;
        }).join("");

    } catch (error) {
        container.textContent = error.message;
    }
}

loadSquad();
