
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

const teamsCache = new Map();
const officialTeamsCache = new Map();
const resultsCache = new Map();

const TEAMS_CACHE_TIME = 6 * 60 * 60 * 1000;
const RESULTS_CACHE_TIME = 6 * 60 * 60 * 1000;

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

function getItems(data, key) {
    if (Array.isArray(data)) return data;

    if (Array.isArray(data?.[key])) return data[key];

    if (Array.isArray(data?.data?.[key])) {
        return data.data[key];
    }

    if (Array.isArray(data?.data)) return data.data;

    return [];
}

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
            home: match.score?.home ?? match.goals?.home ?? match.score?.fullTime?.home ?? null,
            away: match.score?.away ?? match.goals?.away ?? match.score?.fullTime?.away ?? null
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

function getLeagueParams(req) {
    const leagueId = req.query.league_id;

    if (leagueId === undefined) return {};

    if (!leagues[leagueId]) return null;

    return { league_id: leagueId };
}

function invalidLeague(res) {
    return res.status(400).json({
        success: false,
        error: "رقم الدوري غير صحيح"
    });
}

function extractTeamsFromMatches(matches, leagueId) {
    const uniqueTeams = new Map();

    for (const match of matches) {
        const currentLeagueId =
            match.league?.league_id ??
            match.competition?.id ??
            match.league_id;

        if (String(currentLeagueId) !== String(leagueId)) continue;

        const home = match.home_team ?? match.homeTeam;
        const away = match.away_team ?? match.awayTeam;

        for (const team of [home, away]) {
            if (!team) continue;

            const id = team.team_id ?? team.id;
            if (id == null) continue;

            uniqueTeams.set(String(id), {
                team_id: id,
                team_name: team.team_name ?? team.name,
                team_logo: team.team_logo ?? team.crest ?? team.logo
            });
        }
    }

    return [...uniqueTeams.values()];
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
        const params = getLeagueParams(req);
        if (params === null) return invalidLeague(res);

        const result = await getFixtures("/fixtures/today", params);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

        res.json({ success: true, data: { matches } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// المباريات القادمة
app.get("/api/fixtures/upcoming", async (req, res) => {
    try {
        const params = getLeagueParams(req);
        if (params === null) return invalidLeague(res);

        const result = await getFixtures("/fixtures/upcoming", params);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

        res.json({ success: true, data: { matches } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// المباريات المباشرة
app.get("/api/fixtures/live", async (req, res) => {
    try {
        const params = getLeagueParams(req);
        if (params === null) return invalidLeague(res);

        const result = await getFixtures("/fixtures/live", params);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

        res.json({ success: true, data: { matches } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// النتائج السابقة مع دعم صفحات الموسم الكامل
app.get("/api/fixtures/results", async (req, res) => {
    try {
        const leagueParams = getLeagueParams(req);
        if (leagueParams === null) return invalidLeague(res);

        const seasonId = req.query.season_id || null;
        const requestedPage = req.query.page
            ? Number(req.query.page)
            : null;

        const limit = Number(req.query.limit || 100);

        if (
            (requestedPage !== null &&
                (!Number.isInteger(requestedPage) || requestedPage < 1)) ||
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                success: false,
                error: "رقم الصفحة أو عدد النتائج غير صحيح. الحد الأعلى 100."
            });
        }

        const filters = {};

        for (const key of ["date", "fromdate", "todate", "team_id"]) {
            if (req.query[key]) filters[key] = req.query[key];
        }

        const fetchAllPages = Boolean(seasonId && requestedPage === null);

        const cacheKey = JSON.stringify({
            leagueParams,
            seasonId,
            requestedPage,
            limit,
            filters,
            fetchAllPages
        });

        const cached = resultsCache.get(cacheKey);

        if (cached && Date.now() - cached.time < RESULTS_CACHE_TIME) {
            return res.json({
                ...cached.response,
                cached: true
            });
        }

        const baseParams = {
            ...leagueParams,
            ...filters,
            ...(seasonId ? { season_id: seasonId } : {}),
            limit
        };

        const firstPage = requestedPage || 1;

        const firstResult = await getFixtures("/fixtures/results", {
            ...baseParams,
            page: firstPage
        });

        if (firstResult.status !== 200) {
            return sendError(res, firstResult);
        }

        let allMatches = getItems(firstResult.data, "matches");
        const pagination = firstResult.data.meta?.pagination ?? null;

        // عند تحديد الموسم دون تحديد صفحة، نجلب جميع الصفحات
        if (
            fetchAllPages &&
            pagination &&
            Number(pagination.total_pages) > 1
        ) {
            const totalPages = Number(pagination.total_pages);

            if (!Number.isInteger(totalPages) || totalPages > 100) {
                return res.status(502).json({
                    success: false,
                    error: "عدد صفحات النتائج غير صالح أو أكبر من الحد المسموح."
                });
            }

            for (let page = 2; page <= totalPages; page++) {
                const pageResult = await getFixtures("/fixtures/results", {
                    ...baseParams,
                    page
                });

                if (pageResult.status !== 200) {
                    return sendError(res, pageResult);
                }

                const pageMatches = getItems(
                    pageResult.data,
                    "matches"
                );

                allMatches.push(...pageMatches);
            }
        }

        // إزالة المباريات المكررة
        const uniqueMatches = [
            ...new Map(
                allMatches.map(match => [
                    String(match.match_id ?? match.id),
                    match
                ])
            ).values()
        ];

        const responseData = {
            success: true,
            league_id: leagueParams.league_id || null,
            season_id: seasonId,
            count: uniqueMatches.length,
            data: {
                matches: uniqueMatches.map(convertMatch)
            },
            meta: {
                pagination,
                all_pages_fetched: fetchAllPages,
                pages_fetched: fetchAllPages
                    ? Number(pagination?.total_pages || 1)
                    : 1
            },
            cached: false
        };

        resultsCache.set(cacheKey, {
            response: responseData,
            time: Date.now()
        });

        res.json(responseData);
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
        if (result.status !== 200) return sendError(res, result);

        const available = getItems(result.data, "leagues")
            .filter(item => leagues[item.league_id])
            .map(item => ({
                league_id: item.league_id,
                name: leagues[item.league_id].name,
                country: item.country,
                image: item.image
            }));

        res.json({ success: true, data: available });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// مواسم الدوري
app.get("/api/leagues/:id/seasons", async (req, res) => {
    try {
        const leagueId = req.params.id;

        if (!leagues[leagueId]) return invalidLeague(res);

        const result = await getFixtures(`/leagues/${leagueId}/seasons`);
        if (result.status !== 200) return sendError(res, result);

        res.json({
            success: true,
            league: leagues[leagueId],
            data: result.data.data ?? result.data,
            meta: result.data.meta ?? null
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

        if (!leagues[leagueId]) return invalidLeague(res);

        const seasonId =
            req.query.season_id ||
            (String(leagueId) === "45" ? "90425" : null);

        const params = seasonId ? { season_id: seasonId } : {};

        const result = await getFixtures(
            `/leagues/${leagueId}/standings`,
            params
        );

        if (result.status !== 200) return sendError(res, result);

        const standings = getItems(result.data, "standings");

        res.json({
            success: true,
            data: {
                league: result.data.data?.league ?? result.data.league,
                season_id: seasonId,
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

// اختبار الفرق من endpoint الرسمي للمسابقة مع دعم الصفحات
app.get("/api/leagues/:id/teams-check", async (req, res) => {
    try {
        const leagueId = req.params.id;

        if (!leagues[leagueId]) return invalidLeague(res);

        const seasonId =
            req.query.season_id ||
            (String(leagueId) === "45" ? "90425" : null);

        const page = Number(req.query.page || 1);

        if (!Number.isInteger(page) || page < 1) {
            return res.status(400).json({
                success: false,
                error: "رقم الصفحة غير صحيح"
            });
        }

        const cacheKey = `${leagueId}-${seasonId || "all"}-${page}`;
        const cached = officialTeamsCache.get(cacheKey);

        if (cached && Date.now() - cached.time < TEAMS_CACHE_TIME) {
            return res.json({
                ...cached.response,
                cached: true
            });
        }

        const params = {
            ...(seasonId ? { season_id: seasonId } : {}),
            page
        };

        const result = await getFixtures(
            `/leagues/${leagueId}/teams`,
            params
        );

        if (result.status !== 200) return sendError(res, result);

        const teams = getItems(result.data, "teams");

        const responseData = {
            success: true,
            league: leagues[leagueId],
            season_id: seasonId,
            page,
            count: teams.length,
            data: { teams },
            meta: result.data.meta ?? null,
            cached: false
        };

        officialTeamsCache.set(cacheKey, {
            response: responseData,
            time: Date.now()
        });

        res.json(responseData);
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// فرق الدوري
app.get("/api/leagues/:id/teams", async (req, res) => {
    try {
        const leagueId = req.params.id;

        if (!leagues[leagueId]) return invalidLeague(res);

        const cached = teamsCache.get(leagueId);

        if (cached && Date.now() - cached.time < TEAMS_CACHE_TIME) {
            return res.json({
                success: true,
                data: { teams: cached.teams },
                cached: true
            });
        }

        let matches = [];

        if (String(leagueId) === "45") {
            const [upcomingResult, resultsResult] = await Promise.all([
                getFixtures("/fixtures/upcoming", {
                    league_id: leagueId
                }),
                getFixtures("/fixtures/results", {
                    league_id: leagueId
                })
            ]);

            if (upcomingResult.status !== 200) {
                return sendError(res, upcomingResult);
            }

            if (resultsResult.status !== 200) {
                return sendError(res, resultsResult);
            }

            const upcomingMatches = getItems(
                upcomingResult.data,
                "matches"
            );

            const previousMatches = getItems(
                resultsResult.data,
                "matches"
            );

            matches = [...upcomingMatches, ...previousMatches];
        } else {
            const result = await getFixtures("/fixtures/upcoming", {
                league_id: leagueId
            });

            if (result.status !== 200) return sendError(res, result);

            matches = getItems(result.data, "matches");
        }

        const teams = extractTeamsFromMatches(matches, leagueId);

        teamsCache.set(leagueId, {
            teams,
            time: Date.now()
        });

        res.json({
            success: true,
            data: { teams },
            cached: false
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
        if (result.status !== 200) return sendError(res, result);

        res.json({
            success: true,
            data: result.data.data ?? result.data
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// مباريات الفريق
app.get("/api/teams/:id/matches", async (req, res) => {
    try {
        const teamId = req.params.id;

        if (!/^\d+$/.test(teamId)) {
            return res.status(400).json({
                success: false,
                error: "رقم الفريق غير صحيح"
            });
        }

        const result = await getFixtures(`/teams/${teamId}/matches`);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

        res.json({ success: true, data: { matches } });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// تشغيل السيرفر
app.get("/api/test-players", async (req, res) => {
    try {
        const response = await fetch(
            `${API_URL}/players?league_id=15&season_id=103535&limit=100`,
            {
                headers: {
                    Authorization: `Bearer ${process.env.FOOTBALL_DATA_KEY}`
                }
            }
        );

        const data = await response.json();
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.get("/api/test-player-stats", async (req, res) => {
    try {
        const response = await fetch(
            `${API_URL}/players/9004/stats?league_id=15&season_id=103535`,
            {
                headers: {
                    Authorization: `Bearer ${process.env.FOOTBALL_DATA_KEY}`
                }
            }
        );

        res.json(await response.json());
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
app.listen(PORT, "0.0.0.0", () => {
    console.log(`KORA WALEED running at http://localhost:${PORT}`);
});
