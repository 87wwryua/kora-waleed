
require("dotenv").config();

const express = require("express");
const app = express();

const PORT = process.env.PORT || 3000;
const API_URL = "https://footballdata.io/api/v1";

app.use(express.static(__dirname + "/public"));

const headers = {
    Authorization: `Bearer ${process.env.FOOTBALL_DATA_KEY}`,
    "Content-Type": "application/json"
};

const leagues = {
    15: { id: 15, name: "الدوري الإنجليزي الممتاز" },
    10: { id: 10, name: "الدوري الإسباني" },
    45: { id: 45, name: "دوري أبطال أوروبا" }
};

// تنسيق التاريخ
function formatDate(date) {
    return date.toISOString().slice(0, 10);
}

function addDays(date, days) {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
}

// الاتصال بواجهة البيانات
async function getFixtures(endpoint, params = {}) {
    const query = new URLSearchParams(params);
    const suffix = query.toString() ? `?${query}` : "";

    const response = await fetch(`${API_URL}${endpoint}${suffix}`, {
        headers
    });

    const data = await response.json();

    return {
        status: response.status,
        data
    };
}

// استخراج القوائم من استجابة API
function getItems(data, key) {
    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.[key])) {
        return data[key];
    }

    if (Array.isArray(data?.data?.[key])) {
        return data.data[key];
    }

    if (Array.isArray(data?.data)) {
        return data.data;
    }

    return [];
}

// تحويل بيانات المباراة
function convertMatch(match) {
    const leagueId =
        match.league?.league_id ??
        match.competition?.id ??
        match.league_id;

    const league = leagues[leagueId];

    return {
        match_id: match.match_id ?? match.id,
        match_date: match.match_date ?? match.utcDate,
        status: match.status,
        status_localized: match.status_localized ?? match.status,

        home_team: {
            team_id: match.home_team?.team_id ?? match.homeTeam?.id,
            team_name: match.home_team?.team_name ?? match.homeTeam?.name,
            team_logo: match.home_team?.team_logo ?? match.homeTeam?.crest
        },

        away_team: {
            team_id: match.away_team?.team_id ?? match.awayTeam?.id,
            team_name: match.away_team?.team_name ?? match.awayTeam?.name,
            team_logo: match.away_team?.team_logo ?? match.awayTeam?.crest
        },

        goals: {
            home: match.goals?.home ?? match.score?.fullTime?.home,
            away: match.goals?.away ?? match.score?.fullTime?.away
        },

        league: {
            league_id: leagueId,
            name: match.league?.name ?? match.competition?.name,
            league_name: league?.name ?? match.league?.name,
            image: match.league?.image ?? match.competition?.emblem
        }
    };
}

function sendError(res, result) {
    return res.status(result.status).json(result.data);
}

// اختبار السيرفر
app.get("/api/test", (req, res) => {
    res.json({
        message: "KORA WALEED server is running",
        keyExists: Boolean(process.env.FOOTBALL_DATA_KEY)
    });
});

// مباريات اليوم
app.get("/api/fixtures", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/today");

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const matches = getItems(result.data, "matches")
            .map(convertMatch);

        res.json({
            success: true,
            data: { matches }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// المباريات القادمة
app.get("/api/fixtures/upcoming", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/upcoming");

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const matches = getItems(result.data, "matches")
            .map(convertMatch);

        res.json({
            success: true,
            data: { matches }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// المباريات المباشرة
app.get("/api/fixtures/live", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/live");

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const matches = getItems(result.data, "matches")
            .map(convertMatch);

        res.json({
            success: true,
            data: { matches }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// النتائج السابقة
app.get("/api/fixtures/results", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/results");

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const matches = getItems(result.data, "matches")
            .map(convertMatch);

        res.json({
            success: true,
            data: { matches }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// الدوريات
app.get("/api/leagues", async (req, res) => {
    try {
        const result = await getFixtures("/leagues");

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const available = getItems(result.data, "leagues")
            .filter(item => leagues[item.league_id])
            .map(item => ({
                league_id: item.league_id,
                name: leagues[item.league_id].name,
                country: item.country,
                image: item.image
            }));

        res.json({
            success: true,
            data: available
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ترتيب الدوري
app.get("/api/standings", async (req, res) => {
    try {
        const leagueId = req.query.league;

        if (!leagues[leagueId]) {
            return res.status(400).json({
                success: false,
                error: "رقم الدوري غير صحيح"
            });
        }

        const result = await getFixtures(
            `/leagues/${leagueId}/standings`
        );

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const standings = getItems(result.data, "standings");

        res.json({
            success: true,
            data: {
                league: result.data.data?.league ?? result.data.league,
                standings
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// معلومات الفريق
app.get("/api/teams/:id", async (req, res) => {
    try {
        const teamId = req.params.id;

        if (!/^\d+$/.test(teamId)) {
            return res.status(400).json({
                success: false,
                error: "رقم الفريق غير صحيح"
            });
        }

        const result = await getFixtures(`/teams/${teamId}`);

        if (result.status !== 200) {
            return sendError(res, result);
        }

        res.json({
            success: true,
            data: result.data.data ?? result.data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// مباريات الفريق القادمة
app.get("/api/teams/:id/matches", async (req, res) => {
    try {
        const teamId = req.params.id;

        if (!/^\d+$/.test(teamId)) {
            return res.status(400).json({
                success: false,
                error: "رقم الفريق غير صحيح"
            });
        }

        const result = await getFixtures(
            `/teams/${teamId}/matches`
        );

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const matches = getItems(result.data, "matches")
            .map(convertMatch);

        res.json({
            success: true,
            data: { matches }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// لاعبو الفريق بدون طلب تفاصيل إضافية
app.get("/api/teams/:id/players", async (req, res) => {
    try {
        const teamId = req.params.id;

        if (!/^\d+$/.test(teamId)) {
            return res.status(400).json({
                success: false,
                error: "رقم الفريق غير صحيح"
            });
        }

        const result = await getFixtures("/players", {
            team_id: teamId,
            limit: 100
        });

        if (result.status !== 200) {
            return sendError(res, result);
        }

        const players = getItems(result.data, "players");

        res.json({
            success: true,
            data: { players }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// تفاصيل اللاعب
app.get("/api/players/:id", async (req, res) => {
    try {
        const playerId = req.params.id;

        if (!/^\d+$/.test(playerId)) {
            return res.status(400).json({
                success: false,
                error: "رقم اللاعب غير صحيح"
            });
        }

        const result = await getFixtures(`/players/${playerId}`);

        if (result.status !== 200) {
            return sendError(res, result);
        }

        res.json({
            success: true,
            data: result.data.data ?? result.data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// إحصائيات اللاعب
app.get("/api/players/:id/stats", async (req, res) => {
    try {
        const playerId = req.params.id;

        if (!/^\d+$/.test(playerId)) {
            return res.status(400).json({
                success: false,
                error: "رقم اللاعب غير صحيح"
            });
        }

        const result = await getFixtures(
            `/players/${playerId}/stats`
        );

        if (result.status !== 200) {
            return sendError(res, result);
        }

        res.json({
            success: true,
            data: result.data.data ?? result.data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// تشغيل السيرفر
app.listen(PORT, "0.0.0.0", () => {
    console.log(`KORA WALEED running at http://localhost:${PORT}`);
});
