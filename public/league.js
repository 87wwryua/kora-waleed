
const params = new URLSearchParams(window.location.search);
const leagueId = params.get("league");

const leagueName = document.getElementById("league-name");
const standingsContainer = document.getElementById("league-standings");
const matchesContainer = document.getElementById("league-matches");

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

const arabicClubNames = {
    "Al Hilal": "الهلال",
    "Al Nassr": "النصر",
    "Al Ahli": "الأهلي",
    "Al Ittihad": "الاتحاد",
    "Al Shabab": "الشباب",
    "Al Ettifaq": "الاتفاق",
    "Al Fateh": "الفتح",
    "Al Taawoun": "التعاون",
    "Al Raed": "الرائد",
    "Al Khaleej": "الخليج",
    "Damac": "ضمك",
    "Abha": "أبها",
    "Al Hazem": "الحزم",
    "Al Wehda": "الوحدة",
    "Al Fayha": "الفيحاء",
    "Al Riyadh": "الرياض",
    "Al Okhdood": "الأخدود",
    "Al Tai": "الطائي",
    "Al Qadsiah": "القادسية",
    "Al Orobah": "العروبة",
    "Manchester City": "مانشستر سيتي",
    "Manchester United": "مانشستر يونايتد",
    "Liverpool": "ليفربول",
    "Arsenal": "أرسنال",
    "Chelsea": "تشيلسي",
    "Tottenham": "توتنهام",
    "Newcastle United": "نيوكاسل يونايتد",
    "Aston Villa": "أستون فيلا",
    "West Ham United": "وست هام",
    "Everton": "إيفرتون",
    "Fulham": "فولهام",
    "Brentford": "برينتفورد",
    "Brighton": "برايتون",
    "Crystal Palace": "كريستال بالاس",
    "Nottingham Forest": "نوتنغهام فورست",
    "Sunderland": "سندرلاند",
    "Leeds United": "ليدز يونايتد",
    "Burnley": "بيرنلي",
    "Real Madrid": "ريال مدريد",
    "Barcelona": "برشلونة",
    "Atletico Madrid": "أتلتيكو مدريد",
    "Sevilla": "إشبيلية",
    "Valencia": "فالنسيا",
    "Bayern Munich": "بايرن ميونخ",
    "Borussia Dortmund": "بوروسيا دورتموند",
    "Paris Saint-Germain": "باريس سان جيرمان",
    "Juventus": "يوفنتوس",
    "Inter": "إنتر ميلان",
    "AC Milan": "ميلان",
    "Napoli": "نابولي",
    "Roma": "روما"
};

function arabicTeamName(name) {
    return arabicClubNames[name] || name;
}

function getTeam(match, side) {
    const team = match[side + "_team"] || {};

    return {
        id: team.id || "",
        name: team.name || "فريق غير معروف",
        logo: team.image_url || ""
    };
}

function createTable(matches) {
    const teams = {};

    matches.forEach(match => {
        if (match.status !== "finished") return;

        const home = getTeam(match, "home");
        const away = getTeam(match, "away");

        const homeGoals = Number(match.score_home);
        const awayGoals = Number(match.score_away);

        if (!Number.isFinite(homeGoals) || !Number.isFinite(awayGoals)) return;

        [home, away].forEach(team => {
            const key = team.id || team.name;

            if (!teams[key]) {
                teams[key] = {
                    ...team,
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

        const h = teams[home.id || home.name];
        const a = teams[away.id || away.name];

        h.played++;
        a.played++;

        h.gf += homeGoals;
        h.ga += awayGoals;

        a.gf += awayGoals;
        a.ga += homeGoals;

        if (homeGoals > awayGoals) {
            h.wins++;
            h.points += 3;
            a.losses++;
        } else if (homeGoals < awayGoals) {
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

    return Object.values(teams).sort((a, b) =>
        b.points - a.points ||
        (b.gf - b.ga) - (a.gf - a.ga) ||
        b.gf - a.gf
    );
}

function renderStandings(matches) {
    const teams = createTable(matches);

    if (!teams.length) {
        standingsContainer.textContent =
            "بيانات الترتيب غير متاحة حاليًا.";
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
                    ${teams.map((team, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>
                                <div class="team">
                                    ${team.logo ? `
                                        <img src="${escapeHTML(team.logo)}"
                                             alt="" loading="lazy">
                                    ` : ""}
                                    <span>${escapeHTML(arabicTeamName(team.name))}</span>
                                </div>
                            </td>
                            <td>${team.played}</td>
                            <td>${team.wins}</td>
                            <td>${team.draws}</td>
                            <td>${team.losses}</td>
                            <td>${team.gf}</td>
                            <td>${team.ga}</td>
                            <td>${team.gf - team.ga}</td>
                            <td><strong>${team.points}</strong></td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function roundArabicName(roundName, index) {
    const raw = String(roundName || "").trim();
    const numberMatch = raw.match(/\d+/);

    const ordinals = [
        "", "الأولى", "الثانية", "الثالثة",
        "الرابعة", "الخامسة", "السادسة",
        "السابعة", "الثامنة", "التاسعة",
        "العاشرة", "الحادية عشرة", "الثانية عشرة",
        "الثالثة عشرة", "الرابعة عشرة",
        "الخامسة عشرة", "السادسة عشرة",
        "السابعة عشرة", "الثامنة عشرة",
        "التاسعة عشرة", "العشرون"
    ];

    if (numberMatch) {
        const number = Number(numberMatch[0]);

        return number <= 20
            ? `الجولة ${ordinals[number]}`
            : `الجولة ${number}`;
    }

    const specialNames = {
        "Final": "النهائي",
        "Semi-finals": "نصف النهائي",
        "Quarter-finals": "ربع النهائي",
        "Round of 16": "دور الـ16",
        "Round of 32": "دور الـ32",
        "Finals": "النهائي"
    };

    if (specialNames[raw]) return specialNames[raw];

    return `الجولة ${index + 1}`;
}

function groupMatchesByRounds(matches) {
    const sorted = [...matches].sort((a, b) =>
        new Date(a.time_utc || a.date) -
        new Date(b.time_utc || b.date)
    );

    // استخدام رقم الجولة الأصلي إذا توفر
    const hasRoundInfo = sorted.some(match =>
        match.round_name || match.round || match.matchday
    );

    if (hasRoundInfo) {
        const groups = new Map();

        sorted.forEach(match => {
            const round =
                match.round_name ||
                match.round ||
                match.matchday ||
                "غير محددة";

            if (!groups.has(String(round))) {
                groups.set(String(round), []);
            }

            groups.get(String(round)).push(match);
        });

        return [...groups.entries()]
            .sort((a, b) => {
                const aNumber = Number(a[0].match(/\d+/)?.[0] || 9999);
                const bNumber = Number(b[0].match(/\d+/)?.[0] || 9999);
                return aNumber - bNumber;
            })
            .map(([name, games]) => ({ name, games }));
    }

    // تقسيم تقديري حسب تواريخ المباريات عند غياب رقم الجولة
    const rounds = [];

    sorted.forEach(match => {
        const date = new Date(match.time_utc || match.date);

        if (Number.isNaN(date.getTime())) return;

        date.setHours(0, 0, 0, 0);

        const lastRound = rounds[rounds.length - 1];

        if (!lastRound) {
            rounds.push({
                start: date,
                last: date,
                games: [match]
            });
            return;
        }

        const gap = (date - lastRound.last) / 86400000;
        const span = (date - lastRound.start) / 86400000;

        if (gap <= 3 && span <= 4) {
            lastRound.games.push(match);
            lastRound.last = date;
        } else {
            rounds.push({
                start: date,
                last: date,
                games: [match]
            });
        }
    });

    return rounds;
}

function renderMatches(matches) {
    if (!matches.length) {
        matchesContainer.textContent =
            "لا توجد مباريات لهذا الدوري حاليًا.";
        return;
    }

    const rounds = groupMatchesByRounds(matches);

    matchesContainer.innerHTML = rounds.map((round, index) => {
        const title = round.name
            ? roundArabicName(round.name, index)
            : roundArabicName("", index);

        return `
            <details class="round-section" ${index === 0 ? "open" : ""}>
                <summary class="round-title">
                    <span>${escapeHTML(title)}</span>
                    <span class="round-count">
                        ${round.games.length} مباريات
                    </span>
                </summary>

                <div class="round-matches">
                    ${round.games.map(match => {
                        const home = getTeam(match, "home");
                        const away = getTeam(match, "away");

                        const finished = match.status === "finished";
                        const live = match.status === "live";

                        const date = new Date(match.time_utc || match.date);

                        const time = Number.isNaN(date.getTime())
                            ? "الموعد غير محدد"
                            : date.toLocaleString("ar-SA", {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Asia/Riyadh"
                            });

                        const status = finished
                            ? "انتهت"
                            : live
                                ? "مباشرة"
                                : "لم تبدأ";

                        return `
                            <div class="match-card">
                                <div class="team">
                                    ${home.logo ? `
                                        <img src="${escapeHTML(home.logo)}"
                                             alt="" loading="lazy">
                                    ` : ""}
                                    <span>${escapeHTML(arabicTeamName(home.name))}</span>
                                </div>

                                <div class="score">
                                    <strong>
                                        ${finished
                                            ? `${match.score_home} - ${match.score_away}`
                                            : "VS"}
                                    </strong>
                                    <small>${escapeHTML(status)}</small>
                                    <small>${escapeHTML(time)}</small>
                                </div>

                                <div class="team">
                                    ${away.logo ? `
                                        <img src="${escapeHTML(away.logo)}"
                                             alt="" loading="lazy">
                                    ` : ""}
                                    <span>${escapeHTML(arabicTeamName(away.name))}</span>
                                </div>
                            </div>
                        `;
                    }).join("")}
                </div>
            </details>
        `;
    }).join("");
}

async function loadLeague() {
    if (!leagueId || !leagueId.startsWith("l_")) {
        leagueName.textContent = "الدوري غير معروف";
        standingsContainer.textContent = "رابط الدوري غير صحيح.";
        matchesContainer.textContent = "";
        return;
    }

    try {
        leagueName.textContent = "جاري تحميل الدوري...";
        standingsContainer.textContent = "جاري تحميل الترتيب...";
        matchesContainer.textContent = "جاري تحميل المباريات...";

        const result = await fetchAPI(
            `/api/pitchapi/leagues/${encodeURIComponent(leagueId)}/matches?status=all`
        );

        const league = result.data?.league;
        const matches = result.data?.matches || [];

        if (!league) {
            throw new Error("لم يتم العثور على بيانات الدوري.");
        }

        leagueName.textContent = league.name;

        renderStandings(matches);
        renderMatches(matches);

    } catch (error) {
        leagueName.textContent = "تعذر تحميل الدوري";
        standingsContainer.textContent = error.message;
        matchesContainer.textContent = error.message;
    }
}

loadLeague();
