
const path = require("path");
const dotenv = require("dotenv");
const express = require("express");
const Parser = require("rss-parser");

dotenv.config({
    path: path.join(__dirname, ".env"),
    override: true
});

const app = express();
const rssParser = new Parser();

const PORT = process.env.PORT || 3000;

const API_URL = "https://footballdata.io/api/v1";
const PITCH_API_URL = "https://api.pitchapi.dev/v1";

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

console.log("ENV LOADED:", Boolean(process.env.PITCH_API_KEY));
console.log("SERVER FOLDER:", __dirname);

// =====================================
// Football Data API
// =====================================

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
    if (Array.isArray(data?.data?.[key])) return data.data[key];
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
            home:
                match.score?.home ??
                match.goals?.home ??
                match.score?.fullTime?.home ??
                null,

            away:
                match.score?.away ??
                match.goals?.away ??
                match.score?.fullTime?.away ??
                null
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

// =====================================
// Test routes
// =====================================

app.get("/test-route", (req, res) => {
    res.send("ROUTE WORKS");
});

app.get("/api/test", (req, res) => {
    res.json({
        message: "KORA WALEED server is running",
        footballKeyExists: Boolean(process.env.FOOTBALL_DATA_KEY),
        pitchKeyExists: Boolean(process.env.PITCH_API_KEY)
    });
});

// =====================================
// Today's matches
// =====================================

app.get("/api/fixtures", async (req, res) => {
    try {
        const params = getLeagueParams(req);
        if (params === null) return invalidLeague(res);

        const result = await getFixtures("/fixtures/today", params);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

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

// =====================================
// Upcoming matches
// =====================================

app.get("/api/fixtures/upcoming", async (req, res) => {
    try {
        const params = getLeagueParams(req);
        if (params === null) return invalidLeague(res);

        const result = await getFixtures("/fixtures/upcoming", params);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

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

// =====================================
// Live matches
// =====================================

app.get("/api/fixtures/live", async (req, res) => {
    try {
        const params = getLeagueParams(req);
        if (params === null) return invalidLeague(res);

        const result = await getFixtures("/fixtures/live", params);
        if (result.status !== 200) return sendError(res, result);

        const matches = getItems(result.data, "matches").map(convertMatch);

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

// =====================================
// Previous results
// =====================================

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

        const fetchAllPages = Boolean(
            seasonId && requestedPage === null
        );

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

                allMatches.push(
                    ...getItems(pageResult.data, "matches")
                );
            }
        }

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

// =====================================
// Old leagues
// =====================================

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

// =====================================
// Old league seasons
// =====================================

app.get("/api/leagues/:id/seasons", async (req, res) => {
    try {
        const leagueId = req.params.id;

        if (!leagues[leagueId]) return invalidLeague(res);

        const result = await getFixtures(
            `/leagues/${leagueId}/seasons`
        );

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

// =====================================
// Old league standings
// =====================================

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

// =====================================
// Check league teams
// =====================================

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

// =====================================
// Old league teams
// =====================================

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

            matches = [
                ...getItems(upcomingResult.data, "matches"),
                ...getItems(resultsResult.data, "matches")
            ];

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

// =====================================
// Team details
// =====================================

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
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// =====================================
// Team matches
// =====================================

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

// =====================================
// News
// =====================================

const NEWS_FEED_URL =
    "https://feeds.footballco.com/kooora/feed/6p5bsxot7te8yick";

let newsCache = {
    data: null,
    time: 0
};

const NEWS_CACHE_TIME = 10 * 60 * 1000;

app.get("/api/news", async (req, res) => {
    try {
        if (
            newsCache.data &&
            Date.now() - newsCache.time < NEWS_CACHE_TIME
        ) {
            return res.json({
                success: true,
                cached: true,
                data: newsCache.data
            });
        }

        const feed = await rssParser.parseURL(NEWS_FEED_URL);

        const news = feed.items.slice(0, 12).map(item => {
            const content =
                item["content:encoded"] ||
                item.content ||
                "";

            const imageMatch = content.match(
                /<img[^>]+src=["']([^"']+)["']/i
            );

            return {
                title: item.title || "خبر رياضي",
                link: item.link || "",
                image:
                    item.enclosure?.url ||
                    imageMatch?.[1] ||
                    "",
                date: item.isoDate || item.pubDate || "",
                source: "كووورة"
            };
        });

        newsCache = {
            data: news,
            time: Date.now()
        };

        res.json({
            success: true,
            cached: false,
            data: news
        });

    } catch (error) {
        console.error("News Error:", error.message);

        if (newsCache.data) {
            return res.json({
                success: true,
                cached: true,
                data: newsCache.data
            });
        }

        res.status(500).json({
            success: false,
            error: "تعذر تحميل الأخبار حاليًا"
        });
    }
});

// =====================================
// Old match details
// =====================================

app.get("/api/matches/:id", async (req, res) => {
    try {
        const matchId = req.params.id;

        if (!/^\d+$/.test(matchId)) {
            return res.status(400).json({
                success: false,
                error: "رقم المباراة غير صحيح"
            });
        }

        const result = await getFixtures(`/matches/${matchId}`);
        if (result.status !== 200) return sendError(res, result);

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

// =====================================
// PitchAPI
// =====================================

function getPitchKey() {
    return process.env.PITCH_API_KEY?.trim();
}

// Cache for PitchAPI leagues
let pitchLeaguesCache = {
    data: null,
    time: 0
};

const PITCH_LEAGUES_CACHE_TIME = 6 * 60 * 60 * 1000;

// =====================================
// PitchAPI leagues
// =====================================

app.get("/api/pitchapi/leagues", async (req, res) => {
    try {
        const apiKey = getPitchKey();

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                error: "PITCH_API_KEY is missing"
            });
        }

        if (
            pitchLeaguesCache.data &&
            Date.now() - pitchLeaguesCache.time < PITCH_LEAGUES_CACHE_TIME
        ) {
            return res.json({
                success: true,
                cached: true,
                count: pitchLeaguesCache.data.length,
                data: pitchLeaguesCache.data
            });
        }

        const response = await fetch(`${PITCH_API_URL}/leagues`, {
            headers: {
                "X-API-KEY": apiKey,
                "Accept": "application/json"
            }
        });

        const result = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                success: false,
                error: result.error?.message || "تعذر تحميل الدوريات"
            });
        }

        const leagueList = result.data?.leagues || [];

        pitchLeaguesCache = {
            data: leagueList,
            time: Date.now()
        };

        res.json({
            success: true,
            cached: false,
            count: leagueList.length,
            data: leagueList
        });

    } catch (error) {
        console.error("PITCH LEAGUES ERROR:", error);

        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// =====================================
// PitchAPI league matches
// =====================================

app.get("/api/pitchapi/leagues/:id/matches", async (req, res) => {
    try {
        const apiKey = getPitchKey();
        const leagueId = req.params.id;

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                error: "PITCH_API_KEY is missing"
            });
        }

        if (!/^l_[A-Za-z0-9]+$/.test(leagueId)) {
            return res.status(400).json({
                success: false,
                error: "معرف الدوري غير صحيح"
            });
        }

        const url = new URL(
            `${PITCH_API_URL}/leagues/${leagueId}/matches`
        );

        url.searchParams.set("status", "all");

        if (req.query.season) {
            url.searchParams.set("season", req.query.season);
        }

        const response = await fetch(url, {
            headers: {
                "X-API-KEY": apiKey,
                "Accept": "application/json"
            }
        });

        const result = await response.json();

        if (!response.ok) {
            return res.status(response.status).json({
                success: false,
                error:
                    result.error?.message ||
                    "تعذر تحميل مباريات الدوري"
            });
        }

        res.json({
            success: true,
            data: result.data
        });

    } catch (error) {
        console.error("PITCH MATCHES ERROR:", error);

        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// =====================================
// PitchAPI fixtures by date
// =====================================

app.get("/api/pitchapi/fixtures/:date", async (req, res) => {
    try {
        const apiKey = getPitchKey();

        if (!apiKey) {
            return res.status(500).json({
                success: false,
                source: "LOCAL SERVER",
                error: "PITCH_API_KEY is missing"
            });
        }

        const date = encodeURIComponent(req.params.date);
        const url = `${PITCH_API_URL}/date/${date}?status=upcoming`;

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "X-API-KEY": apiKey,
                "Accept": "application/json"
            }
        });

        const responseText = await response.text();

        let data;

        try {
            data = JSON.parse(responseText);
        } catch {
            data = {
                raw_response: responseText
            };
        }

        res.status(response.status).json({
            success: response.ok,
            source: "PITCH API",
            status: response.status,
            data
        });

    } catch (error) {
        console.error("PITCH API ERROR:", error);

        res.status(500).json({
            success: false,
            source: "LOCAL SERVER",
            error: error.message
        });
    }
});

// =====================================
// Start server
// =====================================

app.listen(PORT, "0.0.0.0", () => {
    console.log(`KORA WALEED running at http://localhost:${PORT}`);
});
