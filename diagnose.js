const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const root = __dirname;
const envPath = path.join(root, ".env");
const serverPath = path.join(root, "server.js");

console.log("\n===== KORA WALEED DIAGNOSTIC =====\n");

console.log("Project:", root);
console.log("server.js exists:", fs.existsSync(serverPath));
console.log(".env exists:", fs.existsSync(envPath));

const env = dotenv.config({ path: envPath, override: true });

console.log("dotenv loaded:", !env.error);
console.log("PITCH_API_KEY exists:", !!process.env.PITCH_API_KEY);
console.log("PITCH_API_KEY length:", process.env.PITCH_API_KEY?.trim().length || 0);

if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    const pitchLines = lines.filter(line => /^\s*PITCH_API_KEY\s*=/.test(line));
    console.log("PITCH_API_KEY entries in .env:", pitchLines.length);
}

if (fs.existsSync(serverPath)) {
    const code = fs.readFileSync(serverPath, "utf8");

    console.log("\n--- SERVER CHECK ---");
    console.log("PitchAPI fixture routes:",
        (code.match(/app\.get\(["']\/api\/pitchapi\/fixtures\/:date["']/g) || []).length);

    console.log("dotenv config calls:",
        (code.match(/dotenv\.config\s*\(/g) || []).length);

    console.log("PITCH_API_KEY references:",
        (code.match(/PITCH_API_KEY/g) || []).length);

    console.log("Missing-key error occurrences:",
        (code.match(/PITCH_API_KEY is missing/g) || []).length);

    console.log("Trim used in fixture route:",
        /const apiKey\s*=\s*process\.env\.PITCH_API_KEY\?\.trim\(\)/.test(code));

    console.log("\n--- ROUTE LOCATIONS ---");

    code.split(/\r?\n/).forEach((line, index) => {
        if (
            line.includes("/api/pitchapi/fixtures/:date") ||
            line.includes("PITCH_API_KEY is missing") ||
            line.includes("const apiKey = process.env.PITCH_API_KEY")
        ) {
            console.log(`Line ${index + 1}: ${line.trim()}`);
        }
    });
}

console.log("\n===== DIAGNOSTIC FINISHED =====");
