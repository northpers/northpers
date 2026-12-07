/**
 * Proxy lokal tanpa auth di 127.0.0.1:11436 -> OpenCode Server ber-auth di 11437.
 *
 * Backend MiNorth sudah terbukti memanggil 11436 tanpa header Authorization,
 * sedangkan OpenCode v2 mewajibkan Basic Auth. Proxy ini menambahkan header
 * tersebut agar backend lama tetap bisa bicara dengan gateway yang aman.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

const LISTEN_HOST = "127.0.0.1";
const LISTEN_PORT = Number(process.env.OPENCODE_PROXY_PORT || 11436);
const TARGET_HOST = "127.0.0.1";
const TARGET_PORT = Number(process.env.OPENCODE_TARGET_PORT || 11437);

const password = fs
    .readFileSync(path.join(__dirname, "..", ".opencode-server-password"), "utf8")
    .trim();
if (!password) {
    console.error("[opencode-auth-proxy] password kosong");
    process.exit(1);
}
const authorization = `Basic ${Buffer.from(`opencode:${password}`).toString("base64")}`;

const server = http.createServer((req, res) => {
    const headers = { ...req.headers, host: `${TARGET_HOST}:${TARGET_PORT}`, authorization };
    delete headers["content-length"];
    if (req.headers["content-length"]) headers["content-length"] = req.headers["content-length"];

    const proxyReq = http.request(
        {
            host: TARGET_HOST,
            port: TARGET_PORT,
            method: req.method,
            path: req.url,
            headers,
        },
        (proxyRes) => {
            res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
            proxyRes.pipe(res);
        }
    );

    proxyReq.on("error", (err) => {
        if (!res.headersSent) {
            res.writeHead(502, { "content-type": "application/json" });
        }
        res.end(JSON.stringify({ error: "gateway_unavailable", message: err.message }));
    });

    req.pipe(proxyReq);
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
    console.log(
        `[opencode-auth-proxy] ${LISTEN_HOST}:${LISTEN_PORT} -> ${TARGET_HOST}:${TARGET_PORT}`
    );
});
