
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
            if (!teams[team.id || team.name]) {
                teams[team.id || team.name] = {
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
        standingsContainer.textContent = "بيانات الترتيب غير متاحة حاليًا.";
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
                                             alt=""
                                             loading="lazy">
                                    ` : ""}
                                    <span>${escapeHTML(team.name)}</span>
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

// أسماء الأندية بالعربي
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
    "Al Shabab FC": "الشباب",
    "Manchester City": "مانشستر سيتي",
    "Manchester United": "مانشستر يونايتد",
    "Liverpool": "ليفربول",
    "Arsenal": "أرسنال",
    "Chelsea": "تشيلسي",
    "Tottenham": "توتنهام",
    "Real Madrid": "ريال مدريد",
    "Barcelona": "برشلونة",
    "Atletico Madrid": "أتلتيكو مدريد",
    "Bayern Munich": "بايرن ميونخ",
    "Borussia Dortmund": "بوروسيا دورتموند",
    "Paris Saint-Germain": "باريس سان جيرمان",
    "Juventus": "يوفنتوس",
    "Inter": "إنتر ميلان",
    "AC Milan": "ميلان"
};

function arabicTeamName(name) {
    return arabicClubNames[name] || name;
}

// تحويل رقم الجولة إلى صيغة عربية
function roundArabicName(roundName) {
    const raw = String(roundName || "").trim();

    const match = raw.match(/(\d+)/);

    if (!match) {
        const names = {
            "Final": "النهائي",
            "Semi-finals": "نصف النهائي",
            "Quarter-finals": "ربع النهائي",
            "Round of 16": "دور الـ16",
            "Round of 32": "دور الـ32"
        };

        return names[raw] || raw || "جولة غير محددة";
    }

    const number = Number(match[1]);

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

    if (number >= 1 && number <= 20) {
        return `الجولة ${ordinals[number]}`;
    }

    return `الجولة ${number}`;
}

// عرض المباريات مقسمة حسب الجولات
function renderMatches(matches) {
    if (!matches.length) {
        matchesContainer.textContent =
            "لا توجد مباريات لهذا الدوري حاليًا.";
        return;
    }

    const rounds = {};

    matches.forEach(match => {
        const round = match.round_name || match.round || "غير محددة";

        if (!rounds[round]) {
            rounds[round] = [];
        }

        rounds[round].push(match);
    });

    const roundEntries = Object.entries(rounds).sort((a, b) => {
        const aNumber = Number(a[0].match(/\d+/)?.[0] || 999);
        const bNumber = Number(b[0].match(/\d+/)?.[0] || 999);
        return aNumber - bNumber;
    });

    matchesContainer.innerHTML = roundEntries.map(([round, games], index) => {
        const title = roundArabicName(round);

        games.sort((a, b) =>
            new Date(a.time_utc || a.date) -
            new Date(b.time_utc || b.date)
        );

        return `
            <details class="round-section" ${index === 0 ? "open" : ""}>
                <summary class="round-title">
                    <span>${escapeHTML(title)}</span>
                    <span class="round-count">${games.length} مباريات</span>
                </summary>

                <div class="round-matches">
                    ${games.map(match => {
                        const home = getTeam(match, "home");
                        const away = getTeam(match, "away");

                        const finished = match.status === "finished";
                        const date = new Date(match.time_utc || match.date);

                        const time = Number.isNaN(date.getTime())
                            ? "الموعد غير محدد"
                            : date.toLocaleString("ar-SA", {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Asia/Riyadh"
                            });

                        const status = finished ? "انتهت" :
                            match.status === "live" ? "مباشرة" : "لم تبدأ";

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

function renderMatches(matches) {
    if (!matches.length) {
        matchesContainer.textContent = "لا توجد مباريات لهذا الدوري حاليًا.";
        return;
    }

    matches.sort((a, b) =>
        new Date(a.time_utc || a.date) -
        new Date(b.time_utc || b.date)
    );

    matchesContainer.innerHTML = matches.map(match => {
        const home = getTeam(match, "home");
        const away = getTeam(match, "away");

        const finished = match.status === "finished";

        const date = new Date(match.time_utc || match.date);

        const time = Number.isNaN(date.getTime())
            ? "الموعد غير محدد"
            : date.toLocaleString("ar-SA", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Riyadh"
            });

        const status = finished ? "انتهت" :
            match.status === "live" ? "مباشرة" : "لم تبدأ";

        return `
            <div class="match-card">
                <div class="team">
                    ${home.logo ? `
                        <img src="${escapeHTML(home.logo)}" alt="" loading="lazy">
                    ` : ""}
                    <span>${escapeHTML(home.name)}</span>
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
                        <img src="${escapeHTML(away.logo)}" alt="" loading="lazy">
                    ` : ""}
                    <span>${escapeHTML(away.name)}</span>
                </div>
            </div>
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
