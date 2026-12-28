
const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
    path: path.join(__dirname, ".env"),
    override: true
});

const express = require("express");
const Parser = require("rss-parser");

const app = express();
const rssParser = new Parser();

const PORT = process.env.PORT || 3000;
const API_URL = "https:// قائمة دوريات PitchAPI
let pitchLeaguesCache = {
    data: null,
    time: 0
};

const PITCH_LEAGUES_CACHE_TIME = 6 * 60 * 60 * 1000;
// قائمة دوريات PitchAPI
let pitchLeaguesCache = {
    data: null,
    time: 0
};

const PITCH_LEAGUES_CACHE_TIME = 6 * 60 * 60 * 1000;
// جلب قائمة الدوريات
app.get("/api/pitchapi/leagues", async (req, res) => {
    try {
        const apiKey = process.env.PITCH_API_KEY?.trim();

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
                data: pitchLeaguesCache.data
            });
        }

        const response = await fetch(
            "https://api.pitchapi.dev/v1/leagues",
            {
                headers: {
                    "X-API-KEY": apiKey,
                    "Accept": "application/json"
                }
            }
        );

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

// مباريات الدوري مع دعم الموسم
app.get("/api/pitchapi/leagues/:id/matches", async (req, res) => {
    try {
        const apiKey = process.env.PITCH_API_KEY?.trim();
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
            `https://api.pitchapi.dev/v1/leagues/${leagueId}/matches`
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
                error: result.error?.message || "تعذر تحميل مباريات الدوري"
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

// مباريات PitchAPI حسب التاريخ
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
            data = { raw_response: responseText };
        }

        return res.status(response.status).json({
            success: response.ok,
            source: "PITCH API",
            status: response.status,
            data
        });
    } catch (error) {
        console.error("PITCH API ERROR:", error);

        return res.status(500).json({
            success: false,
            source: "LOCAL SERVER",
            error: error.message
        });
    }
});

// تشغيل السيرفر
app.listen(PORT, "0.0.0.0", () => {
    console.log(`KORA WALEED running at http://localhost:${PORT}`);
});
