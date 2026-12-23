
require("dotenv").config();

const express = require("express");
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname + "/public"));

const API_URL = "https://footballdata.io/api/v1";

const headers = {
    Authorization: `Bearer ${process.env.FOOTBALL_DATA_KEY}`,
    "Content-Type": "application/json"
};

// جلب بيانات المباريات والدوريات
async function getFixtures(endpoint, params = {}) {
    const query = new URLSearchParams(params);
    const url = `${API_URL}${endpoint}?${query.toString()}`;

    const response = await fetch(url, { headers });
    const data = await response.json();

    return { status: response.status, data };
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
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// المباريات القادمة
app.get("/api/fixtures/upcoming", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/upcoming", {
            limit: 25
        });
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// المباريات المباشرة
app.get("/api/fixtures/live", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/live");
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// النتائج
app.get("/api/fixtures/results", async (req, res) => {
    try {
        const result = await getFixtures("/fixtures/results", {
            limit: 25
        });
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// جميع الدوريات المتاحة في الباقة
app.get("/api/leagues", async (req, res) => {
    try {
        const result = await getFixtures("/leagues");
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// تشغيل السيرفر
app.listen(PORT, "0.0.0.0", () => {
    console.log(`KORA WALEED running at http://localhost:${PORT}`);
});
