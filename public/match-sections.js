
const params = new URLSearchParams(location.search);
const matchId = params.get("id");
const $ = id => document.getElementById(id);

function normalizeName(name) {
    return (name || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function sameTeam(a, b) {
    const x = normalizeName(a);
    const y = normalizeName(b);
    return x && y && (x.includes(y) || y.includes(x));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}

function playerName(player) {
    return typeof player === "string"
        ? player
        : player?.name || player?.player_name || "لاعب";
}

function shortPlayerName(player) {
    if (typeof player === "string") {
        const parts = player.trim().split(/\s+/);
        return parts[parts.length - 1] || player;
    }

    const short =
        player?.nickname ||
        player?.short_name ||
        player?.common_name ||
        player?.known_as;

    if (short) return short;

    const parts = playerName(player).trim().split(/\s+/);
    return parts[parts.length - 1] || "لاعب";
}

function getPlayerPosition(player) {
    const id = Number(player.position_id);

    if (id === 11 || id === 0) return "حارس";
    if (id >= 32 && id <= 38) return "مدافع";
    if (id >= 64 && id <= 66) return "وسط";
    if (id >= 83 && id <= 87) return "جناح";
    if (id === 115) return "مهاجم";

    return "لاعب";
}

function getPlayerCoordinates(player, isAway) {
    const rawX = Math.max(0, Math.min(1, Number(player.pitch_x ?? 0.5)));
    const rawY = Math.max(0, Math.min(1, Number(player.pitch_y ?? 0.5)));

    const adjustedX = rawX < 0.5
        ? rawX * 0.88
        : 0.44 + (rawX - 0.5) * 1.12;

    return {
        left: 5 + rawY * 90,
        top: isAway
            ? 95 - adjustedX * 40
            : 5 + adjustedX * 40
    };
}

function getPlayerImage(player) {
    if (typeof player === "string") return "";

    const possibleImage =
        player?.image_url ||
        player?.photo_url ||
        player?.photo ||
        player?.picture ||
        player?.avatar ||
        player?.player_image ||
        "";

    if (typeof possibleImage !== "string") return "";

    return /^https?:\/\//i.test(possibleImage)
        ? possibleImage
        : "";
}

function addPlayerStyles() {
    if ($("player-custom-styles")) {
        $("player-custom-styles").remove();
    }

    const style = document.createElement("style");
    style.id = "player-custom-styles";

    style.textContent = `
        .pitch-player .player-number {
            width: 27px !important;
            height: 27px !important;
            box-shadow: none !important;
            border: 1.5px solid white !important;
        }

        .player-photo {
            width: 100%;
            height: 100%;
            object-fit: cover;
            border-radius: 50%;
            display: block;
        }

        .fallback-number {
            width: 100%;
            height: 100%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-size: 10px;
            font-weight: bold;
        }

        .player-name {
            display: block;
            width: 68px !important;
            margin: 3px auto 0 !important;
            padding: 2px 3px !important;
            color: white !important;
            background: #174b32 !important;
            border: 1px solid #39845d !important;
            border-radius: 4px !important;
            font-size: 9px !important;
            font-weight: bold !important;
            line-height: 1.3 !important;
            text-shadow: none !important;
            box-shadow: none !important;
            overflow-wrap: anywhere;
        }

        .player-position {
            display: block;
            margin-top: 2px;
            font-size: 8px !important;
            font-weight: bold !important;
            line-height: 1.2;
            text-shadow: none !important;
            background: none !important;
        }

        .pitch-team-name {
            position: absolute;
            left: 0;
            right: 0;
            text-align: center;
            font-size: 11px;
            font-weight: bold;
            z-index: 4;
            text-shadow: none;
        }

        .home-team-name {
            top: 1%;
            color: #2589ff;
        }

        .away-team-name {
            bottom: 1%;
            color: #ff9b35;
        }

        @media(max-width:600px) {
            .pitch-player {
                width: 60px !important;
            }

            .pitch-player .player-number {
                width: 25px !important;
                height: 25px !important;
            }

            .player-name {
                width: 57px !important;
                font-size: 8px !important;
            }

            .player-position {
                font-size: 7px !important;
            }
        }
    `;

    document.head.appendChild(style);
}

function renderPitch(homePlayers, awayPlayers, homeName, awayName) {
    const container = $("pitch-container");

    function makePlayers(players, isAway) {
        return (players || []).map(player => {
            const { left, top } = getPlayerCoordinates(player, isAway);
            const color = isAway ? "#ff9b35" : "#2589ff";
            const image = getPlayerImage(player);
            const name = shortPlayerName(player);
            const number = escapeHTML(player.shirt_number || "?");

            const avatar = image
                ? `
                    <img
                        src="${escapeHTML(image)}"
                        class="player-photo"
                        alt=""
                        onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
                    >
                    <span class="fallback-number" style="display:none">
                        ${number}
                    </span>
                `
                : `<span class="fallback-number">${number}</span>`;

            return `
                <div class="pitch-player"
                    style="
                        position:absolute;
                        left:${left}%;
                        top:${top}%;
                        transform:translate(-50%,-50%);
                        width:68px;
                        text-align:center;
                        z-index:5;
                    ">

                    <div class="player-number"
                        style="
                            margin:auto;
                            border-radius:50%;
                            background:${color};
                            overflow:hidden;
                            display:flex;
                            align-items:center;
                            justify-content:center;
                        ">
                        ${avatar}
                    </div>

                    <small class="player-name">
                        ${escapeHTML(name)}
                    </small>

                    <span class="player-position" style="color:${color}">
                        ${escapeHTML(getPlayerPosition(player))}
                    </span>
                </div>
            `;
        }).join("");
    }

    if (!homePlayers.length && !awayPlayers.length) {
        container.innerHTML = `<div class="empty-lineup">لا توجد بيانات للتشكيلة.</div>`;
        return;
    }

    container.innerHTML = `
        <div class="football-pitch" style="position:relative;overflow:hidden;">

            <div class="pitch-team-name home-team-name">
                ${escapeHTML(homeName)}
            </div>

            <div class="pitch-team-name away-team-name">
                ${escapeHTML(awayName)}
            </div>

            <div class="pitch-area top"></div>
            <div class="pitch-area bottom"></div>
            <div class="pitch-line"></div>
            <div class="pitch-circle"></div>

            ${makePlayers(homePlayers, false)}
            ${makePlayers(awayPlayers, true)}

        </div>
    `;
}

function renderBench(containerId, players) {
    const container = $(containerId);

    if (!players?.length) {
        container.innerHTML = `<p class="empty-lineup">لا توجد بيانات للبدلاء.</p>`;
        return;
    }

    container.innerHTML = players.map(player => `
        <div class="bench-card">
            <span>⚽</span>
            <strong>${escapeHTML(shortPlayerName(player))}</strong>
            <small>رقم ${escapeHTML(player.shirt_number || "-")}</small>
            <small>${escapeHTML(getPlayerPosition(player))}</small>
        </div>
    `).join("");
}

async function loadLineup() {
    const status = $("match-status");

    try {
        addPlayerStyles();

        if (!matchId || !/^\d+$/.test(matchId)) {
            throw new Error("رابط المباراة غير صحيح");
        }

        status.textContent = "جاري تحميل المباراة...";

        const matchResponse = await fetch(`/api/matches/${matchId}`);
        const matchResult = await matchResponse.json();

        if (!matchResponse.ok || !matchResult.success) {
            throw new Error("تعذر تحميل المباراة");
        }

        const match = matchResult.data;

        const homeName =
            match.home_team?.team_name ||
            match.home_team?.full_name ||
            "الفريق الأول";

        const awayName =
            match.away_team?.team_name ||
            match.away_team?.full_name ||
            "الفريق الثاني";

        const date = (match.match_date || "").slice(0, 10);

        if (!date) {
            throw new Error("تاريخ المباراة غير متوفر");
        }

        $("home-name").textContent = homeName;
        $("away-name").textContent = awayName;
        $("home-label").textContent = homeName;
        $("away-label").textContent = awayName;

        $("home-bench-title").textContent = `بدلاء ${homeName}`;
        $("away-bench-title").textContent = `بدلاء ${awayName}`;

        $("match-score").textContent =
            `${match.score?.home ?? "-"} : ${match.score?.away ?? "-"}`;

        status.textContent = "جاري البحث عن المباراة...";

        const fixturesResponse = await fetch(
            `/api/pitchapi/fixtures/${date}`
        );

        const fixturesResult = await fixturesResponse.json();

        if (!fixturesResponse.ok || !fixturesResult.success) {
            throw new Error("تعذر تحميل المباريات");
        }

        const fixtures = fixturesResult.data?.data?.matches || [];

        const fixture = fixtures.find(item =>
            sameTeam(item.home_team?.name, homeName) &&
            sameTeam(item.away_team?.name, awayName)
        );

        if (!fixture) {
            throw new Error("لم يتم العثور على المباراة في PitchAPI");
        }

        status.textContent = "جاري تحميل التشكيلة...";

        const lineupResponse = await fetch(
            `/api/pitchapi/lineups/${encodeURIComponent(fixture.id)}`
        );

        const lineupResult = await lineupResponse.json();

        if (!lineupResponse.ok) {
            throw new Error("تعذر تحميل التشكيلة");
        }

        const lineup =
            lineupResult.data?.data ||
            lineupResult.data ||
            lineupResult;

        const home = lineup.home || {};
        const away = lineup.away || {};

        const homePlayers = home.starters || [];
        const awayPlayers = away.starters || [];

        if (lineup.home_team?.image_url) {
            $("home-logo").src = lineup.home_team.image_url;
        }

        if (lineup.away_team?.image_url) {
            $("away-logo").src = lineup.away_team.image_url;
        }

        renderPitch(homePlayers, awayPlayers, homeName, awayName);

        renderBench("home-bench", home.subs || []);
        renderBench("away-bench", away.subs || []);

        $("home-formation").textContent = home.formation || "-";
        $("away-formation").textContent = away.formation || "-";

        const official =
            home.confirmed === true &&
            away.confirmed === true;

        const title = official
            ? "التشكيلة الرسمية"
            : "التشكيلة المتوقعة";

        $("lineup-title").textContent = title;
        status.textContent = title;

    } catch (error) {
        console.error("LINEUP ERROR:", error);
        status.textContent = error.message;

        $("pitch-container").innerHTML = `
            <div class="empty-lineup">
                ${escapeHTML(error.message)}
            </div>
        `;
    }
}

loadLineup();
